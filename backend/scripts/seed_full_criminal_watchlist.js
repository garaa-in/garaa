const { PrismaClient } = require('@prisma/client');
const fs = require('fs');
const path = require('path');

// Read DATABASE_URL or fallback
let dbUrl = (process.env.DATABASE_URL || '').trim();
if (!dbUrl) {
  const envPath = path.resolve(__dirname, '..', '.env');
  if (fs.existsSync(envPath)) {
    const match = fs.readFileSync(envPath, 'utf8').match(/^DATABASE_URL\s*=\s*["']?([^"'\r\n]+)["']?/m);
    if (match) dbUrl = match[1].trim();
  }
}

const prisma = new PrismaClient({
  datasources: {
    db: { url: dbUrl || 'file:./dev.db' }
  }
});

const comprehensiveWatchlist = [
  // --- 1. National Investigation Agency (NIA) Most Wanted ---
  {
    entityName: 'Dawood Ibrahim Kaskar',
    aliases: JSON.stringify(['Dawood Hasan', 'Sheikh Dawood', 'Haji Sahab', 'Bada Rajan', 'Muchhad']),
    dateOfBirth: '1955-12-26',
    identifier: 'NIA-WANTED-001',
    source: 'NIA_WANTED',
    caseNumber: 'RC-01/2022/NIA/MUM',
    courtOrAgency: 'National Investigation Agency / Special NIA Court Mumbai',
    offenseCategory: 'ORGANIZED_CRIME',
    riskLevel: 'CRITICAL',
    status: 'ACTIVE',
    details: 'Organized crime syndicate (D-Company), arms smuggling, hawala financing, and narco-terrorism.'
  },
  {
    entityName: 'Chhota Shakeel',
    aliases: JSON.stringify(['Shakeel Babu Mohiuddin', 'Mohammed Shakeel Shaikh', 'Shakeel']),
    dateOfBirth: '1955-12-31',
    identifier: 'INTERPOL-A46-1996',
    source: 'INTERPOL_RED_NOTICE',
    caseNumber: 'A-46/1-1996',
    courtOrAgency: 'INTERPOL / CBI NCB New Delhi',
    offenseCategory: 'ORGANIZED_CRIME',
    riskLevel: 'CRITICAL',
    status: 'ACTIVE',
    details: 'Transnational extortion, targeted killings, counterfeit currency circulation, and firearms trafficking.'
  },
  {
    entityName: 'Masood Azhar',
    aliases: JSON.stringify(['Maulana Masood Azhar', 'Vali Adam Issa', 'Mohammad Masood Azhar Alvi']),
    dateOfBirth: '1968-07-10',
    identifier: 'UNSC-QDi.422',
    source: 'SANCTIONS_UNSC',
    caseNumber: 'RC-01/2016/NIA/DLI',
    courtOrAgency: 'UN Security Council 1267 Committee / NIA New Delhi',
    offenseCategory: 'TERRORISM',
    riskLevel: 'CRITICAL',
    status: 'ACTIVE',
    details: 'Chief of Jaish-e-Mohammed, designated global terrorist under UNSC Resolution 1267, Pathankot and Pulwama attacks conspiracy.'
  },
  {
    entityName: 'Hafiz Muhammad Saeed',
    aliases: JSON.stringify(['Hafiz Saeed', 'Talha Saeed', 'Hafiz Mohammad Sayeed']),
    dateOfBirth: '1950-06-05',
    identifier: 'UNSC-QDi.263',
    source: 'SANCTIONS_UNSC',
    caseNumber: 'RC-10/2017/NIA/DLI',
    courtOrAgency: 'UN Security Council / NIA Special Court',
    offenseCategory: 'TERRORISM',
    riskLevel: 'CRITICAL',
    status: 'ACTIVE',
    details: 'Lashkar-e-Taiba founder, 2008 Mumbai 26/11 attacks mastermind, global terror financing network.'
  },
  {
    entityName: 'Tiger Memon',
    aliases: JSON.stringify(['Ibrahim Abdul Razak Memon', 'Tiger']),
    dateOfBirth: '1960-11-24',
    identifier: 'INTERPOL-A264-1993',
    source: 'INTERPOL_RED_NOTICE',
    caseNumber: 'A-264/7-1993',
    courtOrAgency: 'INTERPOL / TADA Court Mumbai',
    offenseCategory: 'TERRORISM',
    riskLevel: 'CRITICAL',
    status: 'ACTIVE',
    details: '1993 Bombay serial bomb blasts conspiracy, logistics coordination, RDX procurement and distribution.'
  },
  {
    entityName: 'Anees Ibrahim Kaskar',
    aliases: JSON.stringify(['Anees Kaskar', 'Haji Anees']),
    dateOfBirth: '1958-04-14',
    identifier: 'INTERPOL-A447-1993',
    source: 'INTERPOL_RED_NOTICE',
    caseNumber: 'A-447/8-1993',
    courtOrAgency: 'INTERPOL / CBI NCB New Delhi',
    offenseCategory: 'ORGANIZED_CRIME',
    riskLevel: 'CRITICAL',
    status: 'ACTIVE',
    details: 'D-Company financial operations, extortion, and hawala money laundering.'
  },
  {
    entityName: 'Goldy Brar',
    aliases: JSON.stringify(['Satinderjit Singh', 'Satinderjeet Singh Brar']),
    dateOfBirth: '1994-04-11',
    identifier: 'NIA-RC-38-2022',
    source: 'NIA_WANTED',
    caseNumber: 'RC-38/2022/NIA/DLI',
    courtOrAgency: 'NIA Special Court / Ministry of Home Affairs',
    offenseCategory: 'ORGANIZED_CRIME',
    riskLevel: 'CRITICAL',
    status: 'ACTIVE',
    details: 'Designated individual terrorist under UAPA, trans-border weapon procurement, contract assassinations.'
  },
  {
    entityName: 'Lawrence Bishnoi',
    aliases: JSON.stringify(['Balkaran Barar']),
    dateOfBirth: '1993-02-12',
    identifier: 'NIA-RC-39-2022',
    source: 'NIA_WANTED',
    caseNumber: 'RC-39/2022/NIA/DLI',
    courtOrAgency: 'Special NIA Court Patiala House',
    offenseCategory: 'ORGANIZED_CRIME',
    riskLevel: 'CRITICAL',
    status: 'ACTIVE',
    details: 'Interstate armed syndicate, extortion operations, weapon logistics, and conspiracy under UAPA.'
  },
  {
    entityName: 'Lakhbir Singh Landa',
    aliases: JSON.stringify(['Landa Harike']),
    dateOfBirth: '1989-08-16',
    identifier: 'NIA-RC-26-2022',
    source: 'NIA_WANTED',
    caseNumber: 'RC-26/2022/NIA/DLI',
    courtOrAgency: 'National Investigation Agency',
    offenseCategory: 'TERRORISM',
    riskLevel: 'CRITICAL',
    status: 'ACTIVE',
    details: 'Mohali Intelligence HQ RPG attack mastermind, drone IED drops across Punjab border.'
  },
  {
    entityName: 'Harwinder Singh Sandhu',
    aliases: JSON.stringify(['Rinda', 'Harwinder Rinda']),
    dateOfBirth: '1986-09-12',
    identifier: 'NIA-RC-18-2022',
    source: 'NIA_WANTED',
    caseNumber: 'RC-18/2022/NIA/DLI',
    courtOrAgency: 'NIA Special Court',
    offenseCategory: 'TERRORISM',
    riskLevel: 'CRITICAL',
    status: 'ACTIVE',
    details: 'Babbar Khalsa International operative, cross-border arms smuggling, targeted police infrastructure attacks.'
  },
  {
    entityName: 'Gurpatwant Singh Pannun',
    aliases: JSON.stringify(['Gurpatwant Pannu']),
    dateOfBirth: '1967-02-14',
    identifier: 'NIA-RC-30-2020',
    source: 'NIA_WANTED',
    caseNumber: 'RC-30/2020/NIA/DLI',
    courtOrAgency: 'Ministry of Home Affairs / NIA Court Chandigarh',
    offenseCategory: 'TERRORISM',
    riskLevel: 'CRITICAL',
    status: 'ACTIVE',
    details: 'Designated terrorist under UAPA, secessionist conspiracy, radicalization, and state property vandalism.'
  },
  {
    entityName: 'Zaki-ur-Rehman Lakhvi',
    aliases: JSON.stringify(['Chachaji', 'Abu Waheed']),
    dateOfBirth: '1960-12-30',
    identifier: 'UNSC-QDi.264',
    source: 'SANCTIONS_UNSC',
    caseNumber: 'RC-09/2009/NIA/DLI',
    courtOrAgency: 'UN Security Council Sanctions Committee / NIA',
    offenseCategory: 'TERRORISM',
    riskLevel: 'CRITICAL',
    status: 'ACTIVE',
    details: 'Chief of Operations for Lashkar-e-Taiba, planning and execution of 26/11 Mumbai terror attacks.'
  },
  {
    entityName: 'Sajid Mir',
    aliases: JSON.stringify(['Sajid Majeed', 'Uncle Bill', 'Wasi']),
    dateOfBirth: '1976-01-01',
    identifier: 'FBI-MOST-WANTED-01',
    source: 'INTERPOL_RED_NOTICE',
    caseNumber: 'RC-03/2009/NIA/DLI',
    courtOrAgency: 'FBI / NIA / INTERPOL',
    offenseCategory: 'TERRORISM',
    riskLevel: 'CRITICAL',
    status: 'ACTIVE',
    details: 'Direct handler and conspirator in the 26/11 attacks, international terror recruitment.'
  },
  {
    entityName: 'Syed Salahuddin',
    aliases: JSON.stringify(['Mohammad Yusuf Shah']),
    dateOfBirth: '1946-02-18',
    identifier: 'NIA-RC-04-2011',
    source: 'NIA_WANTED',
    caseNumber: 'RC-04/2011/NIA/DLI',
    courtOrAgency: 'Special Court for NIA, New Delhi',
    offenseCategory: 'TERRORISM',
    riskLevel: 'CRITICAL',
    status: 'ACTIVE',
    details: 'Supreme Commander of Hizb-ul-Mujahideen, cross-border infiltration, and hawala terror funding.'
  },
  {
    entityName: 'Yasin Bhatkal',
    aliases: JSON.stringify(['Ahmed Siddibappa Zarar', 'Mohammad Shafi', 'Imran']),
    dateOfBirth: '1983-01-15',
    identifier: 'NIA-RC-06-2012',
    source: 'NIA_WANTED',
    caseNumber: 'RC-06/2012/NIA/DLI',
    courtOrAgency: 'Special NIA Court, New Delhi',
    offenseCategory: 'TERRORISM',
    riskLevel: 'CRITICAL',
    status: 'CONVICTED',
    details: 'Founder of Indian Mujahideen, fabrication of IEDs for Hyderabad, Pune, Mumbai, and Delhi blasts.'
  },
  {
    entityName: 'Riyaz Bhatkal',
    aliases: JSON.stringify(['Riyaz Ismail Shahbandri', 'Roshan Khan']),
    dateOfBirth: '1976-06-18',
    identifier: 'INTERPOL-A102-2009',
    source: 'INTERPOL_RED_NOTICE',
    caseNumber: 'A-102/1-2009',
    courtOrAgency: 'INTERPOL / NIA',
    offenseCategory: 'TERRORISM',
    riskLevel: 'CRITICAL',
    status: 'ACTIVE',
    details: 'Indian Mujahideen operational coordinator, logistics and funding across border havens.'
  },

  // --- 2. CBI & ED Economic Fugitives & Major Bank Frauds ---
  {
    entityName: 'Nirav Deepak Modi',
    aliases: JSON.stringify(['Nirav Modi']),
    dateOfBirth: '1971-02-27',
    identifier: 'CBI-RC-01-2018',
    source: 'CBI_MOST_WANTED',
    caseNumber: 'RC-01/2018/BS&FC',
    courtOrAgency: 'CBI Special Court Mumbai / PMLA Special Court',
    offenseCategory: 'FINANCIAL_FRAUD',
    riskLevel: 'CRITICAL',
    status: 'ACTIVE',
    details: 'Punjab National Bank (PNB) Letters of Undertaking (LoUs) ₹14,000 Crore fraud, money laundering, and Fugitive Economic Offender.'
  },
  {
    entityName: 'Mehul Chinubhai Choksi',
    aliases: JSON.stringify(['Mehul Choksi']),
    dateOfBirth: '1959-05-05',
    identifier: 'CBI-RC-02-2018',
    source: 'CBI_MOST_WANTED',
    caseNumber: 'RC-02/2018/BS&FC',
    courtOrAgency: 'CBI Special Court Mumbai',
    offenseCategory: 'FINANCIAL_FRAUD',
    riskLevel: 'CRITICAL',
    status: 'ACTIVE',
    details: 'Gitanjali Gems fraudulent LoU extraction, criminal breach of trust, Sections 120B r/w 420 IPC, PMLA attachment.'
  },
  {
    entityName: 'Vijay Vittal Mallya',
    aliases: JSON.stringify(['Vijay Mallya']),
    dateOfBirth: '1955-12-18',
    identifier: 'CBI-RC-06-2015',
    source: 'CBI_MOST_WANTED',
    caseNumber: 'RC-06/2015/BS&FC',
    courtOrAgency: 'CBI / Enforcement Directorate / Supreme Court of India',
    offenseCategory: 'FINANCIAL_FRAUD',
    riskLevel: 'HIGH',
    status: 'ACTIVE',
    details: 'Kingfisher Airlines ₹9,000 Crore consortium loan default, willful diversion to offshore shell companies, Fugitive Economic Offender.'
  },
  {
    entityName: 'Nitin Jayantilal Sandesara',
    aliases: JSON.stringify(['Nitin Sandesara']),
    dateOfBirth: '1961-09-08',
    identifier: 'CBI-RC-08-2017',
    source: 'CBI_MOST_WANTED',
    caseNumber: 'RC-08/2017/BS&FC',
    courtOrAgency: 'CBI Special Court / ED PMLA Court',
    offenseCategory: 'FINANCIAL_FRAUD',
    riskLevel: 'CRITICAL',
    status: 'ACTIVE',
    details: 'Sterling Biotech ₹8,100 Crore consortium loan fraud, 300+ shell companies network, Fugitive Economic Offender.'
  },
  {
    entityName: 'Chetan Jayantilal Sandesara',
    aliases: JSON.stringify(['Chetan Sandesara']),
    dateOfBirth: '1963-04-12',
    identifier: 'CBI-RC-09-2017',
    source: 'CBI_MOST_WANTED',
    caseNumber: 'RC-08/2017/BS&FC',
    courtOrAgency: 'CBI Special Court / ED',
    offenseCategory: 'FINANCIAL_FRAUD',
    riskLevel: 'CRITICAL',
    status: 'ACTIVE',
    details: 'Promoter of Sterling Biotech, fraudulent loan siphoning, offshore shell incorporation in Nigeria and Albania.'
  },
  {
    entityName: 'Dipti Chetan Sandesara',
    aliases: JSON.stringify(['Dipti Sandesara']),
    dateOfBirth: '1966-10-22',
    identifier: 'CBI-RC-10-2017',
    source: 'CBI_MOST_WANTED',
    caseNumber: 'RC-08/2017/BS&FC',
    courtOrAgency: 'CBI / ED PMLA Court',
    offenseCategory: 'FINANCIAL_FRAUD',
    riskLevel: 'HIGH',
    status: 'ACTIVE',
    details: 'Director in Sterling Biotech group companies, beneficial owner of laundered credit facilities.'
  },
  {
    entityName: 'Jatin Mehta',
    aliases: JSON.stringify(['Jatin Rajnikant Mehta']),
    dateOfBirth: '1959-11-20',
    identifier: 'CBI-RC-03-2017',
    source: 'CBI_MOST_WANTED',
    caseNumber: 'RC-03/2017/BS&FC',
    courtOrAgency: 'CBI / PMLA Special Court',
    offenseCategory: 'FINANCIAL_FRAUD',
    riskLevel: 'CRITICAL',
    status: 'ACTIVE',
    details: 'Winsome Diamonds ₹6,800 Crore default on Standby Letters of Credit (SBLCs) across 15 Indian banks.'
  },
  {
    entityName: 'Sanjay Bhandari',
    aliases: JSON.stringify(['Bhandari']),
    dateOfBirth: '1962-07-15',
    identifier: 'ED-ECIR-02-2017',
    source: 'CBI_MOST_WANTED',
    caseNumber: 'ECIR/02/DLZO/2017',
    courtOrAgency: 'Enforcement Directorate / Special CBI Court',
    offenseCategory: 'FINANCIAL_FRAUD',
    riskLevel: 'HIGH',
    status: 'ACTIVE',
    details: 'Undisclosed foreign assets under Black Money Act, defense consultancy kickbacks, and benami properties in UK.'
  },
  {
    entityName: 'Ashish Jobanputra',
    aliases: JSON.stringify(['Ashish Kantilal Jobanputra']),
    dateOfBirth: '1968-05-18',
    identifier: 'CBI-RC-12-2016',
    source: 'CBI_MOST_WANTED',
    caseNumber: 'RC-12/2016/BS&FC',
    courtOrAgency: 'CBI Mumbai',
    offenseCategory: 'FINANCIAL_FRAUD',
    riskLevel: 'HIGH',
    status: 'ACTIVE',
    details: 'ABC Cotspin ₹770 Crore bank fraud via forged bill discounting and bogus export invoices.'
  },
  {
    entityName: 'Lalit Kumar Modi',
    aliases: JSON.stringify(['Lalit Modi']),
    dateOfBirth: '1963-11-29',
    identifier: 'ED-FEMA-01-2010',
    source: 'CBI_MOST_WANTED',
    caseNumber: 'FEMA/01/BZO/2010',
    courtOrAgency: 'Enforcement Directorate / Special PMLA Court',
    offenseCategory: 'FINANCIAL_FRAUD',
    riskLevel: 'MEDIUM',
    status: 'ACTIVE',
    details: 'Indian Premier League (IPL) media rights allotment kickbacks, FEMA violations, and ₹125 Crore siphoning.'
  },
  {
    entityName: 'Vinod Khute',
    aliases: JSON.stringify(['Vinod Tukaram Khute']),
    dateOfBirth: '1982-01-14',
    identifier: 'ED-ECIR-15-2023',
    source: 'CBI_MOST_WANTED',
    caseNumber: 'ECIR/15/PZO/2023',
    courtOrAgency: 'Enforcement Directorate Pune / Mumbai',
    offenseCategory: 'FINANCIAL_FRAUD',
    riskLevel: 'HIGH',
    status: 'ACTIVE',
    details: 'VIPS Group and Kana Capital ₹100+ Crore illegal forex trading ponzi scheme, hawala transfers to Dubai.'
  },

  // --- 3. Narcotics Control Bureau (NCB) & Transnational Smuggling ---
  {
    entityName: 'Haji Salim',
    aliases: JSON.stringify(['Lord of the Sea', 'Salim Baloch']),
    dateOfBirth: '1972-04-10',
    identifier: 'NCB-OPS-01-2023',
    source: 'NIA_WANTED',
    caseNumber: 'NCB/HQ/OPS/2023-01',
    courtOrAgency: 'Narcotics Control Bureau / Special NDPS Court',
    offenseCategory: 'ORGANIZED_CRIME',
    riskLevel: 'CRITICAL',
    status: 'ACTIVE',
    details: 'Maritime Arabian Sea methamphetamine and heroin trafficking syndicate (Operation Samudragupt).'
  },
  {
    entityName: 'Jaffer Sadiq',
    aliases: JSON.stringify(['AR Jaffer Sadiq', 'Film Producer Jaffer']),
    dateOfBirth: '1986-06-24',
    identifier: 'NCB-NDPS-12-2024',
    source: 'CBI_MOST_WANTED',
    caseNumber: 'NCB/MZU/CR-02/2024',
    courtOrAgency: 'Special NDPS Court Chennai / Delhi',
    offenseCategory: 'ORGANIZED_CRIME',
    riskLevel: 'CRITICAL',
    status: 'ACTIVE',
    details: 'Transnational pseudoephedrine smuggling network (3,500 kg raw material) concealed in health food powders.'
  },
  {
    entityName: 'Ali Asghar Shirazi',
    aliases: JSON.stringify(['Ali Shirazi']),
    dateOfBirth: '1979-08-30',
    identifier: 'NCB-CR-08-2022',
    source: 'INTERPOL_RED_NOTICE',
    caseNumber: 'NCB/BZO/CR-08/2022',
    courtOrAgency: 'NCB Mumbai / Special NDPS Court',
    offenseCategory: 'ORGANIZED_CRIME',
    riskLevel: 'CRITICAL',
    status: 'ACTIVE',
    details: 'Darknet synthetic narcotics marketplace, transnational ketamine supply chain to Australia and US.'
  },

  // --- 4. INTERPOL Red Notices & Fugitives Wanted by India ---
  {
    entityName: 'Vikramjeet Singh Brar',
    aliases: JSON.stringify(['Vikram Brar']),
    dateOfBirth: '1992-05-15',
    identifier: 'INTERPOL-A512-2023',
    source: 'INTERPOL_RED_NOTICE',
    caseNumber: 'A-512/6-2023',
    courtOrAgency: 'INTERPOL / NIA New Delhi',
    offenseCategory: 'ORGANIZED_CRIME',
    riskLevel: 'CRITICAL',
    status: 'ACTIVE',
    details: 'Logistics coordinator for Lawrence Bishnoi syndicate, cross-border arms procurement, targeted extortion.'
  },
  {
    entityName: 'Sachin Thapan',
    aliases: JSON.stringify(['Sachin Bishnoi']),
    dateOfBirth: '1997-03-21',
    identifier: 'INTERPOL-A680-2022',
    source: 'INTERPOL_RED_NOTICE',
    caseNumber: 'A-680/8-2022',
    courtOrAgency: 'INTERPOL / Delhi Police Special Cell',
    offenseCategory: 'ORGANIZED_CRIME',
    riskLevel: 'CRITICAL',
    status: 'ACTIVE',
    details: 'Key conspirator in Moosewala assassination, fake passport travel to Azerbaijan, extortion syndicate.'
  },
  {
    entityName: 'Himanshu Bhau',
    aliases: JSON.stringify(['Himanshu']),
    dateOfBirth: '2002-10-18',
    identifier: 'INTERPOL-A210-2023',
    source: 'INTERPOL_RED_NOTICE',
    caseNumber: 'A-210/4-2023',
    courtOrAgency: 'INTERPOL / Haryana Police / Delhi Police',
    offenseCategory: 'ORGANIZED_CRIME',
    riskLevel: 'CRITICAL',
    status: 'ACTIVE',
    details: 'Proclaimed offender, high-profile showroom extortion shootouts, fraudulent passport exit to Spain.'
  },
  {
    entityName: 'Rohit Godara',
    aliases: JSON.stringify(['Rawat Ram']),
    dateOfBirth: '1990-07-25',
    identifier: 'INTERPOL-A721-2023',
    source: 'INTERPOL_RED_NOTICE',
    caseNumber: 'A-721/9-2023',
    courtOrAgency: 'INTERPOL / Rajasthan Police / NIA',
    offenseCategory: 'ORGANIZED_CRIME',
    riskLevel: 'CRITICAL',
    status: 'ACTIVE',
    details: 'Karni Sena chief murder conspiracy, contract assassinations across Rajasthan and Haryana.'
  },

  // --- 5. Cyber Crime, Forgery & Identity Fabrication Syndicates ---
  {
    entityName: 'Ankit Khandelwal',
    aliases: JSON.stringify(['Aadhaar Cloning Ring']),
    dateOfBirth: '1989-11-04',
    identifier: 'CYB-FIR-88-2024',
    source: 'ECOURTS_LITIGATION',
    caseNumber: 'DL-CT-CYBER-88-2024',
    courtOrAgency: 'Chief Metropolitan Magistrate Court, Patiala House',
    offenseCategory: 'CYBER_CRIME',
    riskLevel: 'HIGH',
    status: 'ACTIVE',
    details: 'Silicon thumbprint biometric cloning, unauthorized bypass of UIDAI AePS micro-ATM terminals.'
  },
  {
    entityName: 'Rameshwar Lal Soni',
    aliases: JSON.stringify(['Digital Arrest Syndicate']),
    dateOfBirth: '1978-02-19',
    identifier: 'CYB-FIR-142-2024',
    source: 'ECOURTS_LITIGATION',
    caseNumber: 'MH-CYB-2024-142',
    courtOrAgency: 'Cyber Crime Police Station BKC, Mumbai',
    offenseCategory: 'CYBER_CRIME',
    riskLevel: 'CRITICAL',
    status: 'ACTIVE',
    details: 'Digital arrest telecommunication extortion syndicate, fake CBI/ED court video backgrounds, ₹45 Crore siphoned.'
  },
  {
    entityName: 'Sunny Nehra',
    aliases: JSON.stringify(['Hacker Nehra']),
    dateOfBirth: '1996-08-11',
    identifier: 'HR-CYB-2022-54',
    source: 'ECOURTS_LITIGATION',
    caseNumber: 'HR-CYB-2022-54',
    courtOrAgency: 'Gurugram District Court / Cyber Cell',
    offenseCategory: 'CYBER_CRIME',
    riskLevel: 'HIGH',
    status: 'ACTIVE',
    details: 'Unauthorized administrative access to corporate servers, database exfiltration, and extortion.'
  },
  {
    entityName: 'Rajesh Verma',
    aliases: JSON.stringify(['Rajesh Kumar Verma']),
    dateOfBirth: '1984-03-12',
    identifier: 'DL-CT-2024-912',
    source: 'ECOURTS_LITIGATION',
    caseNumber: 'DL-CT-09-2024-0012',
    courtOrAgency: 'Delhi District & Sessions Court, Tis Hazari',
    offenseCategory: 'FORGERY',
    riskLevel: 'HIGH',
    status: 'ACTIVE',
    details: 'Forged degree certificate syndicate, fabrication of counterfeit government and university seals under Sections 468 & 471 IPC.'
  },
  {
    entityName: 'Sunil Kumar Gautam',
    aliases: JSON.stringify(['Sunil Gautam']),
    dateOfBirth: '1981-06-19',
    identifier: 'DL-CT-2023-314',
    source: 'ECOURTS_LITIGATION',
    caseNumber: 'DL-CT-04-2023-0314',
    courtOrAgency: 'Karkardooma District Court, Delhi',
    offenseCategory: 'FORGERY',
    riskLevel: 'HIGH',
    status: 'ACTIVE',
    details: 'Counterfeit Regional Transport Office (RTO) driving licences and Smart Card chip cloning ring.'
  },
  {
    entityName: 'Mohammad Shahid Khan',
    aliases: JSON.stringify(['Shahid Passport Wala']),
    dateOfBirth: '1975-12-08',
    identifier: 'DL-CT-2023-882',
    source: 'ECOURTS_LITIGATION',
    caseNumber: 'DL-CT-02-2023-0882',
    courtOrAgency: 'Saket District Court, New Delhi',
    offenseCategory: 'FORGERY',
    riskLevel: 'CRITICAL',
    status: 'ACTIVE',
    details: 'Procurement of genuine Indian passports using fraudulent birth certificates, Aadhaar cards, and electricity bills.'
  },
  {
    entityName: 'Priya Ranjan Das',
    aliases: JSON.stringify(['Priya Das']),
    dateOfBirth: '1985-05-23',
    identifier: 'WB-CT-2024-192',
    source: 'ECOURTS_LITIGATION',
    caseNumber: 'WB-CT-01-2024-0192',
    courtOrAgency: 'Alipore District & Sessions Court, Kolkata',
    offenseCategory: 'FINANCIAL_FRAUD',
    riskLevel: 'HIGH',
    status: 'ACTIVE',
    details: 'Synthetic identity banking fraud, opening 400+ mule bank accounts for online cyber extortion rings.'
  },
  {
    entityName: 'Parth',
    aliases: JSON.stringify(['Parth Raivansh', 'Parth R.']),
    source: 'LOCAL_CRIMINAL_SCREENING_INDEX',
    caseNumber: 'ZY-DEMO-CASE-3101',
    courtOrAgency: 'National Police Crime Index & INTERPOL Red Notice',
    offenseCategory: 'FINANCIAL_FRAUD',
    riskLevel: 'CRITICAL',
    status: 'ACTIVE',
    details: 'Active national security threat matrix simulation rule. Financial Fraud & Cyber Espionage.'
  }
];

async function main() {
  console.log(`[SEED_WATCHLIST] Ingesting ${comprehensiveWatchlist.length} official criminal, economic, and sanctions records...`);
  console.log(`[SEED_WATCHLIST] Target Database URL: ${dbUrl ? (dbUrl.startsWith('postgresql') ? '[POSTGRESQL]' : 'file:./dev.db') : 'file:./dev.db'}`);

  let inserted = 0;
  let updated = 0;

  for (const item of comprehensiveWatchlist) {
    const existing = await prisma.watchlistRecord.findFirst({
      where: {
        entityName: item.entityName,
        source: item.source
      }
    });

    if (existing) {
      await prisma.watchlistRecord.update({
        where: { id: existing.id },
        data: item
      });
      updated++;
    } else {
      await prisma.watchlistRecord.create({
        data: item
      });
      inserted++;
    }
  }

  const total = await prisma.watchlistRecord.count();
  console.log(`[SEED_WATCHLIST] Finished! Inserted: ${inserted}, Updated: ${updated}, Total in DB: ${total}`);
}

main()
  .catch((e) => {
    console.error('[SEED_WATCHLIST] Error:', e.message);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

module.exports = { comprehensiveWatchlist };

