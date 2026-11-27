'use client'

import {
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
  useVelocity,
} from 'motion/react'
import * as m from 'motion/react-m'
import Image from 'next/image'
import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { openSource, projects, type Preview } from '@/lib/portfolio'

export type PeekTarget = { id: string; el: HTMLElement }

type HoverPreviewProps = { target: PeekTarget | null }

const CARD_W = 264
const CARD_H = 165
/** Space between the column's right edge and the card; the column's own padding adds more. */
const GAP = 32
const EDGE = 16
// With the 760px column, the margin fits the card from a viewport of 760 + 2 * (264 + 32 + 16) = 1384px.
const DESKTOP = '(hover: hover) and (min-width: 1384px)'
const ENTRIES = [...projects, ...openSource]

function subscribeDesktop(onChange: () => void) {
  const query = window.matchMedia(DESKTOP)
  query.addEventListener('change', onChange)
  return () => query.removeEventListener('change', onChange)
}

/** Springs a tilted preview card into the right margin beside the hovered row. Desktop only. */
export function HoverPreview({ target }: HoverPreviewProps) {
  const desktop = useSyncExternalStore(
    subscribeDesktop,
    () => window.matchMedia(DESKTOP).matches,
    () => false,
  )
  return desktop ? <PreviewCard target={target} /> : null
}

function PreviewCard({ target }: HoverPreviewProps) {
  const reduce = useReducedMotion() ?? false
  // Keep the last preview visible while the card fades out.
  const [shownId, setShownId] = useState(target?.id ?? null)
  if (target && target.id !== shownId) setShownId(target.id)

  const x = useSpring(0, { stiffness: 200, damping: 23 })
  const y = useSpring(0, { stiffness: 200, damping: 23 })
  const scale = useSpring(0.94, { stiffness: 240, damping: 22 })
  const opacity = useSpring(0, { stiffness: 260, damping: 32 })
  const visibility = useTransform(opacity, (o) => (o < 0.005 ? 'hidden' : 'visible'))

  // Pointer velocity tilts the card like it is being dragged through air.
  const pointerX = useMotionValue(0)
  const pointerY = useMotionValue(0)
  const velocityX = useVelocity(pointerX)
  const velocityY = useVelocity(pointerY)
  const tilt = { stiffness: 170, damping: 16 }
  const rotateY = useSpring(useTransform(velocityX, [-3000, 3000], [-9, 9]), tilt)
  const rotateX = useSpring(useTransform(velocityY, [-3000, 3000], [7, -7]), tilt)
  const rotate = useSpring(useTransform(velocityX, [-750, 750], [-5, 0.2]), { stiffness: 150, damping: 13 })

  useEffect(() => {
    const hide = () => {
      if (reduce) {
        opacity.jump(0)
        return
      }
      opacity.set(0)
      scale.set(0.95)
      x.set(x.get() + 18)
    }
    if (!target) return hide()

    const place = () => {
      const row = target.el.getBoundingClientRect()
      const right = document.querySelector('[data-column]')?.getBoundingClientRect().right ?? row.right
      return {
        roomy: document.documentElement.clientWidth - right >= CARD_W + GAP + EDGE,
        left: right + GAP,
        top: Math.min(Math.max(row.top + row.height / 2 - CARD_H / 2, EDGE), window.innerHeight - CARD_H - EDGE),
      }
    }
    const first = place()
    // Never overlap the column: hide when the margin cannot fit the card.
    if (!first.roomy) return hide()

    if (reduce) {
      x.jump(first.left)
      y.jump(first.top)
      scale.jump(1)
      opacity.jump(1)
    } else {
      if (opacity.get() < 0.05) {
        x.jump(first.left + 22)
        y.jump(first.top + 6)
        scale.jump(0.94)
      }
      x.set(first.left)
      y.set(first.top)
      scale.set(1)
      opacity.set(1)
    }

    const follow = () => {
      const next = place()
      if (!next.roomy) return hide()
      x.set(next.left)
      y.set(next.top)
    }
    const track = (event: PointerEvent) => {
      pointerX.set(event.clientX)
      pointerY.set(event.clientY)
    }
    window.addEventListener('scroll', follow, { passive: true })
    window.addEventListener('resize', follow)
    if (!reduce) window.addEventListener('pointermove', track, { passive: true })
    return () => {
      window.removeEventListener('scroll', follow)
      window.removeEventListener('resize', follow)
      window.removeEventListener('pointermove', track)
    }
  }, [target, reduce, x, y, scale, opacity, pointerX, pointerY])

  return (
    <m.div
      aria-hidden
      data-preview={target?.id ?? ''}
      className="pointer-events-none fixed top-0 left-0 z-20 h-[165px] w-[264px] rounded-xl shadow-[0_0_0_1px_color-mix(in_srgb,var(--ink)_5%,transparent),0_1px_2px_color-mix(in_srgb,var(--ink)_6%,transparent),0_10px_24px_-8px_color-mix(in_srgb,var(--ink)_18%,transparent),0_28px_56px_-24px_color-mix(in_srgb,var(--accent-ink)_22%,transparent)] will-change-transform"
      style={{
        x,
        y,
        scale,
        opacity,
        visibility,
        rotate: reduce ? -2 : rotate,
        rotateX: reduce ? 0 : rotateX,
        rotateY: reduce ? 0 : rotateY,
        transformPerspective: 900,
      }}
    >
      <div className="absolute inset-0 overflow-hidden rounded-xl bg-accent-tint">
        {ENTRIES.map((entry) => (
          <div
            key={entry.id}
            className={`absolute inset-0 transition-opacity duration-300 ${entry.id === shownId ? 'opacity-100' : 'opacity-0'}`}
          >
            <Layer preview={entry.preview} active={entry.id === shownId} reduce={reduce} />
          </div>
        ))}
      </div>
    </m.div>
  )
}

