/**
 * Every fact on the site, taken from the November 2026 resume.
 * `**text**` inside a bullet renders as bold.
 */

export type Link = { label: string; href: string }

/** One ledger line: title and descriptor on the left, a tabular date on the right. */
export type Entry = {
  title: string
  /** quiet descriptor after the title */
  summary?: string
  /** display date for the right-aligned mono column */
  when: string
  /** second line; shown in accent before `meta` when present */
  award?: string
  meta?: string
}

export type Preview =
  /** Decorative (the card is aria-hidden). `pillarboxed`: the source has black side bars, so the card zooms past them. */
  | { kind: 'image'; src: string; pillarboxed?: boolean }
  | { kind: 'video'; src: string; poster: string }
  | { kind: 'animated'; src: string; still: string }
  | { kind: 'card'; eyebrow: string; figure: string; caption: string; stats: readonly (readonly [string, string])[] }

export type Project = Entry & {
  id: string
  /** YYYY-MM, the month the work shipped; `when` ends with it */
  date: string
  role: string
  bullets: readonly string[]
  links: readonly Link[]
  preview: Preview
}

export type LinkRow = Entry & { href: string }
export type InfoRow = { title: string; meta: string }

export const site = {
  name: 'Dev Goswami',
  title: 'Dev Goswami | software engineer',
  description:
    'Dev Goswami, software engineering student in Gainesville, FL, and incoming software engineer intern at JPMorganChase.',
  url: 'https://builtbyd3v.com',
  resume: '/resume.pdf',
} as const

export const contact = {
  email: 'contact@builtbyd3v.com',
  location: 'Gainesville, FL',
  github: 'https://github.com/builtbyd3v',
  x: 'https://x.com/builtbydev',
  linkedin: 'https://www.linkedin.com/in/builtbydev',
} as const

export const experience: readonly LinkRow[] = [
  {
    title: 'JPMorganChase',
    summary: 'incoming software engineer intern',
    when: 'Jun – Aug 2027',
    meta: 'columbus, oh',
    href: 'https://www.jpmorganchase.com',
  },
]

export const projects: readonly Project[] = [
  {
    id: 'cfg',
    title: 'Code for Good',
    summary: 'JPMorganChase hackathon, grant-finding app',
    date: '2026-11',
    when: 'Nov 2026',
    award: '1st place, Sturge-Weber Foundation Challenge',
    meta: 'next.js, supabase, aws ec2',
    role: 'team lead & full-stack engineer · 4-person team · 24 hours',
    bullets: [
      'authored **42 of 60** PRs, from **35** issues split off one API contract',
      'built a grant-finding and drafting app for foundation staff on AWS EC2, with rule-based lead scoring at **zero** LLM cost',
      'added a CI pipeline that blocked AI-drafted text misstating its sources from merging, plus a staff chatbot with a held-out eval harness',
    ],
    links: [],
    preview: {
      kind: 'card',
      eyebrow: 'code for good · nov 2026',
      figure: '1st',
      caption: 'sturge-weber foundation challenge',
      stats: [
        ['42/60', 'PRs'],
        ['35', 'issues'],
        ['24', 'hours'],
      ],
    },
  },
  {
    id: 'albie',
    title: 'Albie',
    summary: 'Meta Quest 3 VR coding assistant',
    date: '2026-10',
    when: 'Oct 2026',
    award: '1st place overall + MLH Best Open Source, Gator Hack V',
    meta: 'python, unity, claude agent sdk, grok voice',
    role: 'voice & agent architecture lead · team of 5',
    bullets: [
      'raised natural-speech accuracy from **10% to 90%** with zero missed turns, over **2,339** scored eval turns on 3 parallel hubs',
      'streams audio to Grok Voice 3.0 and hands code work to Claude Agent SDK agents; built a **60-tool** MCP registry',
      'cut editor latency from **0.3–1.1s to under 0.1s**, streams VS Code into VR over WebRTC, and authored **53 of 85** merged PRs',
    ],
    links: [{ label: 'GitHub', href: 'https://github.com/builtbyd3v/Albie' }],
    preview: { kind: 'image', src: '/projects/albie.jpg', pillarboxed: true },
  },
  {
    id: 'burrow',
    title: 'Burrow',
    summary: 'always-on 2-GPU home cloud for AI agents',
    date: '2026-11',
    when: 'Nov 2026',
    meta: 'docker, systemd, tailscale, cloudflare tunnel, coolify',
    role: 'solo project',
    bullets: [
      'runs Claude Code, Codex, and Gemini agents in parallel on **2 GPU nodes** (RTX 4070 Ti + RTX 3060 Ti), from a MacBook or phone anywhere',
      'syncs **70** agent skills in 1 command and recovers on its own after a reboot, with no password',
      'serves *.devgoswami.com over HTTPS through Cloudflare Tunnel with **0** open router ports, admin private on Tailscale, proven by a **10-check** cellular script',
    ],
    links: [],
    preview: {
      kind: 'card',
      eyebrow: 'burrow · nov 2026',
      figure: '2 nodes',
      caption: 'always-on home cloud for ai agents',
      stats: [
        ['70', 'skills'],
        ['0', 'open ports'],
        ['10', 'checks'],
      ],
    },
  },
  {
    id: 'samehere',
    title: 'samehere.dev',
    summary: 'verified hackathon teammates',
    date: '2026-10',
    when: 'Oct 2026',
    meta: 'next.js, typescript, supabase, apple wallet',
    role: 'solo project · building since jun 2026',
    bullets: [
      'CS students find hackathon teammates through strictly verified data: Devpost prizes, shipped projects, GitHub contributions',
      'cut the uncached profile-card render on Vercel from **4.5s to 1s** with a single-SVG heatmap',
      'cards ship as link previews, images, and Apple Wallet passes',
    ],
    links: [{ label: 'Live site', href: 'https://samehere.dev' }],
    preview: {
      kind: 'video',
      src: '/projects/samehere-demo.mp4',
      poster: '/projects/samehere-demo.jpg',
    },
  },
]

