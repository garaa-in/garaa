# Garaa Identity Check

This is the existing React Identity Check screen in the Vite frontend. The Express/TypeScript backend starts a private Python child process on demand. The scanner does not change the Prisma schema, authentication, document OCR or dashboard routes.

The historical image heuristic used brightness, edges, histograms and movement and could report 93% on an exception. The immediately preceding browser implementation used face-api.js. Neither is used as a fallback here. A camera preview alone does not indicate a completed comparison.

## Run from the repository root

Use a fresh checkout on Linux x86-64 with Node 22, npm and Python 3.11 with venv support. Use a new development SQLite database. The local Windows 3.11 installation could install the wheels but Application Control prevented dlib from loading. Do not disable that protection.

~~~bash
git switch codex/dlib-identity-check
python3.11 -m venv backend/.venv
backend/.venv/bin/python -m pip install --no-deps -r backend/requirements-face.txt
backend/.venv/bin/python -c 'import dlib, face_recognition'
export DATABASE_URL=file:./identity-dev.db
npm --prefix backend ci
npm --prefix frontend ci
touch backend/prisma/identity-dev.db
npm --prefix backend run db:push
NODE_ENV=development PORT=4000 npm run dev:backend
~~~

In another terminal in the same checkout run the following.

~~~bash
npm run dev:frontend
~~~

Open http://localhost:5173 and select **Start verification → Identity Check**. Use an authorized JPEG or PNG portrait or a document already available in the verification flow. Start the camera, allow access and follow the prompts. Compare now can return an identity decision before the challenge is finished. Check both indicators independently. Recapture starts a new attempt. Use HTTPS outside localhost.

## Processing and API

All paths start with /api/v1/biometrics. Send raw JPEG or PNG bytes, up to 16 megapixels. Keep the returned token in memory and send it as X-Face-Session after the portrait request.

| Method and path | Input | Output |
| --- | --- | --- |
| POST /portrait | Up to 4 MiB | Cropped portrait, quality, landmarks, box and session token |
| POST /track | Up to 512 KiB | Camera landmarks, quality and next challenge |
| POST /compare | Up to 512 KiB | MATCH or NO MATCH plus separate liveness, or RETRY |
| DELETE /session | No body | Releases the session |

The worker uses ageitgey/face_recognition load_image_file, face_locations (HOG), a second detection on the padded portrait crop, face_landmarks for overlays, and face_encodings for aligned 128-dimensional representations. It checks lighting, sharpness and face size, with framing and pose constraints for live samples. SVG overlays scale with the returned coordinates. Scan effects follow processing activity. Only one camera request is active at a time.

face_distance and compare_faces must agree. Smaller Euclidean distances indicate closer faces. FACE_TOLERANCE defaults to 0.50, inclusive. No percentage is inferred. Unusable inputs and unavailable models yield RETRY. Randomized head turns with returns to center, then closing and reopening the eyes, use nose displacement and eye aspect ratios. Embeddings are checked across challenge steps. This cannot establish camera provenance or exclude replays, injected frames, masks or deepfakes. Never treat a match alone as proof of liveness, document authenticity or government identity.

Frames go to the server. This API does not persist images or embeddings or expose vectors. Session state is process-local, capped at 32, expires after 180 seconds and is pruned at the next request. The idle worker also exits. Use a single worker or sticky routing. Set GARAA_FACE_PYTHON to an absolute interpreter path if using a different environment. Restrict access before public use, disable request-body and token logging, review consent and retention, and load-test the CPU and queue. Origin checks and rate limits do not authenticate a caller.

## Reproduce checks

~~~bash
git clone --depth 1 https://github.com/ageitgey/face_recognition.git /tmp/garaa-face-fixtures
backend/.venv/bin/python backend/test_face.py /tmp/garaa-face-fixtures/tests/test_images
npm --prefix frontend run build
backend/node_modules/.bin/tsc -p backend
~~~

The face.yml workflow includes the Chrome test and fixture preparation. [Passing Linux run](https://github.com/garaa-in/garaa/actions/runs/47781428732) used three photos of one subject and one of another. The highest same-person distance was 0.442 and the lowest different-person distance was 0.828. Three pairs per group are insufficient to estimate population false acceptance or rejection. Collect consented independent development and holdout sets across devices, lighting, demographics and pose. Choose a threshold on development data against an agreed false acceptance target. Report both error rates and unusable captures on holdout data before release.

Tests covered same and different subjects, brightness, pose, blur on both inputs, missing and multiple faces, corrupt input, encoding and detector failures. Chrome exercised denied permission, recapture, a synthetic camera stream from a real fixture, actual server matching, incomplete liveness, camera cleanup and mobile width. The seeded backend suite passed 63/63 on a fresh SQLite database. Use a disposable checkout for those tests because they write sample scan history. Physical camera testing with consenting users and a full successful motion sequence remain outstanding.

## Dependencies and release gates

The pinned requirements use dlib-bin to supply the native dlib module. Use --no-deps to avoid a second source build of dlib. Review wheel provenance and notices for the target host. [face_recognition](https://github.com/ageitgey/face_recognition/blob/master/LICENSE) is MIT, [model packaging](https://github.com/ageitgey/face_recognition_models) declares CC0, and dlib uses the Boost Software License. NumPy, Click and Windows Colorama use BSD-family terms, Pillow uses MIT-CMU and setuptools uses MIT. Playwright Core is test-only under Apache 2.0.

The [68-point model author](https://github.com/davisking/dlib-models#shape_predictor_68_face_landmarksdatbz2) flags the training dataset's noncommercial restriction. Obtain commercial permission or use a separately cleared landmark model before commercial deployment. Confirm all model and binary redistribution rights. Provide Python and the pinned wheels alongside Node on the host before enabling this page. The current Node-only setup is insufficient.
