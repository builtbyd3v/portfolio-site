'use client'

import { useReducedMotion } from 'motion/react'
import { useEffect, useRef } from 'react'

// samehere.dev sky blues for pale translucent folded paper gliders on pure white
const WING_TOP = '126, 196, 255' // #7ec4ff
const WING_FOLD = '79, 159, 232' // #4f9fe8
const EDGE_INK = '0, 117, 222' // #0075de

const GLIDER_COUNT = 12
const MAX_GLIDERS = 20
const STILL_T = 24

type Glider = {
  x: number
  y: number
  /** base forward glide speed (px/s) */
  speed: number
  /** gentle vertical drift (px/s) */
  vy: number
  /** scale in px (half-length) */
  size: number
  /** depth 0 (far/faint) to 1 (near/clear) */
  depth: number
  /** heading angle in radians */
  angle: number
  /** wave phase for breeze sway and banking roll */
  phase: number
  /** sway frequency */
  freq: number
  /** extra breeze impulse from pointer */
  pushX: number
  pushY: number
  /** fade-in for newly spawned gliders */
  life: number
}

function seeded(i: number, salt: number) {
  const s = Math.sin(i * 127.1 + salt * 311.7) * 43758.5453
  return s - Math.floor(s)
}

function makeGlider(i: number, w: number, h: number, fromEdge = false): Glider {
  const depth = 0.25 + seeded(i, 1) * 0.75
  const size = 9 + depth * 9
  const speed = 16 + depth * 22
  const driftDown = (seeded(i, 2) - 0.42) * 10
  return {
    x: fromEdge ? -size * 2.5 - seeded(i, 3) * 140 : seeded(i, 3) * w,
    y: 40 + seeded(i, 4) * Math.max(200, h - 80),
    speed,
    vy: driftDown,
    size,
    depth,
    angle: Math.atan2(driftDown, speed),
    phase: seeded(i, 5) * Math.PI * 2,
    freq: 0.45 + seeded(i, 6) * 0.45,
    pushX: 0,
    pushY: 0,
    life: 1,
  }
}

function drawGlider(g: CanvasRenderingContext2D, p: Glider, t: number, alphaScale: number) {
  const bank = Math.sin(t * p.freq + p.phase) * 0.34
  const pitch = Math.cos(t * p.freq * 0.7 + p.phase) * 0.08
  const s = p.size
  // Wing asymmetry simulates 3D banking roll without heavy projection math
  const topSpan = s * (0.64 - bank * 0.32)
  const botSpan = s * (0.58 + bank * 0.32)
  const foldSpan = s * (0.18 + bank * 0.12)
  const alpha = (0.18 + p.depth * 0.28) * alphaScale * p.life
  if (alpha < 0.01) return

  g.save()
  g.translate(p.x, p.y)
  g.rotate(p.angle + pitch)

  // Far/upper wing (soft #7ec4ff)
  g.beginPath()
  g.moveTo(s, 0)
  g.lineTo(-s * 0.88, -topSpan)
  g.lineTo(-s * 0.48, -foldSpan * 0.35)
  g.closePath()
  g.fillStyle = `rgba(${WING_TOP}, ${(alpha * 0.85).toFixed(3)})`
  g.fill()

  // Center crease / recessed inner fold (deeper #4f9fe8)
  g.beginPath()
  g.moveTo(s, 0)
  g.lineTo(-s * 0.48, -foldSpan * 0.35)
  g.lineTo(-s * 0.62, foldSpan * 0.55)
  g.closePath()
  g.fillStyle = `rgba(${WING_FOLD}, ${(alpha * 0.92).toFixed(3)})`
  g.fill()

  // Near/lower wing (pale airy wash with crisp subtle edge)
  g.beginPath()
  g.moveTo(s, 0)
  g.lineTo(-s * 0.62, foldSpan * 0.55)
  g.lineTo(-s * 0.92, botSpan)
  g.closePath()
  g.fillStyle = `rgba(${WING_TOP}, ${(alpha * 0.55).toFixed(3)})`
  g.fill()

  // Delicate folded paper edges
  g.beginPath()
  g.moveTo(s, 0)
  g.lineTo(-s * 0.88, -topSpan)
  g.lineTo(-s * 0.48, -foldSpan * 0.35)
  g.lineTo(-s * 0.92, botSpan)
  g.closePath()
  g.moveTo(s, 0)
  g.lineTo(-s * 0.48, -foldSpan * 0.35)
  g.strokeStyle = `rgba(${EDGE_INK}, ${(alpha * 0.34).toFixed(3)})`
  g.lineWidth = 0.75
  g.lineJoin = 'round'
  g.stroke()

  g.restore()
}

