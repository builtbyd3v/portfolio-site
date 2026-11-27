'use client'

import { useReducedMotion } from 'motion/react'
import { useEffect, useRef } from 'react'

// samehere.dev blues: #4f9fe8 threads, #7ec4ff water tint
const THREAD = [79, 159, 232] as const
const TINT = '126,196,255'
const STEP = 6
const THREADS = 5
/** The erase mask reaches full strength this far inside the column, before the text starts. */
const INSET = 16
const STILL_T = 40
/** Thread opacity ceiling. Threads draw opaque on a layer that composites once at this alpha, so crossings never stack. */
const PEAK = 0.16

type Contour = {
  /** resting height as a fraction of the viewport */
  base: number
  amp: number
  k1: number
  k2: number
  w1: number
  w2: number
  /** twist frequency: where threads cross, the ribbon narrows */
  k3: number
  w3: number
  spread: number
  phase: number
  alpha: number
}

const CONTOURS: readonly Contour[] = [
  { base: 0.14, amp: 34, k1: 0.0094, k2: 0.0187, w1: 0.07, w2: 0.045, k3: 0.0118, w3: 0.05, spread: 11, phase: 0.4, alpha: 0.15 },
  { base: 0.33, amp: 46, k1: 0.0078, k2: 0.0163, w1: 0.055, w2: 0.06, k3: 0.0096, w3: 0.04, spread: 14, phase: 2.1, alpha: 0.12 },
  { base: 0.53, amp: 30, k1: 0.0106, k2: 0.0211, w1: 0.08, w2: 0.035, k3: 0.0131, w3: 0.06, spread: 10, phase: 3.7, alpha: 0.16 },
  { base: 0.72, amp: 42, k1: 0.0085, k2: 0.0174, w1: 0.06, w2: 0.05, k3: 0.0104, w3: 0.045, spread: 13, phase: 5.2, alpha: 0.12 },
  { base: 0.9, amp: 28, k1: 0.0099, k2: 0.0196, w1: 0.075, w2: 0.04, k3: 0.0122, w3: 0.055, spread: 10, phase: 1.3, alpha: 0.14 },
]

/** Soft light pools, three per margin, as fractions of the margin width and the viewport height. */
const POOLS = [
  { u: 0.42, v: 0.22, r: 260, phase: 0.2 },
  { u: 0.58, v: 0.58, r: 320, phase: 2.4 },
  { u: 0.36, v: 0.9, r: 240, phase: 4.1 },
] as const

type Spring = { x: number; v: number }

// Semi-implicit Euler, slightly underdamped so a bent thread settles like silk.
function stepSpring(s: Spring, target: number, dt: number, stiffness = 46, damping = 11) {
  s.v += ((target - s.x) * stiffness - s.v * damping) * dt
  s.x += s.v * dt
}

