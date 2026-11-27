'use client'

import { useReducedMotion } from 'motion/react'
import { useEffect, useRef } from 'react'

type Vec3 = [number, number, number]
type Mesh = { vertices: Vec3[]; faces: number[][]; normals: Vec3[] }
type Prism = {
  mesh: Mesh
  x: number
  y: number
  /** depth, 0.45 (far) to 1.3 (near) */
  z: number
  size: number
  rx: number
  ry: number
  rz: number
  wx: number
  wy: number
  wz: number
  baseWx: number
  baseWy: number
  baseWz: number
  /** resting drift velocity */
  bx: number
  by: number
  vx: number
  vy: number
  phase: number
  sway: number
  born: number
  spawned: boolean
}

const COUNT = 18
const MAX_SPAWNED = 12
const AIR_RADIUS = 150
// samehere.dev blues: #4f9fe8 edges, #7ec4ff facets
const EDGE = '79,159,232'
const FACET: Vec3 = [126, 196, 255]

const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
const cross = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const unit = (a: Vec3): Vec3 => {
  const l = Math.hypot(a[0], a[1], a[2]) || 1
  return [a[0] / l, a[1] / l, a[2] / l]
}
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v))

function mesh(vertices: Vec3[], faces: number[][]): Mesh {
  const normals = faces.map((face) => {
    const c = face.reduce<Vec3>(
      (s, i) => [s[0] + vertices[i][0] / face.length, s[1] + vertices[i][1] / face.length, s[2] + vertices[i][2] / face.length],
      [0, 0, 0],
    )
    const n = unit(cross(sub(vertices[face[1]], vertices[face[0]]), sub(vertices[face[2]], vertices[face[0]])))
    return dot(n, c) < 0 ? ([-n[0], -n[1], -n[2]] as Vec3) : n
  })
  return { vertices, faces, normals }
}

const ring = (count: number, radius: number, y: number, offset = 0): Vec3[] =>
  Array.from({ length: count }, (_, i) => {
    const a = offset + (i * Math.PI * 2) / count
    return [Math.cos(a) * radius, y, Math.sin(a) * radius]
  })

const OCTAHEDRON = mesh(
  [[1, 0, 0], [-1, 0, 0], [0, 1.5, 0], [0, -1.5, 0], [0, 0, 1], [0, 0, -1]],
  [[2, 0, 4], [2, 4, 1], [2, 1, 5], [2, 5, 0], [3, 4, 0], [3, 1, 4], [3, 5, 1], [3, 0, 5]],
)
const TETRAHEDRON = mesh(
  ([[1, 1, 1], [1, -1, -1], [-1, 1, -1], [-1, -1, 1]] as Vec3[]).map((v) => v.map((c) => c * 0.82) as Vec3),
  [[0, 1, 2], [0, 3, 1], [0, 2, 3], [1, 3, 2]],
)
// Thin hexagonal plate with bevelled sides.
const PLATE = mesh(
  [...ring(6, 1, 0.13), ...ring(6, 1, -0.13)].map(([x, h, z]) => [x, z, h] as Vec3),
  [[0, 1, 2, 3, 4, 5], [6, 7, 8, 9, 10, 11], ...Array.from({ length: 6 }, (_, i) => [i, (i + 1) % 6, 6 + ((i + 1) % 6), 6 + i])],
)
// Triangular glass prism.
const SHARD = mesh(
  [...ring(3, 0.62, 1.35), ...ring(3, 0.62, -1.35)],
  [[0, 1, 2], [3, 4, 5], [0, 1, 4, 3], [1, 2, 5, 4], [2, 0, 3, 5]],
)
const SHAPES = [OCTAHEDRON, OCTAHEDRON, TETRAHEDRON, PLATE, SHARD]

const LIGHT = unit([-0.45, -0.75, 0.55]) // upper left, toward the viewer
const HALF = unit([LIGHT[0], LIGHT[1], LIGHT[2] + 1])

