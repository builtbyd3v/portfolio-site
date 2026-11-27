'use client'

import { ArrowUpRight, Plus } from 'lucide-react'
import { AnimatePresence, LazyMotion, MotionConfig, domMax } from 'motion/react'
import * as m from 'motion/react-m'
import { useEffect, useRef, useState, useSyncExternalStore, type MouseEvent, type ReactNode } from 'react'
import { HoverPreview, type PeekTarget } from '@/components/HoverPreview'
import {
  bio,
  boldParts,
  contact,
  education,
  experience,
  leadership,
  openSource,
  projects,
  site,
  skills,
  type Entry,
  type LinkRow,
  type Project,
} from '@/lib/portfolio'

type Tab = 'work' | 'about' | 'contact'
const TABS: readonly Tab[] = ['work', 'about', 'contact']
const TAB_LABEL: Record<Tab, string> = { work: 'work', about: 'about', contact: 'contact' }

/* ---------- hash-synced tab store ---------- */

const tabListeners = new Set<() => void>()

function subscribeTab(onChange: () => void) {
  tabListeners.add(onChange)
  window.addEventListener('hashchange', onChange)
  window.addEventListener('popstate', onChange)
  return () => {
    tabListeners.delete(onChange)
    window.removeEventListener('hashchange', onChange)
    window.removeEventListener('popstate', onChange)
  }
}

function readTab(): Tab {
  const hash = window.location.hash.slice(1)
  return hash === 'about' || hash === 'contact' ? hash : 'work'
}

function pushTab(tab: Tab) {
  const { pathname, search } = window.location
  window.history.pushState(window.history.state, '', tab === 'work' ? pathname + search : `#${tab}`)
  tabListeners.forEach((notify) => notify())
}

/* ---------- ledger primitives ---------- */

const EASE = [0.16, 1, 0.3, 1] as const

// Static class strings so Tailwind can see them; one step per section.
const RISE = [
  'animate-rise [animation-delay:60ms]',
  'animate-rise [animation-delay:120ms]',
  'animate-rise [animation-delay:180ms]',
  'animate-rise [animation-delay:240ms]',
] as const

const TITLE_ACTIVE = 'group-hover:text-accent group-focus-visible:text-accent group-aria-expanded:text-accent'
const SLOT_ICON = 'size-3 transition-[opacity,rotate] duration-500 ease-out-expo'

type SectionProps = { label: string; index: number; children: ReactNode; id?: string }

/** One ledger section: a hairline, a quiet label on the left rail, entries on the right. */
function Section({ label, index, children, id }: SectionProps) {
  return (
    <section
      id={id}
      className={`mt-10 grid grid-cols-1 gap-x-8 gap-y-4 border-t border-rule pt-7 first:mt-0 first:pt-8 md:grid-cols-[128px_minmax(0,1fr)] ${RISE[Math.min(index, RISE.length - 1)]}`}
    >
      <h2 className="text-[13.5px] leading-6 font-medium text-accent">{label}</h2>
      <div className="space-y-5">{children}</div>
    </section>
  )
}

type EntryLinesProps = { entry: Entry; slot?: ReactNode; active?: boolean }

/** Chill sentence on the left, tabular date on the right, then the quiet context line. */
function EntryLines({ entry, slot, active = false }: EntryLinesProps) {
  const [before, highlight, after] = entry.headline
  return (
    <>
      <span className="flex flex-col-reverse gap-0.5 sm:flex-row sm:items-baseline sm:justify-between sm:gap-4">
        <span className="min-w-0 text-soft">
          {before}
          <span className={`font-medium text-ink transition-colors duration-200 ${active ? TITLE_ACTIVE : ''}`}>
            {highlight}
          </span>
          {after}
        </span>
        <span className="flex shrink-0 items-baseline gap-2.5">
          <span className="font-mono text-[12.5px] text-muted tabular-nums">{entry.when}</span>
          {/* Every row reserves the slot so the dates share one right edge. */}
          <span aria-hidden className="relative top-px inline-flex size-3 text-accent">
            {slot}
          </span>
        </span>
      </span>
      {(entry.award || entry.meta) && (
        <span className="mt-0.5 block text-[14px] text-muted">
          {entry.award && <span className="text-accent">{entry.award}</span>}
          {entry.award && entry.meta && ' · '}
          {entry.meta}
        </span>
      )}
    </>
  )
}

