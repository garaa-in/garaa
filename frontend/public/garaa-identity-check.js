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
      await Promise.all([
        api.nets.ssdMobilenetv1.loadFromUri(weightsUrl),
        api.nets.faceLandmark68TinyNet.loadFromUri(weightsUrl),
        api.nets.faceRecognitionNet.loadFromUri(weightsUrl),
      ]);
      return api;
    })().catch(error => {
      modelPromise = undefined;
      throw error;
    });
    return modelPromise;
  }

  async function getDescriptor(api, image, label) {
    const faces = await api.detectAllFaces(image, new api.SsdMobilenetv1Options({
      minConfidence: 0.5,

    })).withFaceLandmarks(true).withFaceDescriptors();
    if (faces.length !== 1) {
      throw new Error(label + (faces.length ? " must contain only one face." : " has no detectable face."));
    }
    const { detection, descriptor } = faces[0];
    if (Math.min(detection.box.width, detection.box.height) < 72 || detection.score < 0.65) {
      throw new Error(label + " needs a larger, clearer face.");
    }
    if (descriptor.length !== 128 || !descriptor.every(Number.isFinite)) {
      throw new Error("The face model could not read the facial features.");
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

  function readPortrait(source) {
    const image = new Image();
    image.src = source;
    return image.decode().then(() => image);
  }

  window.createGaraaIdentityCheck = ({ h, useState, useRef, useEffect }) => {
    return function LiveFaceCheck({ documentImage, isTampered }) {
      const [portrait, setPortrait] = useState(documentImage || "");
      const [camera, setCamera] = useState("off");
      const [checking, setChecking] = useState(false);
      const [result, setResult] = useState(null);
      const video = useRef(null);
      const stream = useRef(null);
      const uploadUrl = useRef("");
      const generation = useRef(0);
      const blocked = Boolean(isTampered && portrait === documentImage);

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

      function upload(event) {
        const file = event.target.files?.[0];
        event.target.value = "";
        if (!file) return;
        if (!file.type.startsWith("image/")) {
          setResult({ verdict: "Unable to verify", detail: "Choose an image containing the ID portrait." });
          return;
        }
        if (uploadUrl.current) URL.revokeObjectURL(uploadUrl.current);
        uploadUrl.current = URL.createObjectURL(file);
        setPortrait(uploadUrl.current);
        setResult(null);
      }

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
          const [api, referenceImage] = await Promise.all([loadModel(), readPortrait(portrait)]);
          if (request !== generation.current) return;
          const reference = await getDescriptor(api, referenceImage, "The ID portrait");
          const distances = [];
          for (let index = 0; index < 3; index++) {
            if (request !== generation.current) return;
            const liveVideo = video.current;
            if (!stream.current?.active || !liveVideo || liveVideo.readyState < 2 || liveVideo.paused) {
              throw new Error("Start the camera and wait for a clear preview.");
            }
            const face = await getDescriptor(api, liveVideo, "The camera frame");
            distances.push(api.euclideanDistance(reference, face));
            if (index < 2) await new Promise(resolve => setTimeout(resolve, 300));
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
      return h("section", { className: "mx-auto max-w-5xl px-4 py-6 text-slate-900" },
        h("h2", { className: "text-3xl font-bold" }, "Identity Check"),
        h("p", { className: "my-3 text-slate-600" }, "Compare one ID portrait with three frames from your live camera. Face images are processed on this device for this check."),
        h("div", { className: "grid gap-4 md:grid-cols-2" },
          h("div", { className: panel },
            h("h3", { className: "mb-3 font-semibold" }, "ID portrait"),
            portrait && h("img", { src: portrait, alt: "Reference portrait", className: "mb-3 max-h-72 w-full object-contain" }),
            h("input", { type: "file", accept: "image/*", "aria-label": "Upload ID portrait", disabled: checking, onChange: upload }),
            blocked && h("p", { className: "mt-3 text-red-700" }, "This scan was flagged. Choose another reference image.")),
          h("div", { className: panel },
            h("h3", { className: "mb-3 font-semibold" }, "Live camera"),
            h("video", { ref: video, muted: true, autoPlay: true, playsInline: true, hidden: camera === "off", className: "mb-3 max-h-72 w-full rounded-xl" }),
            h("button", { type: "button", className: button, disabled: camera === "starting",
              onClick: camera === "ready" ? stopCamera : startCamera }, camera === "ready" ? "Stop camera" : camera === "starting" ? "Starting camera…" : "Start camera"))),
        h("button", { type: "button", className: button + " mt-4",
          disabled: !portrait || blocked || camera !== "ready" || checking, onClick: compare }, checking ? "Comparing faces…" : "Compare faces"),
        h("div", { "aria-live": "polite" }, result && h("div", { className: panel + " mt-4" },
          h("p", { className: "text-2xl font-bold", style: { color: tone } }, result.verdict),
          h("p", { className: "mt-1" }, result.detail))),
        h("p", { className: "mt-3 text-sm text-slate-600" }, "Face comparison only. Liveness and replay detection are unavailable."));
    };
  };
})();
