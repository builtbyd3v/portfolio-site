import { normalizeContributions, parseGithubCalendar, type ContributionData } from '@/lib/github-calendar'

const USER = 'builtbyd3v'
const GITHUB_URL = `https://github.com/users/${USER}/contributions`
const FALLBACK_URL = `https://github-contributions-api.jogruber.de/v4/${USER}?y=last`
const MIN_DAYS = 300
const TIMEOUT_MS = 8000

const CACHE = 'public, s-maxage=300, stale-while-revalidate=1800'

async function fromGithub(): Promise<ContributionData> {
  const response = await fetch(GITHUB_URL, {
    headers: { Accept: 'text/html', 'User-Agent': 'builtbyd3v-portfolio (https://builtbyd3v.com)' },
    signal: AbortSignal.timeout(TIMEOUT_MS),
  })
  if (!response.ok) throw new Error(`github ${response.status}`)
  const data = parseGithubCalendar(await response.text())
  if (data.contributions.length < MIN_DAYS) throw new Error('github calendar incomplete')
  return data
}

async function fromFallback(): Promise<ContributionData> {
  const response = await fetch(FALLBACK_URL, {
    headers: { Accept: 'application/json' },
    signal: AbortSignal.timeout(TIMEOUT_MS),
  })
  if (!response.ok) throw new Error(`fallback ${response.status}`)
  const data = normalizeContributions(await response.json())
  if (!data || data.contributions.length < MIN_DAYS) throw new Error('fallback calendar incomplete')
  return data
}

/** Last-year GitHub contributions for builtbyd3v. Takes no input; query params are ignored. */
export async function GET() {
  for (const source of [fromGithub, fromFallback]) {
    try {
      return Response.json(await source(), { headers: { 'Cache-Control': CACHE } })
    } catch {
      // try the next source
    }
  }
  return Response.json(
    { error: 'contributions_unavailable' },
    { status: 502, headers: { 'Cache-Control': 'no-store' } },
  )
}
