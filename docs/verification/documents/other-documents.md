# Other document checks

| Document | Measurements and evidence |
| --- | --- |
| Identity documents such as PAN, passports and driving licences | Document type, printed fields, identifier syntax and portrait when present |
| Certificates | Extracted name, issuer and credential identifier where readable, with QR or issuer evidence when available |
| PDFs | Page-level OCR and classification in Smart Scan |

Use a trusted issuer source to establish authenticity. See the [verification engine](../../../backend/src/modules/verification/engine.ts) and [certificate review](../../../frontend/public/vendor/certificate-review.js) for implementation details.
