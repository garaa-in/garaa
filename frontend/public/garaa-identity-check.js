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
    return { ok: true, descriptor, landmarks: faces[0].landmarks };
  }

  const LIVENESS_TASKS = [
    { id: "smile", label: "Smile", prompt: "SMILE clearly at the camera" },
    { id: "up", label: "Look up", prompt: "Tilt your chin slightly UPWARD" },
    { id: "left", label: "Turn left", prompt: "Turn your head slightly LEFT" },
    { id: "right", label: "Turn right", prompt: "Turn your head slightly RIGHT" },
  ];

  function pickRandomChallenge(previousId) {
    const pool = LIVENESS_TASKS.filter(item => item.id !== previousId);
    return pool[Math.floor(Math.random() * pool.length)];
  }

  function measureFacePose(landmarks) {
    const pts = landmarks?.positions;
    if (!pts || pts.length < 68) return null;
    const leftEye = { x: (pts[36].x + pts[39].x) / 2, y: (pts[36].y + pts[39].y) / 2 };
    const rightEye = { x: (pts[42].x + pts[45].x) / 2, y: (pts[42].y + pts[45].y) / 2 };
    const eyeMid = { x: (leftEye.x + rightEye.x) / 2, y: (leftEye.y + rightEye.y) / 2 };
    const eyeDist = Math.max(16, Math.hypot(rightEye.x - leftEye.x, rightEye.y - leftEye.y));
    const nose = pts[30];
    const jawW = Math.max(20, pts[16].x - pts[0].x);
    const yawEye = (nose.x - eyeMid.x) / eyeDist;
    const yawJaw = ((nose.x - pts[0].x) / jawW) - 0.5;
    const yaw = (yawEye + yawJaw) * 0.5;
    const pitch = (nose.y - eyeMid.y) / eyeDist;
    const mouthW = Math.hypot(pts[54].x - pts[48].x, pts[54].y - pts[48].y) / eyeDist;
    const mouthH = Math.hypot(pts[57].x - pts[51].x, pts[57].y - pts[51].y) / eyeDist;
    const lipMidY = (pts[51].y + pts[57].y) / 2;
    const cornerMidY = (pts[48].y + pts[54].y) / 2;
    const cornerLift = (lipMidY - cornerMidY) / eyeDist;
    return { yaw, pitch, smile: mouthW, mouthOpen: mouthH, cornerLift };
  }

  function evaluateChallenge(taskId, baseline, pose) {
    if (!baseline || !pose) return { passed: false, hint: "Center your face in the frame first." };
    if (taskId === "smile") {
      const widened = pose.smile - baseline.smile >= 0.05;
      const lifted = pose.cornerLift - baseline.cornerLift >= 0.015 || pose.mouthOpen - baseline.mouthOpen >= 0.025;
      return widened && (lifted || pose.smile - baseline.smile >= 0.08)
        ? { passed: true, hint: "Smile detected!" }
        : { passed: false, hint: "Now give a wider natural smile." };
    }
    if (taskId === "up") {
      return baseline.pitch - pose.pitch >= 0.055
        ? { passed: true, hint: "Upward tilt detected!" }
        : { passed: false, hint: "Tilt your chin slightly higher toward the top." };
    }
    if (taskId === "left") {
      return baseline.yaw - pose.yaw >= 0.06
        ? { passed: true, hint: "Left turn detected!" }
        : { passed: false, hint: "Turn your head slightly further to the LEFT." };
    }
    if (taskId === "right") {
      return pose.yaw - baseline.yaw >= 0.06
        ? { passed: true, hint: "Right turn detected!" }
        : { passed: false, hint: "Turn your head slightly further to the RIGHT." };
    }
    return { passed: false, hint: "Follow the on-screen liveness prompt." };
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
    const ctx = canvas.getContext("2d");
    ctx.save();
    ctx.translate(canvas.width, 0);
    ctx.scale(-1, 1);
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    ctx.restore();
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
      const [challenge, setChallenge] = useState(null);
      const [result, setResult] = useState(null);
      const video = useRef(null);
      const stream = useRef(null);
      const uploadUrl = useRef("");
      const generation = useRef(0);
      const lastChallengeId = useRef(null);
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
        setChallenge(null);
        setResult(null);
      }

      async function compare() {
        const request = generation.current;
        setChecking(true);
        setResult(null);
        const task = pickRandomChallenge(lastChallengeId.current);
        lastChallengeId.current = task.id;
        setChallenge({ ...task, status: "active", hint: "Hold steady 1 moment, then: " + task.prompt });
        try {
          if (blocked) throw Error("Use a document without a tampering flag.");
          if (!documentImage) throw Error("Scan a document with a clear face in Verify Document first.");
          if (camera !== "ready") throw Error("Start the camera and wait for a clear preview.");
          const [api, descriptor] = await Promise.all([loadModel(), reference.current]);
          if (request !== generation.current) return;
          if (!descriptor) throw Error(referenceStatus || "The document portrait is unavailable.");
          const frontalDistances = [];
          let baselinePose = null;
          let baselineDescriptor = null;
          let challengePassed = false;
          let lastMiss = "No clear face detected in the camera frame.";
          const frame = document.createElement("canvas");
          const deadline = Date.now() + 7500;
          for (let attempt = 0; attempt < 44 && Date.now() < deadline; attempt++) {
            if (request !== generation.current) return;
            const liveVideo = video.current;
            if (!stream.current?.active || !liveVideo || liveVideo.readyState < 2 || liveVideo.videoWidth < 16 || liveVideo.paused) {
              throw new Error("Start the camera and wait for a clear preview.");
            }
            const sample = await detectCameraDescriptor(api, snapshotCamera(liveVideo, frame));
            if (sample.ok) {
              const pose = measureFacePose(sample.landmarks);
              const distToDoc = api.euclideanDistance(descriptor, sample.descriptor);
              if (!baselineDescriptor) {
                baselineDescriptor = sample.descriptor;
                baselinePose = pose;
                frontalDistances.push(distToDoc);
                setChallenge({ ...task, status: "active", hint: task.prompt });
              } else {
                const selfConsistency = api.euclideanDistance(baselineDescriptor, sample.descriptor);
                if (selfConsistency > 0.62) {
                  throw new Error("Face changed mid-verification. Keep the same person in front of the camera.");
                }
                if (pose && Math.abs(pose.yaw) < 0.08 && frontalDistances.length < 3) {
                  frontalDistances.push(distToDoc);
                }
                const check = evaluateChallenge(task.id, baselinePose, pose);
                if (check.passed) {
                  challengePassed = true;
                  if (frontalDistances.length < 2) frontalDistances.push(distToDoc);
                  setChallenge({ ...task, status: "passed", hint: check.hint });
                  break;
                } else {
                  setChallenge({ ...task, status: "active", hint: check.hint });
                }
              }
            } else {
              lastMiss = sample.reason || lastMiss;
            }
            await new Promise(resolve => setTimeout(resolve, 165));
          }
          if (request !== generation.current) return;
          if (frontalDistances.length < 2 && baselineDescriptor) {
            frontalDistances.push(api.euclideanDistance(descriptor, baselineDescriptor));
          }
          if (frontalDistances.length < 2) throw new Error(lastMiss);
          if (!challengePassed) {
            setChallenge({ ...task, status: "failed", hint: `Did not complete "${task.label}".` });
            const failResult = {
              verdict: "Mismatch",
              livenessLabel: `Failed (${task.label})`,
              livenessOk: false,
              detail: `Liveness check failed: "${task.prompt}" was not completed. Static photos and pre-recorded AI videos cannot pass random live prompts.`,
            };
            window.__crivexLastFaceCheck = {
              ...failResult,
              documentName: identityDocument?.fileName || documentTypeId || "Uploaded ID",
              checkedAt: new Date().toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" }),
            };
            try {
              const prev = window.__crivexLastResultSummary || {};
              window.__crivexLastResultSummary = {
                ...prev,
                status: prev.status || "FAILED",
                verdict: prev.verdict || "MISMATCH",
                detectedType: prev.detectedType || (documentTypeId ? `${documentTypeId.toUpperCase()} ID` : "Identity Check"),
                riskLevel: "HIGH",
                issueTitles: Array.from(new Set([...(prev.issueTitles || []), "Live anti-spoof liveness check failed"])).slice(0, 6),
                hasFaceComparison: true,
                faceVerdict: failResult.verdict,
                faceSimilarity: null,
                livenessOk: false,
              };
            } catch {}
            setResult(failResult);
            return;
          }
          const verdict = verdictForDistances(frontalDistances);
          const sorted = [...frontalDistances].sort((a, b) => a - b);
          const median = sorted[Math.floor(sorted.length / 2)];
          const similarity = Math.max(0, Math.min(99, Math.round((1 - median / 1.15) * 100)));
          const medianStr = median.toFixed(3);
          const detail = verdict === "Match"
            ? `Live liveness (${task.label}) verified and face matches ID portrait (${similarity}% similarity across ${frontalDistances.length} frames).`
            : verdict === "Mismatch"
              ? `Face does not match the ID portrait (${similarity}% similarity, distance ${medianStr} > 0.57 threshold).`
              : `Inconclusive (${similarity}% similarity, distance ${medianStr}). Center face in even light and retry.`;
          const finalResult = {
            verdict,
            similarity,
            medianDistance: medianStr,
            distances: frontalDistances.map(d => d.toFixed(3)),
            frameCount: frontalDistances.length,
            livenessLabel: `Passed (${task.label})`,
            livenessOk: true,
            detail,
          };
          window.__crivexLastFaceCheck = {
            ...finalResult,
            documentName: identityDocument?.fileName || documentTypeId || "Uploaded ID",
            checkedAt: new Date().toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" }),
          };
          try {
            const prev = window.__crivexLastResultSummary || {};
            const isFaceBad = verdict === "Mismatch";
            window.__crivexLastResultSummary = {
              ...prev,
              status: prev.status || (verdict === "Match" ? "VERIFIED" : isFaceBad ? "FAILED" : "NEEDS_REVIEW"),
              verdict: prev.verdict || verdict.toUpperCase(),
              detectedType: prev.detectedType || (documentTypeId ? `${documentTypeId.toUpperCase()} ID` : "Identity Check"),
              riskLevel: prev.riskLevel || (isFaceBad ? "HIGH" : verdict === "Match" ? "LOW" : "MEDIUM"),
              issueTitles: isFaceBad
                ? Array.from(new Set([...(prev.issueTitles || []), "Live face does not match ID portrait"])).slice(0, 6)
                : prev.issueTitles || [],
              hasFaceComparison: true,
              faceVerdict: verdict,
              faceSimilarity: similarity,
              livenessOk: true,
            };
          } catch {}
          setResult(finalResult);
        } catch (error) {
          if (request === generation.current) {
            setChallenge(null);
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
            challenge && checking && h("div", {
              style: {
                marginTop: "0.75rem", padding: "0.85rem 1rem", borderRadius: "0.875rem",
                background: challenge.status === "passed" ? "#ecfdf5" : "#eff6ff",
                border: challenge.status === "passed" ? "1.5px solid #10b981" : "1.5px solid #3b82f6",
                color: challenge.status === "passed" ? "#065f46" : "#1e3a8a",
              }
            },
              h("div", { style: { fontSize: "0.75rem", fontWeight: 800, letterSpacing: "0.06em", textTransform: "uppercase" } },
                challenge.status === "passed" ? "✓ Liveness task completed" : "Live Anti-Spoof Task"),
              h("div", { style: { fontSize: "1.25rem", fontWeight: 900, marginTop: "0.2rem" } }, challenge.prompt),
              h("div", { style: { fontSize: "0.85rem", fontWeight: 600, marginTop: "0.2rem", opacity: 0.9 } }, challenge.hint)),
            result ? (() => {
              const isMatch = result.verdict === "Match";
              const isMismatch = result.verdict === "Mismatch";
              const headColor = isMatch ? "#047857" : isMismatch ? "#be123c" : "#b45309";
              const boxStyle = isMatch
                ? { marginTop: "0.85rem", padding: "1.15rem 1.25rem", borderRadius: "1rem", background: "#f0fdf4", border: "1.5px solid #22c55e", color: "#052e16" }
                : isMismatch
                  ? { marginTop: "0.85rem", padding: "1.15rem 1.25rem", borderRadius: "1rem", background: "#fef2f2", border: "1.5px solid #ef4444", color: "#450a0a" }
                  : { marginTop: "0.85rem", padding: "1.15rem 1.25rem", borderRadius: "1rem", background: "#fffbeb", border: "1.5px solid #f59e0b", color: "#451a03" };
              return h("div", { style: boxStyle },
                h("div", { style: { display: "flex", alignItems: "baseline", justifyContent: "space-between", flexWrap: "wrap", gap: "0.75rem" } },
                  h("div", { style: { fontSize: "2.1rem", lineHeight: 1.05, fontWeight: 900, letterSpacing: "0.02em", color: headColor } },
                    isMatch ? "MATCH" : isMismatch ? "MISMATCH" : "UNABLE TO VERIFY"),
                  typeof result.similarity === "number" && h("div", { style: { fontSize: "1.3rem", fontWeight: 800, color: headColor } }, `${result.similarity}% similarity`)),
                h("p", { style: { marginTop: "0.55rem", fontSize: "0.95rem", fontWeight: 600, color: "#0f172a" } }, result.detail),
                h("div", {
                  style: {
                    marginTop: "0.85rem", paddingTop: "0.75rem", borderTop: "1px solid rgba(15, 23, 42, 0.12)",
                    display: "flex", flexWrap: "wrap", gap: "0.75rem 1.75rem", fontSize: "0.92rem", color: "#334155"
                  }
                },
                  result.medianDistance && h("span", null, h("span", { style: { fontWeight: 600 } }, "Distance: "), h("strong", { style: { fontWeight: 800, color: "#0f172a" } }, `${result.medianDistance} (≤ 0.57)`)),
                  result.distances && h("span", null, h("span", { style: { fontWeight: 600 } }, "Frames: "), h("strong", { style: { fontWeight: 800, color: "#0f172a" } }, result.distances.join(", "))),
                  result.livenessLabel && h("span", null, h("span", { style: { fontWeight: 600 } }, "Liveness: "), h("strong", { style: { fontWeight: 800, color: result.livenessOk ? "#047857" : "#be123c" } }, result.livenessLabel)),
                  h("span", null, h("span", { style: { fontWeight: 600 } }, "Document: "), h("strong", { style: { fontWeight: 800, color: "#0f172a" } }, identityDocument?.fileName || documentTypeId || "Uploaded ID"))),
                window.GaraaOfficialReport && h("div", { style: { marginTop: "0.9rem" } },
                  h("button", {
                    type: "button",
                    style: {
                      background: "#0f172a", color: "#ffffff", borderRadius: "0.75rem",
                      padding: "0.55rem 0.95rem", fontSize: "0.8rem", fontWeight: 700,
                      border: "none", cursor: "pointer"
                    },
                    onClick: () => window.GaraaOfficialReport.downloadVerificationPdf({
                      faceOnly: true,
                      status: isMatch ? "VERIFIED" : isMismatch ? "FAILED" : "NEEDS_REVIEW",
                      detected: "Biometric Face & Liveness Verification",
                      sourceName: identityDocument?.fileName || documentTypeId || "Uploaded ID",
                      confidence: typeof result.similarity === "number" ? result.similarity : null,
                      summary: result.detail,
                      why: [result.detail],
                      faceComparison: window.__crivexLastFaceCheck || result,
                    }),
                  }, "Download Official Report (PDF)")));
            })()
              : !checking && h("p", { className: "mt-2 text-sm text-slate-600" },
                hint || "Keep one face in frame and tap Compare faces (you will complete a random live check)."))),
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
              style: { ...previewStyle, transform: "scaleX(-1)", display: camera === "off" ? "none" : "block" }, className: "rounded-xl" }),
            camera === "off" && h("p", { className: "text-sm text-slate-600" }, "Camera is off."))),
        h("p", { className: "mt-3 text-sm text-slate-600" }, "Face comparison and randomized liveness checks run locally on this device."));
    };
  };
})();