/** Sparse folded pale-blue paper planes gliding smoothly across the page on a gentle breeze. */
export function AmbientField() {
  const ref = useRef<HTMLCanvasElement>(null)
  const reduce = useReducedMotion() ?? false

  useEffect(() => {
    const canvas = ref.current
    const g = canvas?.getContext('2d')
    if (!canvas || !g) return

    let W = 0
    let H = 0
    let colL = 0
    let colR = 0
    let gliders: Glider[] = []

    const measure = () => {
      W = canvas.clientWidth || document.documentElement.clientWidth
      H = canvas.clientHeight || window.innerHeight
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      canvas.width = Math.round(W * dpr)
      canvas.height = Math.round(H * dpr)
      g.setTransform(dpr, 0, 0, dpr, 0, 0)
      const col = document.querySelector('[data-column]')?.getBoundingClientRect()
      colL = col?.left ?? 0
      colR = col?.right ?? W
      if (gliders.length === 0) {
        const count = W < 640 ? 6 : GLIDER_COUNT
        gliders = Array.from({ length: count }, (_, i) => makeGlider(i, W, H, false))
      }
      canvas.dataset.gliders = String(gliders.length)
    }

    const textFade = (x: number) => {
      if (colR - colL >= W - 64) return 0.55
      const pad = 32
      if (x >= colL + pad && x <= colR - pad) return 0.22
      if (x > colL - 70 && x < colL + pad) {
        const t = (x - (colL - 70)) / (pad + 70)
        return 1 - 0.78 * t
      }
      if (x > colR - pad && x < colR + 70) {
        const t = (x - (colR - pad)) / (pad + 70)
        return 0.22 + 0.78 * t
      }
      return 1
    }

    const render = (t: number) => {
      g.clearRect(0, 0, W, H)
      for (const p of gliders) {
        drawGlider(g, p, t, textFade(p.x))
      }
    }

    if (reduce) {
      const still = () => {
        measure()
        render(STILL_T)
      }
      still()
      canvas.dataset.ambient = 'ready'
      window.addEventListener('resize', still)
      return () => window.removeEventListener('resize', still)
    }

    let mx = -1e4
    let my = -1e4
    let lastScroll = window.scrollY
    let scrollBoost = 0

    const onMove = (e: PointerEvent) => {
      mx = e.clientX
      my = e.clientY
    }
    const onLeave = () => {
      mx = my = -1e4
    }
    const onScroll = () => {
      const next = window.scrollY
      scrollBoost = Math.max(-120, Math.min(120, scrollBoost + (next - lastScroll) * 0.25))
      lastScroll = next
    }
    const onClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null
      if (target?.closest('[data-column]')) return
      const spawned: Glider = {
        x: e.clientX,
        y: e.clientY,
        speed: 30 + Math.random() * 18,
        vy: -4 + Math.random() * 10,
        size: 13 + Math.random() * 5,
        depth: 0.75,
        angle: -0.06,
        phase: Math.random() * Math.PI * 2,
        freq: 0.7,
        pushX: 28,
        pushY: -10,
        life: 0.05,
      }
      gliders.push(spawned)
      if (gliders.length > MAX_GLIDERS) gliders.shift()
      canvas.dataset.gliders = String(gliders.length)
    }

    measure()
    render(performance.now() / 1000)
    canvas.dataset.ambient = 'ready'

    let raf = 0
    let last = performance.now()
    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000)
      const t = now / 1000
      last = now
      scrollBoost *= Math.exp(-dt * 4)

      for (let i = 0; i < gliders.length; i++) {
        const p = gliders[i]
        p.life = Math.min(1, p.life + dt * 2.4)

        // Soft breeze deflection near the cursor
        const dx = p.x - mx
        const dy = p.y - my
        const dist2 = dx * dx + dy * dy
        if (dist2 > 1 && dist2 < 19000) {
          const dist = Math.sqrt(dist2)
          const force = (1 - dist / 138) * 52 * dt
          p.pushX += (dx / dist) * force
          p.pushY += (dy / dist) * force
        }
        p.pushX *= Math.exp(-dt * 2.2)
        p.pushY *= Math.exp(-dt * 2.2)

        const swayY = Math.sin(t * p.freq + p.phase) * 9
        const vx = p.speed + p.pushX
        const vy = p.vy + swayY + p.pushY - scrollBoost * (0.2 + p.depth * 0.45)

        p.x += vx * dt
        p.y += vy * dt

        const targetAngle = Math.atan2(vy, Math.max(10, vx))
        p.angle += (targetAngle - p.angle) * Math.min(1, dt * 6)

        const margin = p.size * 3.5
        if (p.x > W + margin) {
          p.x = -margin
          p.y = 40 + seeded(i + Math.floor(t), 7) * Math.max(200, H - 80)
          p.pushX = p.pushY = 0
        } else if (p.y < -margin) {
          p.y = H + margin
        } else if (p.y > H + margin) {
          p.y = -margin
        }
      }

      render(t)
      raf = requestAnimationFrame(frame)
    }

    raf = requestAnimationFrame(frame)
    window.addEventListener('resize', measure)
    window.addEventListener('pointermove', onMove, { passive: true })
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('click', onClick)
    document.documentElement.addEventListener('pointerleave', onLeave)
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('resize', measure)
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('click', onClick)
      document.documentElement.removeEventListener('pointerleave', onLeave)
    }
  }, [reduce])

  return <canvas ref={ref} aria-hidden className="pointer-events-none fixed inset-0 z-0 size-full" />
}
