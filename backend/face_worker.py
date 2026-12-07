"""In-memory dlib service. Only Express has access to the stdio pipe."""
import base64
import io
import json
import math
import os
import secrets
import sys
import time

import face_recognition as fr
import numpy as np
from PIL import Image, ImageOps, ImageFile

ImageFile.LOAD_TRUNCATED_IMAGES = False
TOLERANCE = float(os.getenv("FACE_TOLERANCE", "0.5"))
if not 0 < TOLERANCE < 1:
    raise ValueError("Invalid FACE_TOLERANCE")
sessions = {}


class Retry(Exception):
    pass


def decode(raw):
    with Image.open(io.BytesIO(raw), formats=["JPEG", "PNG"]) as image:
        if image.width * image.height > 16000000 or getattr(image, "is_animated", False):
            raise Retry("Use a single photo up to 16 megapixels.")
        rotation = image.getexif().get(274, 1)
    image = Image.fromarray(fr.load_image_file(io.BytesIO(raw)))
    if rotation != 1:
        image.getexif()[274] = rotation
        image = ImageOps.exif_transpose(image)
    image.thumbnail((1600, 1600))
    return np.array(image)


def locate(rgb, portrait):
    boxes = fr.face_locations(rgb, int(portrait), model="hog")
    if len(boxes) != 1:
        raise Retry("Show only one face." if boxes else "No face detected. Move closer and face forward.")
    return boxes[0]


def encode(rgb, box):
    vectors = fr.face_encodings(rgb, [box], model="small")
    if len(vectors) != 1 or vectors[0].shape != (128,) or not np.isfinite(vectors[0]).all():
        raise Retry("Could not encode this face. Retake the photo.")
    return vectors[0]


def measure(rgb, portrait=False):
    top, right, bottom, left = locate(rgb, portrait)
    if min(right-left, bottom-top) < 68:
        raise Retry("Face too small. Move closer or upload a larger portrait.")
    if portrait:
        pad = int((right-left)*.46)
        rgb = rgb[max(0,top-pad):bottom+pad, max(0,left-pad):right+pad].copy()
        top, right, bottom, left = locate(rgb, True)
    box = (top, right, bottom, left)
    points = fr.face_landmarks(rgb, [box], model="large")
    if len(points) != 1:
        raise Retry("Facial landmarks unavailable.")
    marks = points[0]
    gray = np.asarray(Image.fromarray(rgb[top:bottom,left:right]).convert("L").resize((112,112)), dtype=float)
    lap = 4*gray[1:-1,1:-1]-gray[:-2,1:-1]-gray[2:,1:-1]-gray[1:-1,:-2]-gray[1:-1,2:]
    light = "Too dark" if gray.mean()<45 else "Too bright" if gray.mean()>218 else "Good"
    sharp = lap.var()>32 and gray.std()>14
    h,w = rgb.shape[:2]
    centered = abs((right+left)/2/w-.5)<.21 and abs((bottom+top)/2/h-.5)<.24
    problem = ""
    if light != "Good":
        problem = light + ". Use even lighting."
    elif not sharp:
        problem = "Image is blurry. Hold still and refocus."
    elif not portrait and not centered:
        problem = "Center your face in the guide."
    eyes = [np.array(marks[key], dtype=float) for key in ("left_eye","right_eye")]
    x1,x2 = [eye[:,0].mean() for eye in eyes]
    yaw = (marks["nose_bridge"][-1][0]-(x1+x2)/2)/max(1,x2-x1)
    openness = np.mean([(math.dist(e[1],e[5])+math.dist(e[2],e[4]))/(2*max(1,math.dist(e[0],e[3]))) for e in eyes])
    view = dict(width=w,height=h,box=box,landmarks=marks,light=light,sharp=bool(sharp),problem=problem)
    return rgb,view,yaw,openness


def motion(state, rgb, view, yaw, eyes):
    # Camera preview is mirrored. Check the same live subject at each transition.
    step = state["steps"][0]
    offset = yaw-state.get("base",0)
    opened = state.get("open",.25)
    ready = {"center":abs(offset)<.105 and eyes>.16, "left":offset>.17,
             "right":offset<-.17,"blink":eyes<opened*.72,"open":eyes>opened*.84}[step]
    if not ready:
        return
    sample = encode(rgb, view["box"])
    if "live" not in state:
        state.update(live=sample,base=yaw,open=eyes)
    elif not fr.compare_faces([state["live"]],sample,tolerance=TOLERANCE)[0]:
        raise Retry("Face changed during the challenge. Restart the camera.")
    state["steps"].pop(0)


def process(task):
    now = time.monotonic()
    for key in list(sessions):
        if sessions[key]["expires"] < now:
            del sessions[key]
    action = task["action"]
    key = task["key"]
    if action == "close":
        sessions.pop(key,None)
        return {"closed":True}
    if action != "portrait" and key not in sessions:
        raise Retry("Session expired. Scan the portrait again.")
    rgb = decode(base64.b64decode(task["image"],validate=True))
    rgb,view,yaw,eyes = measure(rgb,action=="portrait")
    if view["problem"]:
        return dict(view,status="RETRY")
    if action == "portrait":
        if len(sessions)>=32:
            raise Retry("Scanner busy. Try again shortly.")
        token = secrets.token_urlsafe(32)
        turns = secrets.choice([("left","right"),("right","left")])
        output = io.BytesIO()
        Image.fromarray(rgb).save(output,format="JPEG",quality=92)
        sessions[token] = dict(reference=encode(rgb,view["box"]),expires=now+180,
                               steps=["center",turns[0],"center",turns[1],"center","blink","open"])
        return dict(view,token=token,crop=base64.b64encode(output.getvalue()).decode())
    state = sessions[key]
    if action == "track":
        if state["steps"]:
            motion(state,rgb,view,yaw,eyes)
        return dict(view,step=state["steps"][0] if state["steps"] else "ready")
    if abs(yaw)>.16 or eyes<.14:
        raise Retry("Face forward with eyes open and try again.")
    live = encode(rgb,view["box"])
    distance = float(fr.face_distance([state["reference"]],live)[0])
    decision = fr.compare_faces([state["reference"]],live,tolerance=TOLERANCE)
    if not math.isfinite(distance) or len(decision)!=1 or bool(decision[0]) != (distance<=TOLERANCE):
        raise Retry("Comparison failed. Try again.")
    passed = not state["steps"] and bool(fr.compare_faces([state["live"]],live,tolerance=TOLERANCE)[0])
    del sessions[key]
    return dict(view,status="MATCH" if decision[0] else "NO MATCH",liveness="Passed" if passed else "Incomplete")


def run():
    for line in sys.stdin:
        try:
            result = process(json.loads(line))
        except Retry as exc:
            result = dict(status="RETRY",problem=str(exc))
        except (ValueError,OSError,Image.DecompressionBombError):
            result = dict(status="RETRY",problem="Use a readable JPEG or PNG image.")
        except Exception:
            result = dict(status="RETRY",problem="Face processing failed. Try again.")
        print(json.dumps(result,allow_nan=False),flush=True)
        del result,line


if __name__ == "__main__":
    run()
