# Verification algorithms

| Component | Source | Purpose |
| --- | --- | --- |
| Document verification | [Browser scan flow](../../../frontend/public/crivex.min.js) | OCR, document classification and annotated findings |
| Backend checks | [Verification engine](../../../backend/src/modules/verification/engine.ts) | Document validation and decision rules |
| Watchlist matching | [Watchlist service](../../../backend/src/modules/verification/watchlist.service.ts) | Evaluates configured watchlist sources |
| Face comparison | [Identity Check](../../../frontend/public/garaa-identity-check.js) | Compares the document portrait and webcam frames on-device |
| Certificate review | [Certificate review](../../../frontend/public/vendor/certificate-review.js) | Certificate review and credential evidence |
