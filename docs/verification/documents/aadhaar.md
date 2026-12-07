# Aadhaar checks

| Check | What Garaa evaluates |
| --- | --- |
| Number length | The printed Aadhaar number is expected to contain 12 digits. OCR errors can affect the count. |
| Field location | OCR word boxes are expressed as fractions of image width and height for overlays. |
| Portrait and reviewer marks | Reviewer annotations are saved on the current device for the exact file. |
| Secure QR | Issuer confirmation requires verifying the secure QR signature with a trusted reader. |

[Browser verification implementation](../../../frontend/public/crivex.min.js)
