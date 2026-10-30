import { prisma } from '../../prisma';
import { levenshteinDistance } from './engine';

export interface WatchlistMatchResult {
  matched: boolean;
  record?: {
    id: string;
    entityName: string;
    aliases: string[];
    source: string;
    caseNumber?: string | null;
    courtOrAgency?: string | null;
    offenseCategory: string;
    riskLevel: string;
    details?: string | null;
  };
  matchType?: 'EXACT_NAME' | 'ALIAS_MATCH' | 'IDENTIFIER_MATCH' | 'FUZZY_MATCH';
  confidenceScore: number;
}

export class WatchlistService {
  /**
   * Screen a candidate subject against the official criminal and sanctions database
   */
  public static async screenCandidate(
    name: string,
    declaredIdentifier?: string
  ): Promise<WatchlistMatchResult> {
    if (!name || name.trim().length < 2) {
      return { matched: false, confidenceScore: 0 };
    }

    const cleanName = name.trim().toUpperCase();

    // 1. Check by direct identifier if provided (e.g. Passport, PAN, Case #)
    if (declaredIdentifier && declaredIdentifier.trim().length >= 4) {
      const cleanId = declaredIdentifier.trim();
      const idMatch = await prisma.watchlistRecord.findFirst({
        where: {
          identifier: cleanId
        }
      });

      if (idMatch) {
        return {
          matched: true,
          record: {
            id: idMatch.id,
            entityName: idMatch.entityName,
            aliases: idMatch.aliases ? JSON.parse(idMatch.aliases) : [],
            source: idMatch.source,
            caseNumber: idMatch.caseNumber,
            courtOrAgency: idMatch.courtOrAgency,
            offenseCategory: idMatch.offenseCategory,
            riskLevel: idMatch.riskLevel,
            details: idMatch.details
          },
          matchType: 'IDENTIFIER_MATCH',
          confidenceScore: 99
        };
      }
    }

    // 2. Fetch all active watchlist records for matching
    const records = await prisma.watchlistRecord.findMany({
      where: { status: 'ACTIVE' }
    });

    for (const record of records) {
      const recName = record.entityName.toUpperCase();

      // Direct exact or substring boundary match
      const recRegex = new RegExp(`\\b${recName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i');
      const inputRegex = new RegExp(`\\b${cleanName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i');

      if (recName === cleanName || recRegex.test(cleanName) || inputRegex.test(recName)) {
        return {
          matched: true,
          record: {
            id: record.id,
            entityName: record.entityName,
            aliases: record.aliases ? JSON.parse(record.aliases) : [],
            source: record.source,
            caseNumber: record.caseNumber,
            courtOrAgency: record.courtOrAgency,
            offenseCategory: record.offenseCategory,
            riskLevel: record.riskLevel,
            details: record.details
          },
          matchType: 'EXACT_NAME',
          confidenceScore: 98
        };
      }

      // Check aliases if configured
      if (record.aliases) {
        try {
          const aliasList: string[] = JSON.parse(record.aliases);
          for (const alias of aliasList) {
            const cleanAlias = alias.toUpperCase();
            if (cleanAlias === cleanName || cleanName.includes(cleanAlias) || cleanAlias.includes(cleanName)) {
              return {
                matched: true,
                record: {
                  id: record.id,
                  entityName: record.entityName,
                  aliases: aliasList,
                  source: record.source,
                  caseNumber: record.caseNumber,
                  courtOrAgency: record.courtOrAgency,
                  offenseCategory: record.offenseCategory,
                  riskLevel: record.riskLevel,
                  details: record.details
                },
                matchType: 'ALIAS_MATCH',
                confidenceScore: 92
              };
            }
          }
        } catch {
          // Ignore json parse error in alias
        }
      }

      // Fuzzy matching for slight spelling variations
      const dist = levenshteinDistance(cleanName, recName);
      const maxLen = Math.max(cleanName.length, recName.length);
      const similarity = 1 - dist / maxLen;

      if (similarity >= 0.85 && cleanName.length >= 5) {
        return {
          matched: true,
          record: {
            id: record.id,
            entityName: record.entityName,
            aliases: record.aliases ? JSON.parse(record.aliases) : [],
            source: record.source,
            caseNumber: record.caseNumber,
            courtOrAgency: record.courtOrAgency,
            offenseCategory: record.offenseCategory,
            riskLevel: record.riskLevel,
            details: record.details
          },
          matchType: 'FUZZY_MATCH',
          confidenceScore: Math.round(similarity * 100)
        };
      }
    }

    return { matched: false, confidenceScore: 0 };
  }

  /**
   * Search / Query the indexed watchlist records
   */
  public static async queryRecords(options: {
    search?: string;
    source?: string;
    category?: string;
    limit?: number;
    offset?: number;
  }) {
    const where: any = {};

    if (options.source) {
      where.source = options.source;
    }

    if (options.category) {
      where.offenseCategory = options.category;
    }

    if (options.search) {
      where.OR = [
        { entityName: { contains: options.search } },
        { aliases: { contains: options.search } },
        { caseNumber: { contains: options.search } }
      ];
    }

    const [total, records] = await Promise.all([
      prisma.watchlistRecord.count({ where }),
      prisma.watchlistRecord.findMany({
        where,
        take: options.limit || 50,
        skip: options.offset || 0,
        orderBy: { createdAt: 'desc' }
      })
    ]);

    return { total, records };
  }
}
