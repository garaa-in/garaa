# Garaa Cyber Intelligence & Criminal Database Module

## 1. Legal and Regulatory Status of Criminal Records in India

### Is the Indian Criminal Database Available Online as a Public API?
**No, central police and intelligence databases are NOT publicly available as open APIs.**

In India, criminal investigation and intelligence records are strictly regulated under statutory privacy and security laws:
- **CCTNS (Crime and Criminal Tracking Network and Systems)**: Managed by the National Crime Records Bureau (NCRB) under the Ministry of Home Affairs (MHA), interconnecting ~16,000+ police stations nationwide. Access is exclusively restricted to verified police personnel, central agencies (CBI, NIA, ED, IB), and judicial officers via secured government VPNs.
- **ICJS (Inter-operable Criminal Justice System)**: Integrates police, courts (eCourts), prosecution, prisons (ePrisons), and forensics (eForensics). Access requires Department of Justice / NIC authorized digital tokens.
- **Constitutional and Statutory Barriers to Open Public Querying**:
  1. **Digital Personal Data Protection Act, 2023 (DPDP)**: Prohibits unauthorized public dissemination or bulk commercial scraping of sensitive personal data.
  2. **Right to Privacy (*Justice K.S. Puttaswamy v. Union of India, 2017*)**: The Supreme Court affirmed that criminal records, pending allegations, and police complaints affect the fundamental dignity and privacy of citizens, preventing blanket public lookup.
  3. **Rehabilitation of Offenders & Acquittals**: Individuals acquitted or wrongly accused cannot have permanent open internet exposure.

---

## 2. Publicly Accessible Legal Sources & Attribution

Every record in `database/criminal_records.json` includes `source_website` and `source_url` fields documenting where the entry originated. While central police FIR repositories (CCTNS/ICJS) are restricted, the following **public official portals** are referenced or indexed:

1. **National Investigation Agency (NIA) — Most Wanted & Press Releases** (`https://nia.mha.gov.in/en/most-wanted-photos` & `https://nia.gov.in/press-release.htm`):
   - Proclaimed Offenders, UAPA wanted directories (`NIA-NOTICE-001`..`NIA-NOTICE-449`), and published chargesheet press releases (`NIA-PR-*`).
2. **INTERPOL Red Notices** (`https://www.interpol.int/How-we-work/Notices/Red-Notices/View-Red-Notices`):
   - Public international wanted notices linked with Indian CBI NCB New Delhi.
3. **UN Security Council 1267 Sanctions List** (`https://www.un.org/securitycouncil/sanctions/1267/aq_sanctions_list`):
   - Statutory consolidated sanctions entries (`SANCTIONS_UNSC`).
4. **eCourts Services / NJDG Reference Portal** (`https://services.ecourts.gov.in/ecourtindia_v6/?p=casestatus/index`) & **Enforcement Directorate / CBI PMLA Courts**:
   - Verified public PMLA / Fugitive Economic Offender (FEOA) court dockets (e.g., Vijay Vittal Mallya CNR `MHCC020068672017`, `MHCC020076412018`; Nirav Deepak Modi Special PMLA Court Mumbai).
   - **CAPTCHA Constraint:** Live interactive queries on `services.ecourts.gov.in` are protected by an official image CAPTCHA. Crivex **never** bypasses or auto-scrapes CAPTCHA-gated endpoints; eCourts entries represent verified public court docket references only.
5. **Crivex Local Forensic Screening Demo Profiles** (`CRIM-IN-*`):
   - Synthetic test profiles for local workflow demonstration (`Vikramaditya Singhania`, `Rashid Khan Pathan`, `Pooja Arvind Kulkarni`, etc.).

---

## 3. Garaa Criminal Database Schema (`criminal_records.json`)

To enable enterprise-grade background screening and risk correlation without violating DPDP compliance, Garaa maintains structured record schema matching legal formats:

| Field Name | Type | Description |
|---|---|---|
| `id` | String | Unique Case/Subject identifier (`CRIM-IN-YYYY-XXXX`) |
| `name` | String | Full legal name matching government records |
| `aliases` | Array[String] | Known aliases, street names, and former names |
| `dob` | String | Date of birth (`DD/MM/YYYY`) |
| `gender` | String | Gender (`Male` / `Female` / `Transgender`) |
| `image` | String (URI) | Mugshot / portrait data URI for facial biometrics comparison |
| `is_suspect` | Boolean | True if subject has active warrants / charges; False if convicted |
| `status` | String | E.g. `Proclaimed Offender / Wanted`, `Under Trial`, `Convicted`, `Suspect` |
| `risk_level` | String | `CRITICAL`, `HIGH`, `MEDIUM`, `LOW` |
| `what_he_did` | String | Factual summary of charges, modus operandi, and financial/forgery impact |
| `ongoing_cases` | Array[Object] | Active FIRs, Case numbers, Police Stations, Sections (BNS / IPC), and Next Hearing |
| `last_seen_location`| String | Last verified transit or jurisdictional custody |
| `biometric_hash` | String (SHA-256)| Cryptographic fingerprint/facial commitment |