export const openSource: readonly Project[] = [
  {
    id: 'nodeterm',
    title: 'nodeterm',
    summary: '5 merged PRs, 9x faster macOS dictation',
    date: '2026-10',
    when: 'Oct 2026',
    meta: 'typescript, electron, whisper.cpp, metal shaders',
    role: '5 merged PRs to a node-based terminal manager for AI agents',
    bullets: [
      'made dictation **9x faster** (5.97s to 0.64s) by tracing a silent CPU fallback to Metal shaders hidden in app.asar',
      'fixed a **4/4** crash in the native whisper.cpp binding',
      'raised Liquid Glass contrast from **1:1 to 3:1+** at 0 frame-time cost, and integrated Cursor’s agent CLI with live meters, chat, resume, and permission modes',
    ],
    links: [{ label: 'GitHub', href: 'https://github.com/eneskirca/nodeterm' }],
    preview: {
      kind: 'animated',
      src: '/projects/nodeterm-dictation.webp',
      still: '/projects/nodeterm.jpg',
    },
  },
]

export const education: readonly LinkRow[] = [
  {
    title: 'Western Governors University',
    summary: 'b.s. software engineering',
    when: 'Expected Dec 2027',
    href: 'https://www.wgu.edu',
  },
  {
    title: 'CodePath',
    summary: 'honors in WEB103 and AI110',
    when: 'Jun – Aug 2026',
    meta: 'advanced web development, foundations of ai engineering',
    href: 'https://www.codepath.org',
  },
]

export const bio: readonly string[] = [
  'i’m dev, a software engineering student at western governors university, based in gainesville, fl. next summer i join JPMorganChase in columbus as a software engineer intern.',
  'recent builds: Albie, a vr coding assistant for Meta Quest 3; Burrow, an always-on home cloud for ai coding agents; and 5 merged PRs to nodeterm, an open-source terminal manager for ai agents.',
]

export const leadership: readonly Entry[] = [
  {
    title: 'Chipotle Mexican Grill',
    summary: 'service leader',
    when: 'Jul 2021 – Oct 2026',
    meta: 'manager on duty covering 3-4 roles on lean staff, $10k–$15k deliveries in under an hour',
  },
]

export const skills: readonly InfoRow[] = [
  { title: 'javascript, typescript, python, swift, sql, html, css', meta: 'Languages' },
  { title: 'react, next.js, swiftui, fastapi, tailwind css', meta: 'Frameworks' },
  { title: 'claude agent sdk, mcp, grok voice 3.0, llm evaluation, agent tool design', meta: 'AI' },
  { title: 'ci/cd, test-driven development, api design, system design', meta: 'Engineering' },
  { title: 'git, github, postgresql, supabase, vercel, stripe, xcode', meta: 'Tools' },
]

/** Splits `**bold**` markup into alternating plain/bold parts (odd indexes are bold). */
export function boldParts(text: string): string[] {
  return text.split('**')
}
