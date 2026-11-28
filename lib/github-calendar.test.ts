import assert from 'node:assert/strict'
import { test } from 'node:test'
import { normalizeContributions, parseGithubCalendar } from './github-calendar.ts'

const SAMPLE = `
  <h2>1,352 contributions in the last year</h2>
  <td tabindex="0" data-date="2026-09-18" id="contribution-day-component-5-37" data-level="4"></td>
  <tool-tip for="contribution-day-component-5-37">86 contributions on September 18th.</tool-tip>
  <td tabindex="0" data-date="2026-09-20" id="contribution-day-component-0-38" data-level="0"></td>
  <tool-tip for="contribution-day-component-0-38">No contributions on September 20th.</tool-tip>
  <td tabindex="0" data-date="2025-12-31" id="contribution-day-component-3-0" data-level="1"></td>
  <tool-tip for="contribution-day-component-3-0">2 contributions on December 31st.</tool-tip>
`

test('parseGithubCalendar reads the rolling-year total and tooltip counts', () => {
  const parsed = parseGithubCalendar(SAMPLE)
  assert.equal(parsed.total, 1352)
  assert.deepEqual(
    parsed.contributions.map((day) => day.date),
    ['2025-12-31', '2026-09-18', '2026-09-20'],
  )
  assert.deepEqual(parsed.contributions[1], { date: '2026-09-18', count: 86, level: 4 })
  assert.deepEqual(parsed.contributions[2], { date: '2026-09-20', count: 0, level: 0 })
})

test('parseGithubCalendar sums day counts when the heading is missing', () => {
  const parsed = parseGithubCalendar(SAMPLE.replace(/<h2>.*<\/h2>/, ''))
  assert.equal(parsed.total, 88)
})

test('normalizeContributions keeps valid days, clamps levels, and drops junk', () => {
  const data = normalizeContributions({
    total: { lastYear: 12 },
    contributions: [
      { date: '2026-01-02', count: 5, level: 9 },
      { date: 'not-a-date', count: 1, level: 1 },
      null,
      { date: '2026-01-01', count: -3, level: -1 },
    ],
  })
  assert.deepEqual(data, {
    total: 12,
    contributions: [
      { date: '2026-01-01', count: 0, level: 0 },
      { date: '2026-01-02', count: 5, level: 4 },
    ],
  })
})

test('normalizeContributions rejects payloads without a contributions array', () => {
  assert.equal(normalizeContributions(null), null)
  assert.equal(normalizeContributions({ total: 3 }), null)
})
