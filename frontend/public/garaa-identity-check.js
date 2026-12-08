(() => {
  "use strict";

  // face-api.js 0.22.2 and its model weights are served from this app.
  const scriptUrl = "/vendor/face-api/face-api.min.js";
  const weightsUrl = "/vendor/face-api";
  let modelPromise;

  function loadModel() {
    if (modelPromise) return modelPromise;
    modelPromise = (async () => {
      const script = document.createElement("script");
      script.src = scriptUrl;
      await new Promise((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error("Model download timed out")), 18000);
        script.onload = () => { clearTimeout(timer); resolve(); };
        script.onerror = () => { clearTimeout(timer); reject(new Error("Model script unavailable")); };
        document.head.append(script);
      }).finally(() => script.remove());
      const api = window.faceapi;
      if (!api) throw new Error("Face model unavailable");
      let timeout;
      await Promise.race([Promise.all([
        api.nets.ssdMobilenetv1.loadFromUri(weightsUrl),
        api.nets.faceLandmark68TinyNet.loadFromUri(weightsUrl),
        api.nets.faceRecognitionNet.loadFromUri(weightsUrl),
      ]), new Promise((_, reject) => {
        timeout = setTimeout(() => reject(Error("Face model download timed out. Refresh and try again.")), 30000);
      })]).finally(() => clearTimeout(timeout));
      return api;
    })().catch(error => {
      modelPromise = undefined;
      throw error;
    });
    return modelPromise;
  }

  async function getDescriptor(api, image, label, onCrop, documentTypeId) {
    let faces = await api.detectAllFaces(image, new api.SsdMobilenetv1Options({
      minConfidence: 0.5,

    })).withFaceLandmarks(true).withFaceDescriptors();
    if (onCrop && documentTypeId === "passport" && faces.length === 2) {
      const area = face => face.detection.box.width * face.detection.box.height;
      const [primary, secondary] = [...faces].sort((a, b) => area(b) - area(a));
      if (area(primary) >= area(secondary) * 1.8 && primary.detection.score >= 0.65) {
        faces = [primary];
      }
    }
    if (faces.length !== 1) {
      throw new Error(label + (faces.length ? " must contain only one face." : " has no detectable face."));
    }
    const { detection, descriptor } = faces[0];
    if (Math.min(detection.box.width, detection.box.height) < (onCrop ? 48 : 72) || detection.score < 0.65) {
      throw new Error(label + " needs a larger, clearer face.");
    }
    if (descriptor.length !== 128 || !descriptor.every(Number.isFinite)) {
      throw new Error("The face model could not read the facial features.");
    }
    if (onCrop) {
      const box = detection.box;
      const margin = Math.max(box.width, box.height) * 0.25;
      const left = Math.max(0, Math.floor(box.x - margin));
      const top = Math.max(0, Math.floor(box.y - margin));
      const right = Math.min(image.naturalWidth, Math.ceil(box.x + box.width + margin));
      const bottom = Math.min(image.naturalHeight, Math.ceil(box.y + box.height + margin));
      const crop = document.createElement("canvas");
      crop.width = right - left;
      crop.height = bottom - top;
      crop.getContext("2d").drawImage(image, left, top, crop.width, crop.height, 0, 0, crop.width, crop.height);
      onCrop(crop.toDataURL("image/jpeg", 0.9));
    }
    return descriptor;
  }

  // Conservative starting thresholds. Calibrate on representative, consented test pairs.
  function verdictForDistances(distances) {
    if (distances.length !== 3 || !distances.every(Number.isFinite)) return "Unable to verify";
    if (distances.every(distance => distance <= 0.5)) return "Match";
    if (distances.every(distance => distance >= 0.6)) return "Mismatch";
    return "Unable to verify";
  }

  function snapshotCamera(video, canvas) {
    const scale = Math.min(1, 480 / Math.max(video.videoWidth, video.videoHeight));
    canvas.width = Math.round(video.videoWidth * scale);
    canvas.height = Math.round(video.videoHeight * scale);
    canvas.getContext("2d").drawImage(video, 0, 0, canvas.width, canvas.height);
    return canvas;
  }
  function readPortrait(source) {
    const image = new Image();
    image.src = source;
    return image.decode().then(() => image);
  }

  window.createGaraaIdentityCheck = ({ h, useState, useRef, useEffect }) => {
    return function LiveFaceCheck({ documentImage, identityDocument, documentTypeId, isTampered, onOpenDocument }) {
      const preview = identityDocument?.previewUrl || documentImage;
      const [previewFailed, setPreviewFailed] = useState(false);
      const [portrait, setPortrait] = useState("");
      const reference = useRef(null);
      const [camera, setCamera] = useState("off");
      const [referenceStatus, setReferenceStatus] = useState("");
      const [checking, setChecking] = useState(false);
      const [result, setResult] = useState(null);
      const video = useRef(null);
      const stream = useRef(null);
      const uploadUrl = useRef("");
      const generation = useRef(0);
      const blocked = Boolean(isTampered);

      function releaseCamera() {
        stream.current?.getTracks().forEach(track => track.stop());
        stream.current = null;
        if (video.current) video.current.srcObject = null;
      }

      useEffect(() => () => {
        generation.current++;
        releaseCamera();
        if (uploadUrl.current) URL.revokeObjectURL(uploadUrl.current);
      }, []);

      useEffect(() => {
        let current = true;
        setPortrait("");
        setPreviewFailed(false);
        setResult(null);
        reference.current = null;
        if (!documentImage || blocked) return;
        setReferenceStatus("Finding the face in your document…");
        const pending = (async () => {
          const [api, image] = await Promise.all([loadModel(), readPortrait(documentImage)]);
          if (!current) return;
          return getDescriptor(api, image, "The document", crop => {
            if (current) {
              setPortrait(crop);
              setReferenceStatus("Portrait extracted from your document.");
            }
          }, documentTypeId);
        })();
        reference.current = pending;
        pending.catch(error => {
          if (current) setReferenceStatus(error.message || "Could not read the document portrait.");
        });
        return () => { current = false; };
      }, [documentImage, blocked, documentTypeId]);

      async function startCamera() {
        const request = ++generation.current;
        setCamera("starting");
        setResult(null);
        try {
          const media = await navigator.mediaDevices.getUserMedia({
            video: { facingMode: "user", width: { ideal: 720 } }, audio: false,
          });
          if (request !== generation.current) {
            media.getTracks().forEach(track => track.stop());
            return;
          }
          stream.current = media;
          video.current.srcObject = media;
          await video.current.play();
          if (request === generation.current) setCamera("ready");
        } catch {
          if (request !== generation.current) return;
          releaseCamera();
          setCamera("off");
          setResult({ verdict: "Unable to verify", detail: "Allow camera access and try again." });
        }
      }

      function stopCamera() {
        generation.current++;
        releaseCamera();
        setCamera("off");
        setChecking(false);
        setResult(null);
      }

      async function compare() {
        const request = generation.current;
        setChecking(true);
        setResult(null);
        try {
          if (blocked || !documentImage) throw Error(hint);
          if (!cameraReady) throw Error("Start the camera and wait for a clear preview.");
          const [api, descriptor] = await Promise.all([loadModel(), reference.current]);
          if (request !== generation.current) return;
          if (!descriptor) throw Error("The document portrait is unavailable.");
          const distances = [];
          const frame = document.createElement("canvas");
          for (let index = 0; index < 3; index++) {
            if (request !== generation.current) return;
            const liveVideo = video.current;
            if (!stream.current?.active || !liveVideo || liveVideo.readyState < 2 || liveVideo.paused) {
              throw new Error("Start the camera and wait for a clear preview.");
            }
            const face = await getDescriptor(api, snapshotCamera(liveVideo, frame), "The camera frame");
            distances.push(api.euclideanDistance(descriptor, face));
            if (index < 2 && distances.some(distance => distance <= 0.5) && distances.some(distance => distance >= 0.6)) break;
            if (index < 2) await new Promise(resolve => requestAnimationFrame(resolve));
          }
          if (request !== generation.current) return;
          const verdict = verdictForDistances(distances);
          setResult({ verdict, detail: verdict === "Unable to verify"
            ? "The comparison was inconclusive. Face the camera in even light and try again."
            : "Result based on comparison with the ID portrait across three camera frames." });
        } catch (error) {
          if (request === generation.current) {
            setResult({ verdict: "Unable to verify", detail: error.message || "The comparison failed. Try again." });
          }
        } finally {
          if (request === generation.current) setChecking(false);
        }
      }

      const panel = "glass rounded-2xl p-5 border border-slate-200";
      const button = "rounded-xl border border-slate-300 px-4 py-2 font-semibold disabled:opacity-50";
      const tone = result?.verdict === "Match" ? "#166534" : result?.verdict === "Mismatch" ? "#b91c1c" : "#92400e";
      const cameraReady = camera === "ready";
      const hint = blocked ? "Use a document without a tampering flag." : !documentImage
        ? "Scan a document with a clear face in Verify Document first." : !portrait ? referenceStatus : !cameraReady ? "Start the camera to compare." : "";
      const previewStyle = { display: "block", width: "100%", maxHeight: "min(34vh, 18rem)", objectFit: "contain" };
      return h("section", { className: "mx-auto max-w-5xl px-4 py-6 text-slate-900", style: { position: "relative", zIndex: 1 } },
        h("div", { className: panel + " mb-4" },
          h("h2", { className: "text-xl font-bold" }, "Live face comparison"),
          h("div", { className: "mt-3 flex flex-wrap gap-2" },
            h("button", { type: "button", className: button, disabled: camera === "starting",
              onClick: cameraReady ? stopCamera : startCamera },
              cameraReady ? "Stop camera" : camera === "starting" ? "Starting camera…" : "Start camera"),
            h("button", { type: "button", className: button + " accent-grad text-white",
              disabled: checking, onClick: compare },
              checking ? "Comparing faces…" : "Compare faces")),
          h("div", { "aria-live": "polite", "aria-busy": checking },
            result ? h("div", { className: "mt-3" },
              h("p", { className: "text-2xl font-bold", style: { color: tone } }, result.verdict),
              h("p", { className: "mt-1 text-sm" }, result.detail))
              : h("p", { className: "mt-2 text-sm text-slate-600" }, checking
                ? "Keep your face centered while the model reads three camera frames."
                : hint || "Keep one face in frame and tap Compare faces."))),
        h("div", { className: "grid gap-4 md:grid-cols-2" },
          h("div", { className: panel },
            h("h3", { className: "mb-2 font-semibold" }, "ID portrait"),
            (portrait || preview && !previewFailed) && h("img", {
              key: portrait || preview,
              src: portrait || preview,
              onError: event => {
                if (!portrait && documentImage && event.currentTarget.getAttribute("src") !== documentImage) {
                  event.currentTarget.src = documentImage;
                } else {
                  setPreviewFailed(true);
                }
              },
              alt: portrait ? "Face cropped from your document" : "Scanned document preview",
              style: previewStyle
            }),
            !portrait && h("p", { className: "mt-2 text-sm text-slate-600", role: "status" },
              blocked || !documentImage ? hint : previewFailed ? "Preview unavailable. Scan the document again in Verify Document." : referenceStatus),
            (!documentImage || blocked) && onOpenDocument && h("button", {
              type: "button", className: button + " mt-3", onClick: onOpenDocument
            }, "Go to Verify Document")),
          h("div", { className: panel },
            h("h3", { className: "mb-2 font-semibold" }, "Live camera"),
            h("video", { ref: video, muted: true, autoPlay: true, playsInline: true,
              style: { ...previewStyle, display: camera === "off" ? "none" : "block" }, className: "rounded-xl" }),
            camera === "off" && h("p", { className: "text-sm text-slate-600" }, "Camera is off."))),
        h("p", { className: "mt-3 text-sm text-slate-600" }, "Face comparison runs on this device. Liveness and replay detection are unavailable."));
    };
  };
})();