const OUT_ICON = (
  <ArrowUpRight strokeWidth={1.75} className={`${SLOT_ICON} opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100`} />
)

function ExternalRow({ row }: { row: LinkRow }) {
  return (
    <a href={row.href} target="_blank" rel="noopener noreferrer" className="group block">
      <EntryLines entry={row} slot={OUT_ICON} active />
    </a>
  )
}

function StaticRow({ entry }: { entry: Entry }) {
  return (
    <div>
      <EntryLines entry={entry} />
    </div>
  )
}

function Bold({ text }: { text: string }) {
  return boldParts(text).map((part, i) =>
    i % 2 ? (
      <b key={i} className="font-semibold text-ink">
        {part}
      </b>
    ) : (
      part
    ),
  )
}

/* ---------- work ---------- */

type RowHandlers = {
  openIds: ReadonlySet<string>
  onToggle: (id: string) => void
  onPeek: (target: PeekTarget | null) => void
}

type ProjectRowProps = RowHandlers & { project: Project }

function ProjectRow({ project, openIds, onToggle, onPeek }: ProjectRowProps) {
  const open = openIds.has(project.id)
  const detailId = `detail-${project.id}`
  return (
    <div>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={detailId}
        data-row={project.id}
        onClick={() => onToggle(project.id)}
        onPointerEnter={(e) => e.pointerType === 'mouse' && onPeek({ id: project.id, el: e.currentTarget })}
        onPointerLeave={() => onPeek(null)}
        onFocus={(e) => e.currentTarget.matches(':focus-visible') && onPeek({ id: project.id, el: e.currentTarget })}
        onBlur={() => onPeek(null)}
        className="group block w-full cursor-pointer text-left"
      >
        <EntryLines
          entry={project}
          active
          slot={
            <Plus
              strokeWidth={1.75}
              className={`${SLOT_ICON} opacity-45 group-hover:opacity-100 group-focus-visible:opacity-100 group-aria-expanded:rotate-45 group-aria-expanded:opacity-100`}
            />
          }
        />
      </button>
      <div
        id={detailId}
        data-detail
        className={`grid transition-[grid-template-rows,opacity,visibility] duration-[600ms] ease-out-expo ${
          open ? 'visible grid-rows-[1fr] opacity-100' : 'invisible grid-rows-[0fr] opacity-0'
        }`}
      >
        <div className="min-h-0 overflow-hidden">
          <div className="mt-3.5 mb-1 border-l-2 border-brand py-0.5 pl-4">
            <p className="mb-2 text-[14px] text-muted">{project.role}</p>
            <ul className="grid gap-2">
              {project.bullets.map((bullet) => (
                <li key={bullet} className="text-[15px] text-soft">
                  <Bold text={bullet} />
                </li>
              ))}
            </ul>
            {project.links.length > 0 && (
              <p className="mt-3 flex gap-5">
                {project.links.map((link) => (
                  <a
                    key={link.href}
                    href={link.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[14.5px] font-medium text-accent transition-colors duration-150 hover:text-accent-hover"
                  >
                    {link.label}
                    <ArrowUpRight aria-hidden strokeWidth={1.75} className="size-3.5" />
                  </a>
                ))}
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

function WorkPanel(handlers: RowHandlers) {
  return (
    <>
      <Section label="experience" index={0}>
        {experience.map((row) => (
          <ExternalRow key={row.href} row={row} />
        ))}
      </Section>
      <Section label="projects" index={1}>
        {projects.map((project) => (
          <ProjectRow key={project.id} project={project} {...handlers} />
        ))}
      </Section>
      <Section label="open source" index={2}>
        {openSource.map((project) => (
          <ProjectRow key={project.id} project={project} {...handlers} />
        ))}
      </Section>
      <Section label="education" index={3}>
        {education.map((row) => (
          <ExternalRow key={row.href} row={row} />
        ))}
      </Section>
    </>
  )
}

/* ---------- about ---------- */

function AboutPanel({ id }: { id?: string }) {
  return (
    <>
      <Section label="about" index={0} id={id}>
        {bio.map((paragraph) => (
          <p key={paragraph} className="max-w-[560px] text-ink">
            {paragraph}
          </p>
        ))}
      </Section>
      <Section label="education" index={1}>
        {education.map((row) => (
          <StaticRow key={row.href} entry={row} />
        ))}
      </Section>
      <Section label="leadership" index={2}>
        {leadership.map((entry) => (
          <StaticRow key={entry.headline.join('')} entry={entry} />
        ))}
      </Section>
      <Section label="skills" index={3}>
        <dl className="grid grid-cols-[96px_minmax(0,1fr)] gap-x-4 gap-y-2.5">
          {skills.map((row) => (
            <div key={row.meta} className="contents">
              <dt className="text-[14px] text-muted">{row.meta}</dt>
              <dd className="text-ink">{row.title}</dd>
            </div>
          ))}
        </dl>
      </Section>
    </>
  )
}

/* ---------- contact ---------- */

const SOCIALS = [
  { label: 'github', href: contact.github },
  { label: 'linkedin', href: contact.linkedin },
  { label: 'x', href: contact.x },
] as const

function ContactPanel({ id }: { id?: string }) {
  const [copied, setCopied] = useState(false)
  const timer = useRef<number | undefined>(undefined)

  useEffect(() => () => window.clearTimeout(timer.current), [])

  async function copyEmail(event: MouseEvent<HTMLAnchorElement>) {
    // Without clipboard access the link falls back to a normal mailto.
    if (!navigator.clipboard) return
    event.preventDefault()
    try {
      await navigator.clipboard.writeText(contact.email)
      setCopied(true)
      window.clearTimeout(timer.current)
      timer.current = window.setTimeout(() => setCopied(false), 1800)
    } catch {
      window.location.href = `mailto:${contact.email}`
    }
  }

  return (
    <>
      <Section label="contact" index={0} id={id}>
        <a href={`mailto:${contact.email}`} onClick={copyEmail} data-copy className="group block">
          <EntryLines entry={{ headline: ['', contact.email, ''], when: 'email' }} active />
          <span aria-live="polite" className={`mt-0.5 block text-[14px] ${copied ? 'text-accent' : 'text-muted'}`}>
            {copied ? 'copied to clipboard' : 'click to copy'}
          </span>
        </a>
        <StaticRow entry={{ headline: ['', contact.location, ''], when: 'based in' }} />
      </Section>
      <Section label="links" index={1}>
        {SOCIALS.map((social) => (
          <a key={social.label} href={social.href} target="_blank" rel="noopener noreferrer" className="group block">
            <EntryLines
              entry={{ headline: ['', social.label, ''], when: social.href.replace(/^https:\/\/(www\.)?/, '') }}
              slot={OUT_ICON}
              active
            />
          </a>
        ))}
      </Section>
    </>
  )
}

/* ---------- footer icons ---------- */

const ICONS = [
  {
    label: 'GitHub',
    href: contact.github,
    viewBox: '0 0 16 16',
    size: 'size-[18px]',
    d: 'M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z',
  },
  {
    label: 'X',
    href: contact.x,
    viewBox: '0 0 24 24',
    size: 'size-[15px]',
    d: 'M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z',
  },
  {
    label: 'LinkedIn',
    href: contact.linkedin,
    viewBox: '0 0 24 24',
    size: 'size-4',
    d: 'M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433a2.062 2.062 0 01-2.063-2.065 2.064 2.064 0 112.063 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z',
  },
] as const

/* ---------- shell ---------- */

const NAV_LINK = 'relative inline-flex items-center gap-1 pb-1 transition-colors duration-200 hover:text-ink'

export function PortfolioShell() {
  const tab = useSyncExternalStore(subscribeTab, readTab, (): Tab => 'work')
  const [openIds, setOpenIds] = useState<ReadonlySet<string>>(() => new Set())
  const [peek, setPeek] = useState<PeekTarget | null>(null)

  function go(next: Tab, event: MouseEvent<HTMLAnchorElement>) {
    event.preventDefault()
    setPeek(null)
    if (next !== tab) pushTab(next)
    window.scrollTo({ top: 0 })
  }

  function toggle(id: string) {
    setPeek(null)
    setOpenIds((prev) => {
      const next = new Set(prev)
      if (!next.delete(id)) next.add(id)
      return next
    })
  }

  const panels: Record<Tab, ReactNode> = {
    work: <WorkPanel openIds={openIds} onToggle={toggle} onPeek={setPeek} />,
    about: <AboutPanel />,
    contact: <ContactPanel />,
  }

  return (
    <LazyMotion features={domMax} strict>
      <MotionConfig reducedMotion="user">
        <div data-column className="relative z-10 mx-auto max-w-[760px] px-6 pt-14 pb-24 sm:px-8 sm:pt-20">
          <header className="flex animate-rise flex-wrap items-baseline justify-between gap-4 pb-12">
            <a
              href="#work"
              onClick={(e) => go('work', e)}
              className="inline-flex items-center gap-2.5 text-[17px] font-semibold tracking-[-0.02em] text-ink"
            >
              <span aria-hidden className="size-1.5 bg-brand" />
              {site.name}
            </a>
            <nav aria-label="Sections" className="flex items-center gap-6 text-[14.5px]">
              {TABS.map((t) => (
                <a
                  key={t}
                  href={`#${t}`}
                  onClick={(e) => go(t, e)}
                  aria-current={t === tab ? 'page' : undefined}
                  className={`${NAV_LINK} ${t === tab ? 'text-ink' : 'text-muted'}`}
                >
                  {TAB_LABEL[t]}
                  {t === tab && (
                    <m.span
                      layoutId="active-tab-underline"
                      data-underline
                      transition={{ type: 'spring', stiffness: 520, damping: 42 }}
                      className="absolute inset-x-0 bottom-0 h-[1.5px] bg-accent"
                    />
                  )}
                </a>
              ))}
              <a href={site.resume} target="_blank" rel="noopener" className={`${NAV_LINK} text-muted`}>
                resume
                <ArrowUpRight aria-hidden strokeWidth={1.75} className="size-3.5" />
              </a>
            </nav>
          </header>

          <main>
            <AnimatePresence mode="wait" initial={false}>
              <m.div
                key={tab}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0, transition: { duration: 0.32, ease: EASE } }}
                exit={{ opacity: 0, y: -4, transition: { duration: 0.16, ease: 'easeIn' } }}
              >
                {panels[tab]}
              </m.div>
            </AnimatePresence>

            {/* Without JavaScript the tabs cannot switch, so stack every panel. */}
            <noscript>
              <style>{'[data-detail]{grid-template-rows:1fr!important;opacity:1!important;visibility:visible!important}'}</style>
              <div className="mt-10">
                <AboutPanel id="about" />
              </div>
              <div className="mt-10">
                <ContactPanel id="contact" />
              </div>
            </noscript>

            <footer className="mt-16 flex animate-rise flex-wrap items-center justify-between gap-4 border-t border-rule pt-6 [animation-delay:320ms]">
              <div className="flex items-center gap-5">
                {ICONS.map((icon) => (
                  <a
                    key={icon.label}
                    href={icon.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={icon.label}
                    className="inline-flex text-soft transition-colors duration-200 hover:text-accent"
                  >
                    <svg viewBox={icon.viewBox} fill="currentColor" aria-hidden className={icon.size}>
                      <path d={icon.d} />
                    </svg>
                  </a>
                ))}
              </div>
              <a
                href={`mailto:${contact.email}`}
                className="font-mono text-[12.5px] text-muted transition-colors duration-200 hover:text-accent"
              >
                {contact.email}
              </a>
            </footer>
          </main>
        </div>

        <HoverPreview target={peek && !openIds.has(peek.id) ? peek : null} />
      </MotionConfig>
    </LazyMotion>
  )
}
