export interface LanguageLevelOption {
  id?: string
  code: string
  name?: string
  sortOrder: number
}

const JA_DEFAULT_LEVELS: LanguageLevelOption[] = [
  { sortOrder: 1, code: 'N5', name: 'JLPT N5 - Pemula' },
  { sortOrder: 2, code: 'N4', name: 'JLPT N4 - Dasar' },
  { sortOrder: 3, code: 'N3', name: 'JLPT N3 - Menengah' },
  { sortOrder: 4, code: 'N2', name: 'JLPT N2 - Menengah Atas' },
  { sortOrder: 5, code: 'N1', name: 'JLPT N1 - Mahir' },
]

const CEFR_DEFAULT_LEVELS: LanguageLevelOption[] = [
  { sortOrder: 1, code: 'A1', name: 'CEFR A1 - Dasar' },
  { sortOrder: 2, code: 'A2', name: 'CEFR A2 - Dasar Lanjutan' },
  { sortOrder: 3, code: 'B1', name: 'CEFR B1 - Menengah' },
  { sortOrder: 4, code: 'B2', name: 'CEFR B2 - Menengah Atas' },
  { sortOrder: 5, code: 'C1', name: 'CEFR C1 - Mahir' },
  { sortOrder: 6, code: 'C2', name: 'CEFR C2 - Fasih' },
]

export function getDefaultLevelOptions(langCode: string): LanguageLevelOption[] {
  const normalized = (langCode || 'ja').trim().toLowerCase()
  return normalized === 'ja' ? JA_DEFAULT_LEVELS : CEFR_DEFAULT_LEVELS
}

export function resolveLanguageLevelOptions(
  langCode: string,
  dbLevels?: LanguageLevelOption[],
): LanguageLevelOption[] {
  const defaults = getDefaultLevelOptions(langCode)
  if (!dbLevels || dbLevels.length === 0) return defaults

  const byOrder = new Map<number, LanguageLevelOption>()
  for (const row of defaults) {
    byOrder.set(row.sortOrder, row)
  }
  for (const row of dbLevels) {
    if (row.sortOrder >= 1) {
      byOrder.set(row.sortOrder, {
        id: row.id,
        code: row.code,
        name: row.name,
        sortOrder: row.sortOrder,
      })
    }
  }
  return Array.from(byOrder.values()).sort((a, b) => a.sortOrder - b.sortOrder)
}

export function formatProficiencyLevel(
  levelRank: number,
  langCode: string,
  dbLevels?: LanguageLevelOption[],
): string {
  const rank = Math.max(1, Math.round(levelRank || 1))
  const options = resolveLanguageLevelOptions(langCode, dbLevels)
  const match = options.find((o) => o.sortOrder === rank)
  return match?.code ?? `Level ${rank}`
}

export function resolveTopicLevelRank(
  level: { sortOrder?: number | null; code?: string | null } | null | undefined,
  langCode: string,
): number {
  if (!level) return 99
  if (typeof level.sortOrder === 'number' && level.sortOrder >= 1) {
    return level.sortOrder
  }
  const code = (level.code || '').trim().toUpperCase()
  const match = getDefaultLevelOptions(langCode).find(
    (o) => o.code.toUpperCase() === code,
  )
  return match?.sortOrder ?? 99
}