function mulberry32(seed: number) {
  let a = seed
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Full-viewport glass prisms behind the text. One still frame under reduced motion. */
export function PrismCanvas() {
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
    const measure = () => {
      const col = document.querySelector('[data-column]')?.getBoundingClientRect()
      colL = col?.left ?? W / 2
      colR = col?.right ?? W / 2
    }
    const resize = () => {
      const oldW = W
      W = window.innerWidth
      H = window.innerHeight
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      canvas.width = Math.round(W * dpr)
      canvas.height = Math.round(H * dpr)
      g.setTransform(dpr, 0, 0, dpr, 0, 0)
      measure()
      if (oldW) for (const p of prisms) if (p.x > oldW / 2) p.x += W - oldW
    }

    const marginX = (r: () => number) => {
      if (r() < 0.84 && colL > 60) {
        return r() < 0.5 ? colL * (0.04 + 0.9 * r()) : colR + (W - colR) * (0.06 + 0.9 * r())
      }
      return r() * W
    }

    const makePrism = (r: () => number, x: number, y: number, spawned: boolean): Prism => {
      const z = 0.45 + r() * 0.85
      const wx = (r() - 0.5) * 0.9
      const wy = (r() - 0.5) * 0.9
      const wz = (r() - 0.5) * 0.6
      const bx = (2 + r() * 9) * z
      const by = (8 + r() * 12) * z
      return {
        mesh: SHAPES[Math.floor(r() * SHAPES.length)],
        x,
        y,
        z,
        size: (9 + r() * 12) * (0.55 + z * 0.55),
        rx: r() * 6.28,
        ry: r() * 6.28,
        rz: r() * 6.28,
        wx,
        wy,
        wz,
        baseWx: wx,
        baseWy: wy,
        baseWz: wz,
        bx,
        by,
        vx: bx,
        vy: by,
        phase: r() * 6.28,
        sway: 0.3 + r() * 0.5,
        born: spawned ? performance.now() : -1e9,
        spawned,
      }
    }

    const prisms: Prism[] = []
    resize()
    const rng = mulberry32(20261127)
    for (let i = 0; i < COUNT; i++) {
      const p = makePrism(rng, 0, 0, false)
      p.x = marginX(rng)
      p.y = -20 + rng() * (H + 40)
      prisms.push(p)
    }
    prisms.sort((a, b) => a.z - b.z)
    canvas.dataset.prisms = String(prisms.length)

    // Fade prisms that drift over the text column.
    const dip = (x: number) => {
      const inside = Math.min(x - (colL - 28), colR + 28 - x)
      const t = clamp((inside + 90 * 0.35) / 90, 0, 1)
      return 1 - 0.8 * t * t * (3 - 2 * t)
    }

    const draw = (p: Prism, now: number) => {
      const grow = p.spawned ? clamp((now - p.born) / 700, 0, 1) : 1
      const ease = 1 - (1 - grow) ** 3
      const alpha = (0.5 + (0.5 * (p.z - 0.45)) / 0.85) * dip(p.x) * ease
      if (alpha < 0.01) return
      const size = p.size * (0.35 + 0.65 * ease)
      const [cx, sx, cy, sy, cz, sz] = [Math.cos(p.rx), Math.sin(p.rx), Math.cos(p.ry), Math.sin(p.ry), Math.cos(p.rz), Math.sin(p.rz)]
      const rot = ([x0, y0, z0]: Vec3): Vec3 => {
        const y1 = y0 * cx - z0 * sx
        const z1 = y0 * sx + z0 * cx
        const x2 = x0 * cy + z1 * sy
        const z2 = -x0 * sy + z1 * cy
        return [x2 * cz - y1 * sz, x2 * sz + y1 * cz, z2]
      }
      const pts = p.mesh.vertices.map((v) => {
        const q = rot(v)
        const k = 4 / (4 - q[2])
        return [p.x + q[0] * size * k, p.y + q[1] * size * k, q[2]] as Vec3
      })
      const faces = p.mesh.faces
        .map((face, i) => ({ face, n: rot(p.mesh.normals[i]), depth: face.reduce((s, j) => s + pts[j][2], 0) / face.length }))
        .sort((a, b) => a.depth - b.depth)

      for (const { face, n } of faces) {
        g.beginPath()
        g.moveTo(pts[face[0]][0], pts[face[0]][1])
        for (let j = 1; j < face.length; j++) g.lineTo(pts[face[j]][0], pts[face[j]][1])
        g.closePath()
        if (n[2] <= 0) {
          g.fillStyle = `rgba(${FACET.join(',')},${(0.1 * alpha).toFixed(3)})`
          g.fill()
          g.strokeStyle = `rgba(${EDGE},${(0.12 * alpha).toFixed(3)})`
          g.stroke()
          continue
        }
        const lambert = Math.max(0, dot(n, LIGHT))
        const tint = FACET.map((c) => Math.round(c + (255 - c) * lambert * 0.75)).join(',')
        g.fillStyle = `rgba(${tint},${((0.16 + 0.18 * (1 - lambert) + 0.12 * lambert) * alpha).toFixed(3)})`
        g.fill()
        const spec = Math.max(0, dot(n, HALF)) ** 14
        if (spec > 0.02) {
          g.fillStyle = `rgba(255,255,255,${(spec * 0.95 * alpha).toFixed(3)})`
          g.fill()
        }
        g.strokeStyle = `rgba(${EDGE},${((0.26 + 0.18 * (1 - n[2])) * alpha).toFixed(3)})`
        g.stroke()
      }
    }

    const render = (now: number) => {
      g.clearRect(0, 0, W, H)
      g.lineJoin = 'round'
      g.lineWidth = 0.9
      for (const p of prisms) draw(p, now)
    }

    const onResize = () => {
      resize()
      if (reduce) render(0)
    }
    window.addEventListener('resize', onResize)

    if (reduce) {
      render(0)
      return () => window.removeEventListener('resize', onResize)
    }

    let mx = 0
    let my = 0
    let mvx = 0
    let mvy = 0
    let lastT = 0
    let pointerIn = false
    const onMove = (e: PointerEvent) => {
      const now = performance.now()
      if (lastT) {
        const dt = Math.max(8, now - lastT) / 1000
        mvx += (clamp((e.clientX - mx) / dt, -3000, 3000) - mvx) * 0.35
        mvy += (clamp((e.clientY - my) / dt, -3000, 3000) - mvy) * 0.35
      }
      mx = e.clientX
      my = e.clientY
      lastT = now
      pointerIn = true
    }
    const onLeave = () => {
      pointerIn = false
    }

    let scrollDelta = 0
    let lastScroll = window.scrollY
    const onScroll = () => {
      scrollDelta += window.scrollY - lastScroll
      lastScroll = window.scrollY
    }

    // Clicking open margin drops a new prism.
    const onDown = (e: PointerEvent) => {
      if (e.button !== 0 || (e.target instanceof Element && e.target.closest('a,button,input,textarea'))) return
      if (e.clientX > colL - 16 && e.clientX < colR + 16) return
      const p = makePrism(Math.random, e.clientX, e.clientY, true)
      p.z = Math.max(p.z, 0.9)
      p.size = (13 + Math.random() * 8) * (0.55 + p.z * 0.55)
      p.baseWx = p.wx * 1.4
      p.baseWy = p.wy * 1.4
      p.vx = (Math.random() - 0.5) * 60
      p.vy = -26
      p.bx = (e.clientX < colL ? -1 : 1) * (4 + Math.random() * 8)
      p.by = 11 + Math.random() * 8
      prisms.push(p)
      const spawned = prisms.filter((q) => q.spawned)
      if (spawned.length > MAX_SPAWNED) prisms.splice(prisms.indexOf(spawned[0]), 1)
      canvas.dataset.prisms = String(prisms.length)
    }

    const step = (dt: number, now: number) => {
      const t = now / 1000
      const relax = Math.min(1, dt * 1.25)
      for (const p of prisms) {
        if (pointerIn) {
          const dx = p.x - mx
          const dy = p.y - my
          const d = Math.hypot(dx, dy)
          if (d < AIR_RADIUS && d > 0.1) {
            const f = (1 - d / AIR_RADIUS) ** 2 * dt * 4
            p.vx += ((dx / d) * 150 + mvx * 0.55) * f
            p.vy += ((dy / d) * 150 + mvy * 0.55) * f
            p.wz += mvx * 0.0012 * f
            p.wx += mvy * 0.0012 * f
          }
        }
        p.vx += (p.bx - p.vx) * relax
        p.vy += (p.by - p.vy) * relax
        p.wx += (p.baseWx - p.wx) * relax * 0.6
        p.wy += (p.baseWy - p.wy) * relax * 0.6
        p.wz += (p.baseWz - p.wz) * relax * 0.6
        p.x += (p.vx + Math.sin(t * p.sway + p.phase) * 7 * p.z) * dt
        p.y += p.vy * dt - scrollDelta * (0.1 + 0.32 * p.z)
        p.rx += p.wx * dt
        p.ry += p.wy * dt
        p.rz += p.wz * dt
        if (p.y > H + 50) {
          p.y = -40
          p.x = marginX(Math.random)
        } else if (p.y < -60) {
          p.y = H + 40
          p.x = marginX(Math.random)
        }
        if (p.x > W + 50) p.x = -40
        else if (p.x < -50) p.x = W + 40
      }
      mvx *= Math.exp(-dt * 6)
      mvy *= Math.exp(-dt * 6)
      scrollDelta = 0
    }

    let raf = 0
    let last = performance.now()
    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now
      step(dt, now)
      render(now)
      raf = requestAnimationFrame(frame)
    }
    raf = requestAnimationFrame(frame)

    window.addEventListener('pointermove', onMove, { passive: true })
    window.addEventListener('pointerdown', onDown)
    document.documentElement.addEventListener('pointerleave', onLeave)
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('resize', onResize)
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerdown', onDown)
      document.documentElement.removeEventListener('pointerleave', onLeave)
      window.removeEventListener('scroll', onScroll)
    }
  }, [reduce])

  return <canvas ref={ref} aria-hidden className="pointer-events-none fixed inset-0 z-0 size-full" />
}
