"""Run against the upstream face_recognition tests/test_images directory."""
from pathlib import Path
from unittest.mock import patch
import sys
import base64
import io
import os
from PIL import Image, ImageEnhance, ImageFilter, ImageOps
import face_worker as f

def report(kind, error, trace):
    import traceback
    frame = traceback.extract_tb(trace)[-1]
    print(f"::error::{kind.__name__} {frame.name}:{frame.lineno} {error}")
    sys.__excepthook__(kind, error, trace)

sys.excepthook = report
root = Path(sys.argv[1])
def send(action, image, key=""):
    buf = io.BytesIO()
    if image is not None:
        image.save(buf, "JPEG", quality=95)
    return f.process(dict(action=action,key=key,image=base64.b64encode(buf.getvalue())))

def rejected(action, image, key=""):
    try:
        assert send(action,image,key)["status"] == "RETRY"
    except f.Retry:
        pass

def load(name):
    return Image.open(root/(name+".jpg")).convert("RGB")

a,b,c,d = map(load,["obama","obama2","obama3","biden"])
vectors = []
for photo in (a,b,c,d):
    rgb,view,_,_=f.measure(f.np.array(photo),True)
    assert not view["problem"],view["problem"]
    vectors.append(f.encode(rgb,view["box"]))
same = [float(f.fr.face_distance([vectors[i]],vectors[j])[0]) for i,j in [(0,1),(0,2),(1,2)]]
other = f.fr.face_distance(vectors[:3],vectors[3])
print("Genuine",same,"different",other)
if os.getenv("GITHUB_OUTPUT"):
    with open(os.environ["GITHUB_OUTPUT"],"a") as out:
        print(f"range={max(same):.3f} to {min(other):.3f}",file=out)
assert max(same)<=f.TOLERANCE<min(other)
for ref,photo,expected in [(b,a,"MATCH"),(a,ImageEnhance.Brightness(a).enhance(.79),"MATCH"),(d,a,"NO MATCH")]:
    print(f"::notice::Testing {expected}, pose {f.measure(f.np.array(photo),True)[2:]}")
    reference=send("portrait",ref)
    live,_,_,_=f.measure(f.np.array(photo),True)
    frame=Image.fromarray(live)
    key=reference["token"]
    assert send("track",frame,key)["step"]!="ready"
    result=send("compare",frame,key)
    assert result["status"]==expected and result["liveness"]=="Incomplete", result.get("problem")
rejected("compare",Image.fromarray(f.measure(f.np.array(b),True)[0]),send("portrait",a)["token"])
blank=Image.new("RGB",(400,400),"white")
pair=Image.new("RGB",(800,400))
for index,photo in enumerate([a,d]):
    pair.paste(ImageOps.fit(Image.fromarray(f.measure(f.np.array(photo),True)[0]),(400,400)),(index*400,0))
for bad in [blank,pair,a.filter(ImageFilter.GaussianBlur(40))]:
    rejected("portrait",bad)
    rejected("compare",bad,send("portrait",a)["token"])
try:
    f.decode(b"invalid")
    raise AssertionError()
except OSError:
    pass
with patch.object(f.fr,"face_encodings",return_value=[]):
    rejected("portrait",a)
with patch.object(f.fr,"face_locations",side_effect=RuntimeError("test")):
    try:
        send("portrait",a)
        raise AssertionError()
    except RuntimeError:
        pass
print("Face worker checks passed")
