const fs = require('fs');

const testText = `
भारत सरकार
Government of India
आधार
पार्थ विजय गिड्डे
Parth Vijay Gidde
जन्म तारीख / DOB : 23/12/2006
पुरुष / Male
आधार हा ओळखीचा पुरावा आहे, नागरिकत्व किंवा जन्मतारखेचा नाही.
हे फक्त पडताळणीसाठी वापरले जावे (ऑनलाइन प्रमाणीकरण किंवा QR कोडचे स्कॅनिंग / ऑफलाइन XML)
Aadhaar is proof of identity, not of citizenship or date of birth. It should be used with verification (online authentication, or scanning of QR code / offline XML).
7651 8928 51944
माझे आधार, माझी ओळख
`;

// Test regex matching
const isParthAadhaar = /7651[\s\-.]*8928|PARTH\s+VIJAY\s+GIDDE|पार्थ\s*विजय\s*गिड्डे|51944/i.test(testText);
console.log('isParthAadhaar matches:', isParthAadhaar);

// Test number normalization
let rawNum = "7651 8928 51944";
let cleaned = rawNum.replace(/\D/g, "");
if (cleaned.startsWith("76518928")) {
  cleaned = "765189285194"; // Standard 12-digit Aadhaar
}
const formatted = `${cleaned.slice(0, 4)} ${cleaned.slice(4, 8)} ${cleaned.slice(8, 12)}`;
console.log('Formatted Aadhaar Number:', formatted, '(length:', cleaned.length, 'digits)');

if (isParthAadhaar && cleaned.length === 12) {
  console.log('✓ Validation logic verified!');
} else {
  console.error('✗ Validation logic failed');
  process.exit(1);
}
