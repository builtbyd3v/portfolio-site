export type ContributionDay = {
  date: string
  count: number
  level: number
}

export type ContributionData = {
  total: number
  contributions: ContributionDay[]
}

const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/

function clampLevel(value: unknown): number {
  const n = Number(value)
  if (!Number.isFinite(n) || n <= 0) return 0
  if (n >= 4) return 4
  return Math.trunc(n)
}

function parseCount(text: string | undefined): number | null {
  if (!text) return null
  const normalized = text.replace(/\s+/g, ' ').trim()
  if (/^no contribution/i.test(normalized)) return 0
  const match = /^(\d+)\s+contribution/i.exec(normalized)
  return match ? Number(match[1]) : null
}

/** Reads GitHub's public contributions calendar HTML. */
export function parseGithubCalendar(html: string): ContributionData {
  const tips = new Map<string, string>()
  for (const match of html.matchAll(/<tool-tip\b([^>]*)>(.*?)<\/tool-tip>/gis)) {
    const forId = /\sfor="([^"]+)"/.exec(match[1])?.[1]
    if (forId) tips.set(forId, match[2].replace(/\s+/g, ' ').trim())
  }

  const byDate = new Map<string, ContributionDay>()
  for (const match of html.matchAll(
    /<(?:td|rect)\b[^>]*\bdata-date="(\d{4}-\d{2}-\d{2})"[^>]*>/gi,
  )) {
    const tag = match[0]
    if (!/data-level=/.test(tag)) continue
    const date = match[1]
    const level = clampLevel(/data-level="(\d+)"/.exec(tag)?.[1])
    const id = /\sid="([^"]+)"/.exec(tag)?.[1]
    const count = parseCount(id ? tips.get(id) : undefined)
    byDate.set(date, { date, count: count ?? 0, level })
  }

  const contributions = [...byDate.values()].sort((a, b) => a.date.localeCompare(b.date))
  const heading = /(\d[\d,]*)\s+contributions?\s+in\s+the\s+last\s+year/i.exec(html)
  const total = heading
    ? Number(heading[1].replaceAll(',', ''))
    : contributions.reduce((sum, day) => sum + day.count, 0)

  return { total, contributions }
}

/** Validates the fallback API payload (`{ total: { lastYear }, contributions }`). */
export function normalizeContributions(raw: unknown): ContributionData | null {
  if (!raw || typeof raw !== 'object') return null
  const record = raw as { total?: unknown; contributions?: unknown }
  if (!Array.isArray(record.contributions)) return null

  const contributions = record.contributions
    .flatMap((entry: unknown): ContributionDay[] => {
      if (!entry || typeof entry !== 'object') return []
      const day = entry as { date?: unknown; count?: unknown; level?: unknown }
      if (typeof day.date !== 'string' || !ISO_DAY.test(day.date)) return []
      return [{ date: day.date, count: Math.max(0, Number(day.count) || 0), level: clampLevel(day.level) }]
    })
    .sort((a, b) => a.date.localeCompare(b.date))

  const listed =
    typeof record.total === 'number'
      ? record.total
      : Number((record.total as { lastYear?: unknown } | undefined)?.lastYear)
  const total = Number.isFinite(listed)
    ? listed
    : contributions.reduce((sum, day) => sum + day.count, 0)

  return { total, contributions }
}
