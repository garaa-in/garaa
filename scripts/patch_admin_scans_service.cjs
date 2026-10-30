const fs = require('fs');
const path = require('path');

const targetFile = path.resolve(__dirname, '..', 'backend', 'src', 'modules', 'adminScans', 'adminScans.service.ts');
let s = fs.readFileSync(targetFile, 'utf8');

// 1. Add prisma import
if (!s.includes("import { prisma } from '../../prisma';")) {
  s = "import { prisma } from '../../prisma';\n" + s;
}

// 2. Add DB loading in initIfNeeded
const dbLoadCode = `
    // Asynchronously synchronize scans from persistent database (Supabase PostgreSQL / SQLite)
    try {
      if ((prisma as any).adminScan) {
        (prisma as any).adminScan.findMany({
          orderBy: { createdAt: 'desc' },
          take: 100
        }).then((dbScans: any[]) => {
          if (Array.isArray(dbScans) && dbScans.length > 0) {
            const mapped: AdminScanRecord[] = dbScans.map((r: any) => ({
              id: r.id,
              timestamp: r.timestamp,
              isoDate: r.isoDate,
              personName: r.personName,
              documentType: r.documentType,
              documentTypeId: r.documentTypeId || undefined,
              fileName: r.fileName,
              status: r.status,
              isValid: r.isValid,
              confidence: r.confidence,
              photoUrl: r.photoUrl || '',
              reasons: r.reasons ? (typeof r.reasons === 'string' ? JSON.parse(r.reasons) : r.reasons) : [],
              rawTextPreview: r.rawTextPreview || '',
              source: r.source || '',
              scannedBy: r.scannedBy || '',
              deviceInfo: r.deviceInfo || undefined
            }));
            this.syncScans(mapped);
          }
        }).catch((e: any) => {
          console.warn('[ADMIN_SCANS_STORE] Database query notice:', e.message);
        });
      }
    } catch (_) {}
`;

if (!s.includes('Database query notice')) {
  s = s.replace(/this\.persistToDisk\(\);(\r?\n)\s*\} catch \(err\)/, (match, nl) => {
    return 'this.persistToDisk();' + nl + dbLoadCode + '    } catch (err)';
  });
}

// 3. Add DB upsert in addScan
const dbUpsertCode = `
    // Asynchronously persist to database (Supabase PostgreSQL / SQLite)
    try {
      if ((prisma as any).adminScan) {
        (prisma as any).adminScan.upsert({
          where: { id: record.id },
          update: {
            timestamp: record.timestamp,
            isoDate: record.isoDate,
            personName: record.personName,
            documentType: record.documentType,
            documentTypeId: record.documentTypeId || null,
            fileName: record.fileName,
            status: record.status,
            isValid: record.isValid,
            confidence: record.confidence,
            photoUrl: record.photoUrl && record.photoUrl.length < 500000 ? record.photoUrl : null,
            reasons: JSON.stringify(record.reasons || []),
            rawTextPreview: record.rawTextPreview || null,
            source: record.source || null,
            scannedBy: record.scannedBy || null,
            deviceInfo: record.deviceInfo || null
          },
          create: {
            id: record.id,
            timestamp: record.timestamp,
            isoDate: record.isoDate,
            personName: record.personName,
            documentType: record.documentType,
            documentTypeId: record.documentTypeId || null,
            fileName: record.fileName,
            status: record.status,
            isValid: record.isValid,
            confidence: record.confidence,
            photoUrl: record.photoUrl && record.photoUrl.length < 500000 ? record.photoUrl : null,
            reasons: JSON.stringify(record.reasons || []),
            rawTextPreview: record.rawTextPreview || null,
            source: record.source || null,
            scannedBy: record.scannedBy || null,
            deviceInfo: record.deviceInfo || null
          }
        }).catch((err: any) => {
          console.warn('[ADMIN_SCANS_STORE] Database upsert notice:', err.message);
        });
      }

      prisma.auditLog.create({
        data: {
          action: 'DOCUMENT_SCAN_RECORDED',
          resource: 'AdminScan',
          resourceId: record.id,
          outcome: record.isValid ? 'SUCCESS' : 'FLAGGED',
          metadata: JSON.stringify({
            personName: record.personName,
            documentType: record.documentType,
            fileName: record.fileName,
            status: record.status,
            confidence: record.confidence,
            source: record.source,
            scannedBy: record.scannedBy
          })
        }
      }).catch((err: any) => {
        console.warn('[ADMIN_SCANS_STORE] Audit log persistence notice:', err.message);
      });
    } catch (_) {}
`;

if (!s.includes('Database upsert notice')) {
  s = s.replace(/this\.persistToDisk\(\);(\r?\n\s*console\.log\(`\[ADMIN_SCANS_STORE\])/, (match, rest) => {
    return 'this.persistToDisk();' + dbUpsertCode + rest;
  });
}

// 4. In deleteScan
if (!s.includes('try { (prisma as any).adminScan?.delete')) {
  s = s.replace(
    /this\.persistToDisk\(\);(\r?\n\s*)return true;/,
    (match, sp) => `this.persistToDisk();\ntry { (prisma as any).adminScan?.delete({ where: { id } }).catch(() => {}); } catch (_) {}${sp}return true;`
  );
}

// 5. In clearAll
if (!s.includes('try { (prisma as any).adminScan?.deleteMany')) {
  s = s.replace(
    /this\.inMemoryScans = \[\];(\r?\n\s*)this\.persistToDisk\(\);(\r?\n\s*)\}/,
    (match, sp1, sp2) => `this.inMemoryScans = [];${sp1}this.persistToDisk();${sp1}try { (prisma as any).adminScan?.deleteMany({}).catch(() => {}); } catch (_) {}${sp2}}`
  );
}

fs.writeFileSync(targetFile, s, 'utf8');
console.log('Successfully patched adminScans.service.ts with Prisma database support!');