type LayerProps = { preview: Preview; active: boolean; reduce: boolean }

function Layer({ preview, active, reduce }: LayerProps) {
  switch (preview.kind) {
    case 'image':
      return (
        <Image
          src={preview.src}
          alt=""
          fill
          sizes="320px"
          className={`object-cover ${preview.pillarboxed ? 'scale-[1.12]' : ''}`}
        />
      )
    case 'animated':
      return reduce ? (
        <Image src={preview.still} alt="" fill sizes="264px" className="object-cover" />
      ) : (
        <Image src={preview.src} alt="" fill unoptimized className="object-cover" />
      )
    case 'video':
      return reduce ? (
        <Image src={preview.poster} alt="" fill sizes="264px" className="object-cover" />
      ) : (
        <LoopVideo src={preview.src} poster={preview.poster} active={active} />
      )
    case 'card':
      return <TypeCard preview={preview} />
  }
}

type LoopVideoProps = { src: string; poster: string; active: boolean }

function LoopVideo({ src, poster, active }: LoopVideoProps) {
  const ref = useRef<HTMLVideoElement>(null)
  useEffect(() => {
    const video = ref.current
    if (!video) return
    if (active) video.play().catch(() => {})
    else video.pause()
  }, [active])
  return (
    <video
      ref={ref}
      src={src}
      poster={poster}
      muted
      loop
      playsInline
      preload="none"
      className="size-full object-cover"
    />
  )
}

type TypeCardProps = { preview: Extract<Preview, { kind: 'card' }> }

function TypeCard({ preview }: TypeCardProps) {
  return (
    <div className="relative flex size-full flex-col justify-between bg-paper px-[18px] pt-4 pb-3.5">
      <svg
        viewBox="0 0 48 64"
        aria-hidden
        className="absolute top-4 right-[18px] h-12 w-9"
        fill="none"
        stroke="var(--accent-brand)"
        strokeLinejoin="round"
        strokeWidth={1.2}
      >
        <path d="M24 2 46 32 24 62 2 32Z" strokeOpacity={0.55} />
        <path d="M24 2 31 35 24 62M2 32l29 3 15-3" strokeOpacity={0.35} />
        <path d="M24 2 46 32 31 35Z" fill="var(--accent-light)" fillOpacity={0.28} strokeOpacity={0.5} />
      </svg>
      <p className="text-[11px] text-muted">{preview.eyebrow}</p>
      <div>
        <p className="text-[46px] leading-none font-semibold tracking-[-0.04em] text-accent">{preview.figure}</p>
        <p className="mt-2 text-[12.5px] font-medium text-ink">{preview.caption}</p>
      </div>
      <p className="flex gap-3.5 text-[11px] text-muted">
        {preview.stats.map(([value, label]) => (
          <span key={label}>
            <b className="font-semibold text-ink">{value}</b> {label}
          </span>
        ))}
      </p>
    </div>
  )
}
