import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';

const prisma = new PrismaClient();

async function main() {
  console.log('--- Seeding Garaa Synthetic B2B Database ---');

  // Password for synthetic accounts: "Garaa@2026!"
  const salt = await bcrypt.genSalt(10);
  const passwordHash = await bcrypt.hash('Garaa@2026!', salt);

  // 1. Create Default Organizations
  const acmeCorp = await prisma.organization.upsert({
    where: { slug: 'acme-corp' },
    update: {},
    create: {
      name: 'Acme Global Recruiting',
      slug: 'acme-corp',
      domain: 'acmeglobal.example',
      tier: 'ENTERPRISE',
      settings: JSON.stringify({
        autoVerifyThreshold: 85,
        webhookUrl: 'https://webhook.site/demo-acme',
        enforceLiveness: true
      })
    }
  });

  const pacificTech = await prisma.organization.upsert({
    where: { slug: 'pacific-tech' },
    update: {},
    create: {
      name: 'Pacific University Credentials',
      slug: 'pacific-tech',
      domain: 'pacific.edu.example',
      tier: 'ENTERPRISE',
      settings: JSON.stringify({
        autoVerifyThreshold: 90,
        enforceLiveness: false
      })
    }
  });

  // 2. Create Synthetic Users with Distinct Roles
  // Platform Admin
  const platformAdmin = await prisma.user.upsert({
    where: { email: 'admin@garaa.internal' },
    update: {},
    create: {
      email: 'admin@garaa.internal',
      fullName: 'Garaa System Admin',
      passwordHash,
      systemRole: 'PLATFORM_ADMIN'
    }
  });

  // Organization Owner for Acme
  const acmeOwner = await prisma.user.upsert({
    where: { email: 'sarah.owner@acmeglobal.example' },
    update: {},
    create: {
      email: 'sarah.owner@acmeglobal.example',
      fullName: 'Sarah Chen (Org Owner)',
      passwordHash,
      systemRole: 'USER'
    }
  });

  // Organization Admin for Acme
  const acmeAdmin = await prisma.user.upsert({
    where: { email: 'david.admin@acmeglobal.example' },
    update: {},
    create: {
      email: 'david.admin@acmeglobal.example',
      fullName: 'David Patel (Org Admin)',
      passwordHash,
      systemRole: 'USER'
    }
  });

  // Authorized Verification Reviewer for Acme
  const acmeReviewer = await prisma.user.upsert({
    where: { email: 'reviewer@acmeglobal.example' },
    update: {},
    create: {
      email: 'reviewer@acmeglobal.example',
      fullName: 'Elena Rostova (Compliance Reviewer)',
      passwordHash,
      systemRole: 'USER'
    }
  });

  // Regular Member
  const acmeMember = await prisma.user.upsert({
    where: { email: 'member@acmeglobal.example' },
    update: {},
    create: {
      email: 'member@acmeglobal.example',
      fullName: 'James Wilson (HR Recruiter)',
      passwordHash,
      systemRole: 'USER'
    }
  });

  // Separate tenant user for Pacific Tech
  const pacificOwner = await prisma.user.upsert({
    where: { email: 'dean.registrar@pacific.edu.example' },
    update: {},
    create: {
      email: 'dean.registrar@pacific.edu.example',
      fullName: 'Dr. Arthur Vance (Registrar)',
      passwordHash,
      systemRole: 'USER'
    }
  });

  // 3. Link Memberships
  await prisma.organizationMember.upsert({
    where: { organizationId_userId: { organizationId: acmeCorp.id, userId: acmeOwner.id } },
    update: {},
    create: { organizationId: acmeCorp.id, userId: acmeOwner.id, role: 'OWNER', status: 'ACTIVE' }
  });

  await prisma.organizationMember.upsert({
    where: { organizationId_userId: { organizationId: acmeCorp.id, userId: acmeAdmin.id } },
    update: {},
    create: { organizationId: acmeCorp.id, userId: acmeAdmin.id, role: 'ADMIN', status: 'ACTIVE' }
  });

  await prisma.organizationMember.upsert({
    where: { organizationId_userId: { organizationId: acmeCorp.id, userId: acmeReviewer.id } },
    update: {},
    create: { organizationId: acmeCorp.id, userId: acmeReviewer.id, role: 'REVIEWER', status: 'ACTIVE' }
  });

  await prisma.organizationMember.upsert({
    where: { organizationId_userId: { organizationId: acmeCorp.id, userId: acmeMember.id } },
    update: {},
    create: { organizationId: acmeCorp.id, userId: acmeMember.id, role: 'MEMBER', status: 'ACTIVE' }
  });

  await prisma.organizationMember.upsert({
    where: { organizationId_userId: { organizationId: pacificTech.id, userId: pacificOwner.id } },
    update: {},
    create: { organizationId: pacificTech.id, userId: pacificOwner.id, role: 'OWNER', status: 'ACTIVE' }
  });

  // 4. Create Initial B2B API Key for Acme
  const sampleRawKey = process.env.SEED_SAMPLE_API_KEY || 'gk_test_' + crypto.randomBytes(16).toString('hex');
  const sampleKeyHash = crypto.createHash('sha256').update(sampleRawKey).digest('hex');

  await prisma.apiKey.upsert({
    where: { keyHash: sampleKeyHash },
    update: {},
    create: {
      organizationId: acmeCorp.id,
      name: 'Acme Production HR Backend Key',
      keyPrefix: sampleRawKey.slice(0, 16),
      keyHash: sampleKeyHash,
      scopes: 'read:verifications,write:verifications,read:reports',
      lastUsedAt: new Date()
    }
  });

  // 5. Seed Synthetic Verification Records with Structured Checks
  const vr1 = await prisma.verificationRequest.upsert({
    where: { requestNumber: 'VR-2026-1042' },
    update: {},
    create: {
      requestNumber: 'VR-2026-1042',
      organizationId: acmeCorp.id,
      subjectName: 'Aarav Mehta',
      subjectDob: '1997-02-14',
      declaredIdentifier: 'MH-01-2026-9037',
      documentCategory: 'dl',
      status: 'VERIFIED',
      riskLevel: 'LOW',
      confidenceScore: 96,
      headline: 'VERIFIED — Standard Driving Licence',
      recommendation: 'Document meets all structural, typographical, and format criteria.',
      credentialId: 'ZYC-2026-4B8F-9A10-E2D4-0192',
      completedAt: new Date()
    }
  });

  await prisma.verificationCheck.createMany({
    data: [
      {
        verificationRequestId: vr1.id,
        checkCode: 'FILE_INTEGRITY',
        checkName: 'Digital Container & File Integrity',
        status: 'VERIFIED',
        evidence: 'Container JPEG stream is valid and within parameters (412 KB).',
        severity: 'LOW'
      },
      {
        verificationRequestId: vr1.id,
        checkCode: 'STRUCTURE_VALIDATION',
        checkName: 'Official Layout & Nomenclature Check',
        status: 'VERIFIED',
        evidence: 'State transport department structural headers matched.',
        severity: 'LOW'
      },
      {
        verificationRequestId: vr1.id,
        checkCode: 'FIELD_CORRELATION',
        checkName: 'Subject Identity Data Correlation',
        status: 'VERIFIED',
        evidence: 'Declared name "Aarav Mehta" matches document OCR exactly.',
        severity: 'LOW'
      },
      {
        verificationRequestId: vr1.id,
        checkCode: 'ISSUER_RECORD_CHECK',
        checkName: 'Direct Government Registry Lookup',
        status: 'NOT_CHECKED',
        evidence: 'Live issuer lookup requires active DigiLocker gateway credentials.',
        severity: 'LOW'
      }
    ]
  });

  // Synthetic High-Risk / Needs Review Request
  const vr2 = await prisma.verificationRequest.upsert({
    where: { requestNumber: 'VR-2026-1043' },
    update: {},
    create: {
      requestNumber: 'VR-2026-1043',
      organizationId: acmeCorp.id,
      subjectName: 'Rohan Sharma',
      subjectDob: '1992-05-20',
      declaredIdentifier: 'ABCDE1234F',
      documentCategory: 'pan',
      status: 'NEEDS_REVIEW',
      riskLevel: 'HIGH',
      confidenceScore: 42,
      headline: 'SUSPECTED NOMENCLATURE ANOMALY',
      recommendation: 'Typography on header differs from standard Income Tax Department template.',
      completedAt: new Date()
    }
  });

  await prisma.verificationCheck.createMany({
    data: [
      {
        verificationRequestId: vr2.id,
        checkCode: 'STRUCTURE_VALIDATION',
        checkName: 'Official Layout & Nomenclature Check',
        status: 'FAILED',
        evidence: 'Header variation detected: expected "INCOME TAX DEPARTMENT", found variant layout.',
        severity: 'HIGH'
      },
      {
        verificationRequestId: vr2.id,
        checkCode: 'IDENTIFIER_FORMAT',
        checkName: 'Official Identifier Syntax Validation',
        status: 'VERIFIED',
        evidence: 'Syntax matches standard 10-character PAN layout.',
        severity: 'LOW'
      }
    ]
  });

  // 6. Audit Log
  await prisma.auditLog.create({
    data: {
      organizationId: acmeCorp.id,
      userId: acmeOwner.id,
      action: 'ORGANIZATION_INITIALIZED',
      resource: 'Organization',
      resourceId: acmeCorp.id,
      ipAddress: '127.0.0.1',
      outcome: 'SUCCESS',
      metadata: JSON.stringify({ seed: true })
    }
  });

  // 7. Seed Official Criminal & Sanctions Watchlist Records
  console.log('--- Seeding Official Criminal & Sanctions Watchlist Index ---');
  const watchlistSeed = [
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
    },
    {
      entityName: 'Dawood Ibrahim Kaskar',
      aliases: JSON.stringify(['Dawood Hasan', 'Sheikh Dawood', 'Haji Sahab', 'Bada Rajan']),
      dateOfBirth: '1955-12-26',
      identifier: 'IND-CBI-NCB-001',
      source: 'NIA_WANTED',
      caseNumber: 'RC-01/2022/NIA/MUM',
      courtOrAgency: 'National Investigation Agency / Special NIA Court',
      offenseCategory: 'ORGANIZED_CRIME',
      riskLevel: 'CRITICAL',
      status: 'ACTIVE',
      details: 'Organized crime syndicate (D-Company), narcotics trafficking, arms smuggling, and hawala financing.'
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
      details: 'Extortion, illicit firearms, conspiracy to commit murder, transnational syndicated crime.'
    },
    {
      entityName: 'Masood Azhar',
      aliases: JSON.stringify(['Maulana Masood Azhar', 'Vali Adam Issa', 'Mohammad Masood Azhar Alvi']),
      dateOfBirth: '1968-07-10',
      identifier: 'UNSC-QDi.422',
      source: 'SANCTIONS_UNSC',
      caseNumber: 'RC-01/2016/NIA/DLI',
      courtOrAgency: 'UN Security Council 1267 Committee / NIA',
      offenseCategory: 'TERRORISM',
      riskLevel: 'CRITICAL',
      status: 'ACTIVE',
      details: 'Chief of Jaish-e-Mohammed, designated global terrorist under UNSC Resolution 1267, Pathankot Airbase attack conspiracy.'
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
      details: 'Lashkar-e-Taiba founder, 2008 Mumbai 26/11 attacks mastermind, terror financing.'
    },
    {
      entityName: 'Nirav Deepak Modi',
      aliases: JSON.stringify(['Nirav Modi']),
      dateOfBirth: '1971-02-27',
      identifier: 'CBI-RC-01-2018',
      source: 'CBI_MOST_WANTED',
      caseNumber: 'RC-01/2018/BS&FC',
      courtOrAgency: 'CBI Special Court Mumbai / PMLA Court',
      offenseCategory: 'FINANCIAL_FRAUD',
      riskLevel: 'CRITICAL',
      status: 'ACTIVE',
      details: 'Punjab National Bank (PNB) Letters of Undertaking (LoUs) multi-billion fraud, money laundering, and fugitive economic offender.'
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
      details: 'Gitanjali Gems fraudulent LoU extraction, criminal breach of trust, Section 120B r/w 420 IPC.'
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
      details: 'Kingfisher Airlines default, willful bank loan diversion and money laundering, Fugitive Economic Offender.'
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
      details: '1993 Bombay serial bomb blasts conspiracy, logistics coordination, RDX procurement.'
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
    }
  ];

  for (const item of watchlistSeed) {
    const existing = await prisma.watchlistRecord.findFirst({
      where: {
        entityName: item.entityName,
        source: item.source
      }
    });

    if (!existing) {
      await prisma.watchlistRecord.create({
        data: item
      });
    }
  }

  console.log('--- Database seeding completed successfully ---');
  console.log('Credentials:');
  console.log('  Admin: admin@garaa.internal / Garaa@2026!');
  console.log('  Acme Owner: sarah.owner@acmeglobal.example / Garaa@2026!');
  console.log('  Reviewer: reviewer@acmeglobal.example / Garaa@2026!');
  console.log('  API Key (Acme):', sampleRawKey);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