/** Fine silk contour lines and a faint water tint in the side margins. Erased over the reading column. */
export function AmbientField() {
  const ref = useRef<HTMLCanvasElement>(null)
  const reduce = useReducedMotion() ?? false

  useEffect(() => {
    const canvas = ref.current
    const g = canvas?.getContext('2d')
    const layer = document.createElement('canvas')
    const lg = layer.getContext('2d')
    if (!canvas || !g || !lg) return

    let W = 0
    let H = 0
    let colL = 0
    let colR = 0
    let active = false
    let ys = new Float32Array(0)
    let twist = new Float32Array(0)
    let raf = 0
    let last = performance.now()
    const resize = () => {
      W = canvas.clientWidth || document.documentElement.clientWidth
      H = canvas.clientHeight || window.innerHeight
      const col = document.querySelector('[data-column]')?.getBoundingClientRect()
      colL = col?.left ?? 0
      colR = col?.right ?? W
      active = colL >= 48
      if (!active) {
        if (raf) {
          cancelAnimationFrame(raf)
          raf = 0
        }
        layer.width = canvas.width = 0
        layer.height = canvas.height = 0
        return
      }
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      layer.width = canvas.width = Math.round(W * dpr)
      layer.height = canvas.height = Math.round(H * dpr)
      g.setTransform(dpr, 0, 0, dpr, 0, 0)
      lg.setTransform(dpr, 0, 0, dpr, 0, 0)
      const points = Math.ceil(W / STEP) + 2
      if (ys.length < points) {
        ys = new Float32Array(points)
        twist = new Float32Array(points)
      }
    }

    const px: Spring = { x: -1e4, v: 0 }
    const py: Spring = { x: -1e4, v: 0 }
    const pull: Spring = { x: 0, v: 0 }
    const scroll: Spring = { x: 0, v: 0 }

    const stroke = (c: Contour, t: number, from: number, to: number, breathe: number) => {
      const drift = scroll.x * 0.0016
      const baseY = c.base * H
      let n = 0
      for (let x = from; x <= to + STEP; x += STEP, n++) {
        const main =
          baseY +
          c.amp * Math.sin(x * c.k1 + t * c.w1 + c.phase + drift) +
          c.amp * 0.45 * Math.sin(x * c.k2 - t * c.w2 + c.phase * 1.7 - drift * 0.6)
        // A finger drawn through silk: threads bow away from the pointer and spring back.
        const dx = x - px.x
        const dy = main - py.x
        const reach = Math.exp(-(dx * dx) / 39200 - (dy * dy) / 24200)
        ys[n] = main + 44 * pull.x * reach * (dy / (Math.abs(dy) + 24))
        twist[n] = Math.sin(x * c.k3 + t * c.w3 + c.phase * 2.3)
      }
      // Opaque on the layer; a lighter mix toward white reads as a fainter thread once composited.
      const strength = Math.min(1, (c.alpha * breathe) / PEAK)
      lg.strokeStyle = `rgb(${THREAD.map((v) => Math.round(255 - (255 - v) * strength)).join(',')})`
      lg.beginPath()
      for (let j = 0; j < THREADS; j++) {
        const lane = j - (THREADS - 1) / 2
        for (let i = 0, x = from; i < n; i++, x += STEP) {
          const y = ys[i] + lane * c.spread * twist[i]
          if (i) lg.lineTo(x, y)
          else lg.moveTo(x, y)
        }
      }
      lg.stroke()
    }

    const render = (t: number) => {
      if (!active) return // no margin to fill on narrow screens
      g.globalCompositeOperation = 'source-over'
      g.clearRect(0, 0, W, H)

      const fade = Math.min(140, colL * 0.6)
      const sides: [number, number][] = [
        [0, colL + INSET],
        [colR - INSET, W],
      ]

      // Water tint first, so the threads sit on top of it.
      for (const [from, to] of sides) {
        const width = to - from
        for (const pool of POOLS) {
          const cx = from + width * (pool.u + 0.12 * Math.sin(t * 0.031 + pool.phase))
          const cy = H * pool.v + 46 * Math.cos(t * 0.024 + pool.phase * 1.3) - scroll.x * 0.04
          const glow = 0.07 + 0.02 * Math.sin(t * 0.21 + pool.phase)
          const grad = g.createRadialGradient(cx, cy, 0, cx, cy, pool.r)
          grad.addColorStop(0, `rgba(${TINT},${glow.toFixed(3)})`)
          grad.addColorStop(0.55, `rgba(${TINT},${(glow * 0.4).toFixed(3)})`)
          grad.addColorStop(1, `rgba(${TINT},0)`)
          g.fillStyle = grad
          g.fillRect(cx - pool.r, cy - pool.r, pool.r * 2, pool.r * 2)
        }
      }

      lg.clearRect(0, 0, W, H)
      lg.lineWidth = 0.8
      lg.lineJoin = 'round'
      for (const c of CONTOURS) {
        const breathe = 0.78 + 0.22 * Math.sin(t * 0.23 + c.phase)
        for (const [from, to] of sides) stroke(c, t, from, to, breathe)
      }
      g.globalAlpha = PEAK
      g.drawImage(layer, 0, 0, W, H)
      g.globalAlpha = 1

      // Erase toward the column so the text always sits on pure white.
      const stop = (x: number) => Math.min(1, Math.max(0, x / W))
      const mask = g.createLinearGradient(0, 0, W, 0)
      mask.addColorStop(stop(colL - fade), 'rgba(0,0,0,0)')
      mask.addColorStop(stop(colL + INSET), 'rgba(0,0,0,1)')
      mask.addColorStop(stop(colR - INSET), 'rgba(0,0,0,1)')
      mask.addColorStop(stop(colR + fade), 'rgba(0,0,0,0)')
      g.globalCompositeOperation = 'destination-out'
      g.fillStyle = mask
      g.fillRect(0, 0, W, H)
      g.globalCompositeOperation = 'source-over'
    }

    if (reduce) {
      const still = () => {
        resize()
        render(STILL_T)
      }
      still()
      canvas.dataset.ambient = 'ready'
      window.addEventListener('resize', still)
      return () => window.removeEventListener('resize', still)
    }

    let pointerIn = false
    let tx = 0
    let ty = 0
    const onMove = (e: PointerEvent) => {
      tx = e.clientX
      ty = e.clientY
      if (!pointerIn) {
        // Start the spring at the pointer so threads bend locally, not from across the screen.
        px.x = tx
        py.x = ty
        px.v = py.v = 0
      }
      pointerIn = true
    }
    const onLeave = () => {
      pointerIn = false
    }

    const frame = (now: number) => {
      if (!active) {
        raf = 0
        return
      }
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now
      stepSpring(px, tx, dt)
      stepSpring(py, ty, dt)
      stepSpring(pull, pointerIn ? 1 : 0, dt, 18, 7)
      stepSpring(scroll, window.scrollY, dt, 20, 9)
      render(now / 1000)
      raf = requestAnimationFrame(frame)
    }
    const onResize = () => {
      resize()
      if (active) {
        render(performance.now() / 1000)
        if (!raf) {
          last = performance.now()
          raf = requestAnimationFrame(frame)
        }
      }
    }
    onResize()
    canvas.dataset.ambient = 'ready'

    window.addEventListener('resize', onResize)
    window.addEventListener('pointermove', onMove, { passive: true })
    document.documentElement.addEventListener('pointerleave', onLeave)
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('resize', onResize)
      window.removeEventListener('pointermove', onMove)
      document.documentElement.removeEventListener('pointerleave', onLeave)
    }
  }, [reduce])

  return <canvas ref={ref} aria-hidden className="pointer-events-none fixed inset-0 z-0 size-full" />
}
