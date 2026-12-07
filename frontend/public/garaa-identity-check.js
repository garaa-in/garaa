(() => {
  "use strict";
  const prompts = {
    center: "Look straight into the camera",
    left: "Turn your head slightly left",
    right: "Turn your head slightly right",
    blink: "Close your eyes briefly",
    open: "Open your eyes",
    ready: "Motion complete · Look straight ahead"
  };

  async function request(path, key, body, signal) {
    const response = await fetch("/api/v1/biometrics/" + path, {
      method: path === "session" ? "DELETE" : "POST",
      headers: key ? { "X-Face-Session": key } : {},
      body, signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(path === "portrait" ? 90000 : 30000)]) : AbortSignal.timeout(10000), cache: "no-store", redirect: "error"
    });
    const data = await response.json().catch(() => ({problem:"Scanner is temporarily unavailable. Try again shortly."}));
    if (!response.ok) throw Error(data.problem || "Scanner unavailable.");
    return data;
  }

  function capture(video) {
    if (!video?.srcObject?.active || video.readyState < 2 || video.paused) throw Error("Camera interrupted.");
    const canvas = document.createElement("canvas");
    const scale = Math.min(1, 540 / Math.max(video.videoWidth, video.videoHeight));
    canvas.width = Math.round(video.videoWidth * scale);
    canvas.height = Math.round(video.videoHeight * scale);
    canvas.getContext("2d").drawImage(video, 0, 0, canvas.width, canvas.height);
    return new Promise((resolve, reject) => canvas.toBlob(blob => {
      if (blob) resolve(blob);
      else reject(Error("Frame unavailable."));
    }, "image/jpeg", .9));
  }

  window.createGaraaIdentityCheck = ({ h, useState, useRef, useEffect }) => {
    function Overlay({ view }) {
      if (!view?.box) return null;
      const [top, right, bottom, left] = view.box;
      return h("svg", { viewBox: [0,0,view.width,view.height].join(" "), "aria-hidden": true },
        h("rect", { x:left, y:top, width:right-left, height:bottom-top, rx:8, fill:"none",
          stroke:view.problem ? "#ffc465" : "#5fe7fc", vectorEffect:"non-scaling-stroke" }),
        Object.entries(view.landmarks).map(([name, points]) => h("g", {key:name},
          h("polyline", {points:points.join(" "), stroke:"#72ebff", strokeOpacity:.65, fill:"none",vectorEffect:"non-scaling-stroke"}),
          points.map(([cx,cy],i)=>h("circle",{key:i,cx,cy,r:view.width*.0036,fill:"#b8faff"})))));
    }

    return function IdentityCheck({ documentImage, isTampered }) {
      const [file, setFile] = useState(null);
      const [id, setId] = useState(null);
      const [frame, setFrame] = useState(null);
      const [phase, setPhase] = useState("idle");
      const [outcome, setOutcome] = useState(null);
      const video = useRef(null);
      const task = useRef(null);
      const active = phase === "tracking";
      const busy = ["extracting","starting","comparing"].includes(phase);
      const inherited = !file && documentImage && !isTampered;

      function cancel() {
        const run = task.current;
        task.current = null;
        if (!run) return;
        run.abort.abort();
        run.stream?.getTracks().forEach(track => track.stop());
        if (video.current) video.current.srcObject = null;
        if (run.key) request("session",run.key).catch(()=>{});
      }

      function reset() {
        cancel();
        setOutcome(null);
        setFrame(null);
        setPhase("idle");
      }

      useEffect(() => {
        function hide() { if (document.hidden && task.current) reset(); }
        document.addEventListener("visibilitychange",hide);
        return () => { document.removeEventListener("visibilitychange",hide); cancel(); };
      }, []);

      function fail(run,error) {
        if (task.current !== run) return;
        cancel();
        setPhase("idle");
        const cameraError = error.name === "TimeoutError" ? "The scanner took too long to respond. Try again shortly." : error.name === "NotAllowedError" ? "Allow camera access in your browser and retry."
          : error.name === "NotFoundError" ? "Connect a camera and retry." : "";
        setOutcome({status:"RETRY",problem:cameraError || (error.name === "Error" ? error.message : "Check your camera and scanner connection.")});
      }

      async function start() {
        reset();
        setId(null);
        const run = {abort:new AbortController()};
        task.current = run;
        const signal = run.abort.signal;
        try {
          if (!file && !/^(blob:|data:image\/)/.test(documentImage)) throw Error("Select an ID portrait.");
          const blob = file || await (await fetch(documentImage,{signal})).blob();
          if (blob.size > 4194304 || !["image/jpeg","image/png"].includes(blob.type)) {
            throw Error("Use a JPEG or PNG up to 4 MB.");
          }
          setPhase("starting");
          if (!navigator.mediaDevices?.getUserMedia) throw Error("Use HTTPS or localhost and enable a camera.");
          const media = await navigator.mediaDevices.getUserMedia({video:{facingMode:"user",width:{ideal:720}},audio:false});
          if (signal.aborted) { media.getTracks().forEach(track=>track.stop()); return; }
          run.stream = media;
          media.getVideoTracks()[0].onended = () => fail(run,Error("Camera disconnected."));
          video.current.srcObject = media;
          await video.current.play();
          if (signal.aborted) return;
          setPhase("extracting");
          const reference = await request("portrait",null,blob,signal);
          if (signal.aborted) return;
          if (!reference.token || !reference.crop) throw Error(reference.problem || "Retake the portrait.");
          run.key = reference.token;
          setId(reference);

          setPhase("tracking");
          while (!signal.aborted) {
            const image = await capture(video.current);
            if (signal.aborted) return;
            const final = run.compare;
            if (final) setPhase("comparing");
            const data = await request(final ? "compare" : "track", run.key, image, signal);
            if (signal.aborted) return;
            setFrame(data);
            if (final) {
              if (!["MATCH","NO MATCH"].includes(data.status)) throw Error(data.problem || "Recapture the frame.");
              run.key = null;
              cancel();
              setPhase("done");
              setOutcome(data);
              return;
            }
            if (!data.step && !data.box && !/^Show only|^No face|^Face too small/.test(data.problem || "")) {
              throw Error(data.problem || "Restart the scanner.");
            }
            if (data.step === "ready") run.compare = true;
            // Limit camera sampling to eight frames per second with a single request in flight.
            await new Promise(resolve=>setTimeout(resolve,125));
          }
        } catch (error) { fail(run,error); }
      }

      const running = active || busy;
      const guidance = {extracting:"Scanning the ID portrait. First scans can take up to 90 seconds.",starting:"Waiting for camera access…",
        comparing:"Comparing facial encodings…",tracking:frame?.problem || prompts[frame?.step] || "Finding your face…",
        done:"Comparison complete · Camera off",idle:outcome?.problem || (file || inherited ? "Ready to scan" : "Select a portrait or an ID photo")};
      const quality = frame?.problem ? "Retry" : frame?.sharp ? "Clear" : "Pending";
      const status = outcome?.status || "Pending";
      const liveness = outcome?.liveness || (frame?.step === "ready" ? "Checking" : active ? "In progress" : "Pending");
      function panel(live) {
        const view = live ? frame : id;
        const visible = live ? active || phase === "comparing" || phase === "extracting" : !!id;
        const caption = live ? visible ? "Connected" : "Camera off" : id ? "Extracted" : "Reference";
        return h("div",{className:"bio-panel"},
          h("header",null,h("strong",null,live?"Live camera":"ID portrait"),h("small",null,caption)),
          h("div",{className:"bio-feed"+(live?" mirror":"")},
            live ? h("video",{ref:video,muted:true,autoPlay:true,playsInline:true,hidden:!visible}) :
              id && h("img",{src:"data:image/jpeg;base64,"+id.crop,alt:"Extracted ID portrait"}),
            visible && h(Overlay,{view}),
            (!visible || live && !view?.box) && h("div",{className:"bio-guide"}),
            (live ? phase==="comparing" : phase==="extracting") && h("i",{className:"bio-sweep"})),
          h("footer",null,live ? (frame?.light ? "Lighting · "+frame.light+"   /   "+quality : "Center one face in the guide")
            : id ? "One face · Clear" : file?.name || (inherited?"From Verify Document":"JPEG or PNG · 4 MB max")));
      }
      return h("section",{className:"bio-console"},
        h("header",null,h("h2",null,"Live face comparison"),
          h("label",{className:"bio-file"},file || inherited ? "Replace portrait" : "Upload ID portrait",
            h("input",{type:"file",accept:"image/png,image/jpeg",disabled:running,onChange:event=>{
              const next=event.target.files?.[0];event.target.value="";
              if(next){reset();setFile(next);setId(null);}
            }}))),
        h("p",{className:"bio-note"},"Starting sends the portrait and camera frames to Garaa for temporary processing. Follow the prompts for a basic motion check."),
        h("div",{className:"bio-actions"},
          h("strong",{role:"status"},guidance[phase]),
          running && h("button",{onClick:reset},"Stop camera"),
          active && h("button",{className:"bio-primary",disabled:!frame?.step || !!frame.problem,onClick:()=>{if(task.current)task.current.compare=true;}},"Compare now"),
          !running && h("button",{className:"bio-primary",disabled:!file&&!inherited,onClick:start},outcome?"Recapture":"Start camera")),
        h("div",{className:"bio-pair"},panel(false),h("div",{className:"bio-link"+(phase==="comparing"?" moving":""),"aria-hidden":true},"⇄"),panel(true)),
        h("div",{className:"bio-results","aria-live":"polite"},
          [["Face comparison",status],["Motion liveness",liveness],["Image quality",quality]].map(([key,value])=>
            h("div",{key},h("small",null,key),h("strong",{"data-value":value},value)))),
        h("p",{className:"bio-note"},"Compare now can finish with incomplete liveness. A basic motion check cannot rule out video replays or deepfakes."));
    };
  };
})();
