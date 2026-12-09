(() => {
  "use strict";

  // face-api.js 0.22.2 and its model weights are served from this app.
  const scriptBase = document.currentScript?.src
    ? new URL(".", document.currentScript.src)
    : new URL("./", window.location.href);
  const scriptUrl = new URL("vendor/face-api/face-api.min.js", scriptBase).href;
  const weightsUrl = new URL("vendor/face-api", scriptBase).href.replace(/\/$/, "");
  let modelPromise;

  function loadModel() {
    if (modelPromise) return modelPromise;
    modelPromise = (async () => {
      if (!window.faceapi) {
        const script = document.createElement("script");
        script.src = scriptUrl;
        await new Promise((resolve, reject) => {
          const timer = setTimeout(() => reject(new Error("Model download timed out")), 18000);
          script.onload = () => { clearTimeout(timer); resolve(); };
          script.onerror = () => { clearTimeout(timer); reject(new Error("Model script unavailable")); };
          document.head.append(script);
        }).finally(() => script.remove());
      }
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

  function sourceDimensions(source) {
    return {
      width: source.naturalWidth || source.videoWidth || source.width || 0,
      height: source.naturalHeight || source.videoHeight || source.height || 0,
    };
  }

  function pickPrimaryDocumentFace(faces, width, documentTypeId) {
    if (faces.length <= 1) return faces;
    const type = (documentTypeId || "").toLowerCase();
    const preferLeft = type.includes("aadhaar") || type.includes("pan") || type.includes("voter");
    const preferRight = type.includes("passport") || type.includes("dl") || type.includes("driving");
    const ranked = [...faces].sort((a, b) => {
      const scoreFace = face => {
        const area = face.detection.box.width * face.detection.box.height;
        const cx = (face.detection.box.x + face.detection.box.width / 2) / (width || 1);
        let weight = 1;
        if (preferLeft) weight = cx <= 0.56 ? 1.45 : 0.7;
        else if (preferRight) weight = cx >= 0.44 ? 1.45 : 0.7;
        return area * weight * Math.max(0.5, face.detection.score);
      };
      return scoreFace(b) - scoreFace(a);
    });
    const [primary, secondary] = ranked;
    const area = face => face.detection.box.width * face.detection.box.height;
    if (area(primary) >= area(secondary) * 1.35 && primary.detection.score >= 0.45) {
      return [primary];
    }
    return faces;
  }

  function cropPortrait(source, box) {
    const { width: srcW, height: srcH } = sourceDimensions(source);
    const margin = Math.max(box.width, box.height) * 0.28;
    const left = Math.max(0, Math.floor(box.x - margin));
    const top = Math.max(0, Math.floor(box.y - margin));
    const right = Math.min(srcW, Math.ceil(box.x + box.width + margin));
    const bottom = Math.min(srcH, Math.ceil(box.y + box.height + margin));
    const crop = document.createElement("canvas");
    crop.width = Math.max(1, right - left);
    crop.height = Math.max(1, bottom - top);
    crop.getContext("2d").drawImage(source, left, top, crop.width, crop.height, 0, 0, crop.width, crop.height);
    return crop.toDataURL("image/jpeg", 0.92);
  }

  async function detectDocumentDescriptor(api, image, documentTypeId, fallbackUrl, onCrop) {
    const detectOn = async (source, minConfidence) => {
      const { width, height } = sourceDimensions(source);
      if (!width || !height) return { source, faces: [] };
      const raw = await api.detectAllFaces(source, new api.SsdMobilenetv1Options({
        minConfidence,
      })).withFaceLandmarks(true).withFaceDescriptors();
      return { source, faces: pickPrimaryDocumentFace(raw, width, documentTypeId) };
    };

    const { width: origW, height: origH } = sourceDimensions(image);
    let pass = await detectOn(image, 0.42);
    const firstBox = pass.faces[0]?.detection?.box;
    const needsUpscale = (!pass.faces.length || (firstBox && Math.min(firstBox.width, firstBox.height) < 42))
      && Math.max(origW, origH) > 0 && Math.max(origW, origH) < 1200;

    if (needsUpscale) {
      const scale = Math.min(2.5, 1100 / Math.max(origW, origH));
      const upscaled = document.createElement("canvas");
      upscaled.width = Math.round(origW * scale);
      upscaled.height = Math.round(origH * scale);
      upscaled.getContext("2d").drawImage(image, 0, 0, upscaled.width, upscaled.height);
      const retry = await detectOn(upscaled, 0.35);
      if (retry.faces.length) pass = retry;
    }

    if (!pass.faces.length && fallbackUrl && fallbackUrl !== image.src) {
      try {
        const portraitImg = await readPortrait(fallbackUrl);
        const fbPass = await detectOn(portraitImg, 0.35);
        if (fbPass.faces.length) pass = fbPass;
      } catch {
        // Ignore fallback decode errors and surface primary error below.
      }
    }

    if (pass.faces.length !== 1) {
      throw new Error("The document" + (pass.faces.length ? " contains multiple equally prominent faces." : " has no detectable face."));
    }
    const { detection, descriptor } = pass.faces[0];
    if (Math.min(detection.box.width, detection.box.height) < 26 || detection.score < 0.42) {
      throw new Error("The document needs a larger, clearer face.");
    }
    if (descriptor.length !== 128 || !descriptor.every(Number.isFinite)) {
      throw new Error("The face model could not read the facial features.");
    }
    if (onCrop) onCrop(cropPortrait(pass.source, detection.box));
    return descriptor;
  }

  async function detectCameraDescriptor(api, canvas) {
    let faces = await api.detectAllFaces(canvas, new api.SsdMobilenetv1Options({
      minConfidence: 0.45,
    })).withFaceLandmarks(true).withFaceDescriptors();
    if (faces.length > 1) {
      const area = face => face.detection.box.width * face.detection.box.height;
      const sorted = [...faces].sort((a, b) => area(b) - area(a));
      if (area(sorted[1]) <= area(sorted[0]) * 0.35) {
        faces = [sorted[0]];
      } else {
        throw new Error("Keep only one face in the camera frame.");
      }
    }
    if (faces.length !== 1) {
      return { ok: false, reason: "No clear face detected in the camera frame." };
    }
    const { detection, descriptor } = faces[0];
    const minFacePx = Math.max(40, Math.round(Math.min(canvas.width, canvas.height) * 0.10));
    if (Math.min(detection.box.width, detection.box.height) < minFacePx || detection.score < 0.48) {
      return { ok: false, reason: "Move closer and face the camera in even light." };
    }
    if (descriptor.length !== 128 || !descriptor.every(Number.isFinite)) {
      return { ok: false, reason: "The face model could not read the camera facial features." };
    }
    return { ok: true, descriptor };
  }

  // Calibrated for face-api.js ResNet-34 Euclidean distances (0.60 standard cutoff).
  function verdictForDistances(distances) {
    if (distances.length < 2 || !distances.every(Number.isFinite)) return "Unable to verify";
    const sorted = [...distances].sort((a, b) => a - b);
    const median = sorted[Math.floor(sorted.length / 2)];
    const max = sorted[sorted.length - 1];
    const matchVotes = distances.filter(distance => distance <= 0.59).length;
    const mismatchVotes = distances.filter(distance => distance >= 0.60).length;
    const needed = Math.ceil(distances.length * 0.66);
    if (median <= 0.57 && matchVotes >= needed && max < 0.68) return "Match";
    if (median >= 0.62 && mismatchVotes >= needed) return "Mismatch";
    return "Unable to verify";
  }

  function snapshotCamera(video, canvas) {
    const scale = Math.min(1, 720 / Math.max(video.videoWidth, video.videoHeight));
    canvas.width = Math.max(1, Math.round(video.videoWidth * scale));
    canvas.height = Math.max(1, Math.round(video.videoHeight * scale));
    canvas.getContext("2d").drawImage(video, 0, 0, canvas.width, canvas.height);
    return canvas;
  }

  function readPortrait(source) {
    const image = new Image();
    image.src = source;
    return image.decode().then(() => image);
  }

  async function waitForVideoReady(videoEl) {
    if (!videoEl) return false;
    if (videoEl.readyState >= 2 && videoEl.videoWidth > 0) return true;
    return new Promise(resolve => {
      const deadline = setTimeout(() => {
        cleanup();
        resolve(videoEl.readyState >= 2 && videoEl.videoWidth > 0);
      }, 2500);
      const onReady = () => {
        if (videoEl.readyState >= 2 && videoEl.videoWidth > 0) {
          cleanup();
          resolve(true);
        }
      };
      const cleanup = () => {
        clearTimeout(deadline);
        videoEl.removeEventListener("loadeddata", onReady);
        videoEl.removeEventListener("canplay", onReady);
        videoEl.removeEventListener("playing", onReady);
        videoEl.removeEventListener("loadedmetadata", onReady);
      };
      videoEl.addEventListener("loadeddata", onReady);
      videoEl.addEventListener("canplay", onReady);
      videoEl.addEventListener("playing", onReady);
      videoEl.addEventListener("loadedmetadata", onReady);
    });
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
        const fallbackPortrait = identityDocument?.previewUrl && identityDocument.previewUrl !== documentImage
          ? identityDocument.previewUrl
          : undefined;
        const pending = (async () => {
          const [api, image] = await Promise.all([loadModel(), readPortrait(documentImage)]);
          if (!current) return;
          return detectDocumentDescriptor(api, image, documentTypeId, fallbackPortrait, crop => {
            if (current) {
              setPortrait(crop);
              setReferenceStatus("Portrait extracted from your document.");
            }
          });
        })();
        reference.current = pending;
        pending.catch(error => {
          if (current) setReferenceStatus(error.message || "Could not read the document portrait.");
        });
        return () => { current = false; };
      }, [documentImage, blocked, documentTypeId, identityDocument?.previewUrl]);

      async function startCamera() {
        const request = ++generation.current;
        setCamera("starting");
        setResult(null);
        try {
          if (!navigator.mediaDevices?.getUserMedia) {
            throw new Error("Camera access is not supported in this browser.");
          }
          let media;
          try {
            media = await navigator.mediaDevices.getUserMedia({
              video: { facingMode: "user", width: { ideal: 720 } }, audio: false,
            });
          } catch {
            media = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
          }
          if (request !== generation.current) {
            media.getTracks().forEach(track => track.stop());
            return;
          }
          stream.current = media;
          if (!video.current) throw new Error("Camera preview unavailable.");
          video.current.srcObject = media;
          await video.current.play();
          await waitForVideoReady(video.current);
          if (request === generation.current) setCamera("ready");
        } catch (err) {
          if (request !== generation.current) return;
          releaseCamera();
          setCamera("off");
          setResult({ verdict: "Unable to verify", detail: err?.message && /not supported/i.test(err.message) ? err.message : "Allow camera access and try again." });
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
          if (blocked) throw Error("Use a document without a tampering flag.");
          if (!documentImage) throw Error("Scan a document with a clear face in Verify Document first.");
          if (camera !== "ready") throw Error("Start the camera and wait for a clear preview.");
          const [api, descriptor] = await Promise.all([loadModel(), reference.current]);
          if (request !== generation.current) return;
          if (!descriptor) throw Error(referenceStatus || "The document portrait is unavailable.");
          const distances = [];
          let lastMiss = "No clear face detected in the camera frame.";
          const frame = document.createElement("canvas");
          for (let attempt = 0; attempt < 6 && distances.length < 3; attempt++) {
            if (request !== generation.current) return;
            const liveVideo = video.current;
            if (!stream.current?.active || !liveVideo || liveVideo.readyState < 2 || liveVideo.videoWidth < 16 || liveVideo.paused) {
              throw new Error("Start the camera and wait for a clear preview.");
            }
            const sample = await detectCameraDescriptor(api, snapshotCamera(liveVideo, frame));
            if (sample.ok) {
              distances.push(api.euclideanDistance(descriptor, sample.descriptor));
            } else {
              lastMiss = sample.reason || lastMiss;
            }
            if (distances.length < 3 && attempt < 5) {
              await new Promise(resolve => setTimeout(resolve, 110));
            }
          }
          if (request !== generation.current) return;
          if (distances.length < 2) throw new Error(lastMiss);
          const verdict = verdictForDistances(distances);
          const sorted = [...distances].sort((a, b) => a - b);
          const median = sorted[Math.floor(sorted.length / 2)];
          const similarity = Math.max(0, Math.min(99, Math.round((1 - median / 1.15) * 100)));
          const medianStr = median.toFixed(3);
          const detail = verdict === "Match"
            ? `The live camera face closely matches the extracted ID portrait across ${distances.length} frames (${similarity}% similarity, median distance ${medianStr} within the 0.57 match threshold).`
            : verdict === "Mismatch"
              ? `The live camera face does not match the ID portrait across ${distances.length} frames (${similarity}% similarity, median distance ${medianStr} exceeds the 0.57 match limit).`
              : `Comparison inconclusive across ${distances.length} frames (${similarity}% similarity, median distance ${medianStr}). Hold steady in even light and try again.`;
          setResult({
            verdict,
            similarity,
            medianDistance: medianStr,
            distances: distances.map(d => d.toFixed(3)),
            frameCount: distances.length,
            detail,
          });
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
              disabled: checking || camera === "starting", onClick: compare },
              checking ? "Comparing faces…" : camera === "starting" ? "Waiting for camera…" : "Compare faces")),
          h("div", { "aria-live": "polite", "aria-busy": checking },
            result ? (() => {
              const isMatch = result.verdict === "Match";
              const isMismatch = result.verdict === "Mismatch";
              const boxStyle = isMatch
                ? { marginTop: "0.75rem", padding: "1rem", borderRadius: "0.875rem", background: "#ecfdf5", border: "2px solid #10b981", color: "#064e3b" }
                : isMismatch
                  ? { marginTop: "0.75rem", padding: "1rem", borderRadius: "0.875rem", background: "#fef2f2", border: "2px solid #ef4444", color: "#7f1d1d" }
                  : { marginTop: "0.75rem", padding: "1rem", borderRadius: "0.875rem", background: "#fffbeb", border: "2px solid #f59e0b", color: "#78350f" };
              const badgeStyle = {
                display: "inline-block",
                padding: "0.2rem 0.7rem",
                borderRadius: "9999px",
                fontSize: "0.8rem",
                fontWeight: 800,
                letterSpacing: "0.04em",
                color: "#ffffff",
                background: isMatch ? "#16a34a" : isMismatch ? "#dc2626" : "#d97706",
              };
              return h("div", { style: boxStyle },
                h("div", { style: { display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: "0.5rem" } },
                  h("span", { style: badgeStyle }, isMatch ? "MATCH" : isMismatch ? "MISMATCH" : "UNABLE TO VERIFY"),
                  typeof result.similarity === "number" && h("span", { style: { fontWeight: 700, fontSize: "0.9rem" } }, `${result.similarity}% similarity`)),
                h("p", { className: "mt-2 text-xs font-bold uppercase tracking-wider", style: { opacity: 0.8 } },
                  isMatch ? "Why it matched" : isMismatch ? "Why it mismatched" : "Why comparison stopped"),
                h("p", { className: "mt-1 text-sm font-medium" }, result.detail),
                result.distances && h("div", { className: "mt-3 grid gap-2 sm:grid-cols-3 text-xs", style: { paddingTop: "0.65rem", borderTop: "1px solid rgba(0,0,0,0.1)" } },
                  h("div", null, h("span", { style: { opacity: 0.75 } }, "Median distance: "), h("strong", null, `${result.medianDistance} (<= 0.57 match)`)),
                  h("div", null, h("span", { style: { opacity: 0.75 } }, "Frame distances: "), h("strong", null, result.distances.join(", "))),
                  h("div", null, h("span", { style: { opacity: 0.75 } }, "Document: "), h("strong", null, identityDocument?.fileName || documentTypeId || "Uploaded ID"))));
            })()
              : h("p", { className: "mt-2 text-sm text-slate-600" }, checking
                ? "Keep your face centered while the model compares camera frames."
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
