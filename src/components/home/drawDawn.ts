interface DawnFrame {
  rider: number
  board: number
  t: number
  touch: { u: number, v: number, age: number } | null
}

const rays = [
  [-2.7, 0.32], [-1.62, 0.17], [-0.83, 0.24], [-0.51, 0.08], [0.3, 0.1],
  [0.89, 0.23], [1.29, 0.12], [2.12, 0.34], [2.95, 0.11], [3.58, 0.65],
] as const

// Keep the clouds and stars stable as the scene moves.
function seed(i: number) {
  const n = Math.sin(i * 127.1 + 311.7) * 43758.5453
  return n - Math.floor(n)
}

// Paint at the native pixel-art resolution and return the board's contact point and tilt.
export function drawDawn(ctx: CanvasRenderingContext2D, { rider, board, t, touch }: DawnFrame) {
  const { sin, cos, abs, sqrt, min, max, floor, round, atan } = Math
  const { width: cols, height: rows } = ctx.canvas
  const pulse = touch ? sin(Math.PI * touch.age) : 0

  function bar(color: string | CanvasGradient, x: number, y: number, width = 1, height = 1) {
    ctx.fillStyle = color
    ctx.fillRect(round(x), round(y), round(width), round(height))
  }

  function glow(color: string, x: number, y: number, rx: number, ry: number) {
    ctx.save()
    ctx.translate(x, y)
    ctx.scale(rx, ry)
    const light = ctx.createRadialGradient(0, 0, 0, 0, 0, 1)
    light.addColorStop(0, color)
    light.addColorStop(1, 'transparent')
    ctx.fillStyle = light
    ctx.fillRect(-1, -1, 2, 2)
    ctx.restore()
  }

  const compact = cols < 270
  const sun = round(max(39, cols * 0.203))
  const radius = compact ? 19 : 23
  const sky = ctx.createLinearGradient(0, 0, 0, 62)
  sky.addColorStop(0, '#16255500')
  sky.addColorStop(0.33, '#253b85')
  sky.addColorStop(0.62, '#9d73c7')
  sky.addColorStop(0.84, '#ffadb1')
  sky.addColorStop(1, '#ffdaae')
  bar(sky, 0, 0, cols, rows)
  glow('#ff758aac', sun, 42, cols * 0.61, 43)
  glow('#ffad52', sun, 43, 115, 39)
  glow('#ffe281', sun, 40, 54 + pulse * 10, 34)

  // Light slips between the distant cloud tops.
  for (const [slope, span] of rays) {
    for (let d = 8; d < 42; d++) {
      ctx.globalAlpha = 0.21 * (1 - d / 42)
      bar('#fff3bc', sun + d * slope, 42 - d, d * span)
    }
  }
  ctx.globalAlpha = 1
  for (let i = 0; i < cols / 10; i++) {
    const x = seed(i) * cols, y = 5 + seed(i + 213) * 22
    ctx.globalAlpha = 0.45 + 0.39 * sin(1.6 * t + i * 6.7)
    if (i % 5 === 1) {
      bar('#fdbfd0', x - 1, y, 3)
      bar('#fdbfd0', x, y - 1, 1, 3)
    }
    bar('#fff7e7', x, y)
  }
  ctx.globalAlpha = 1

  const disc = ['#fffce2', '#fff9bd', '#ffed95', '#ffdb79', '#ffbd6f']
  for (let i = -radius; i <= radius; i++) {
    const dx = floor(sqrt((radius + 0.38) ** 2 - i * i))
    const color = disc[floor((i + radius) / (radius * 2 + 1) * disc.length)]!
    bar('#fff9b6', sun - dx, 36 + i, 2 * dx + 1)
    if (dx > 1) bar(color, sun - dx + 1, 36 + i, 2 * dx - 1)
  }

  // Strands of pink cirrus cross the face of the sun.
  for (let i = 0; i < cols / 18; i++) {
    const x = (seed(i + 40) * (cols + 50) + t * 1.7) % (cols + 50) - 25
    const y = 30 + seed(i + 185) * 15
    const length = 11 + seed(i + 302) * 27
    const near = abs(sun - x) < radius + 24
    bar(near ? '#ffcd85' : '#f698b4', x - length * 0.5, y, length)
    bar(near ? '#fff6b8' : '#ffd4bd', x - length * 0.4, y - 1, length * 0.47)
    bar(near ? '#ffad73' : '#e98ab4', x + length * 0.33, y + 2, length * 0.28)
  }

  // A shallow V with a slight delay between each bird's wingbeats.
  const lead = sun - 12 + 8 * sin(t * 0.29)
  for (let i = 0; i < (compact ? 5 : 7); i++) {
    const index = Math.ceil(i / 2)
    const side = i % 2 ? -1 : 1
    const x = round(lead + index * (compact ? 9 : 12))
    const y = round(24 + index * side * 4 + 2 * sin(t * 0.47 + i * 0.17))
    const flap = round(1.6 * sin(t * 3.9 - i * 1.65))
    const ink = '#63365c'
    bar(ink, x - 1, y, 3)
    for (const wing of [-1, 1]) {
      bar(ink, x - 1 + 2 * wing, y + round(0.6 * flap), 2)
      bar(ink, x - 1 + 4 * wing, y + flap, 2)
    }
  }

  const span = board * 0.71
  const y = 50 + 2.8 * sin(t * 1.35) - pulse * 1.2
  const slope = 0.073 * cos(t * 1.16)
  function crest(x: number) {
    const dx = x - rider
    return y + slope * dx + 5 * (dx / span) ** 2
  }

  // Build each bank from overlapping lobes, then shape the shadows with
  // a different silhouette. This leaves broad surfaces between the folds.
  const edge = new Float32Array(cols)
  const shade = new Float32Array(cols)
  function bank(
    id: number, size: number, speed: number,
    height: (x: number) => number, palette: [string, string, string, string],
  ) {
    edge.fill(rows)
    shade.fill(rows)
    const offset = round(t * speed)
    function lobe(profile: Float32Array, cx: number, cy: number, r: number) {
      for (let x = max(0, cx - r); x < min(cols, cx + r + 1); x++) {
        const rise = sqrt((r + 0.22) ** 2 - (x - cx) ** 2)
        profile[x] = min(profile[x]!, cy - rise)
      }
    }
    for (let k = -floor(offset / size) - 3; k * size + offset < cols + size * 3; k++) {
      const n = k + id * 317
      const x = k * size + offset
      const r = round(size * (0.70 + seed(n) * 0.51))
      const h = size * (0.28 - seed(n + 211) * 0.55)
      lobe(edge, x, h, r)
      lobe(edge, x - round(0.85 * r), h - r * 0.47, round(0.48 * r))
      lobe(edge, x + round(0.75 * r), h - r * 0.46, round(0.48 * r))
      lobe(shade, x + round(r * 0.27), h + r * 0.23, round(r * 0.82))
      lobe(shade, x - round(0.44 * r), h + r * 0.12, round(r * 0.58))
    }
    for (let x = 0; x < cols; x++) {
      const u = x - offset
      const base = height(x)
      const weight = id === 3 ? 1 / (1 + ((x - rider) / (span * 0.81)) ** 8) : 0
      const y = round((base + edge[x]!) * (1 - weight) + crest(x) * weight)
      const lit = round(1 + 0.85 * cos(u * 0.24) + 0.58 * sin(u * 0.65))
      const turn = max(y + 3, round((base + shade[x]!) * (1 - weight) + (y + 6) * weight))
      const lip = max(1, lit)
      bar(palette[0], x, y, 1, lip)
      bar(palette[1], x, y + lip, 1, turn - y - lip)
      bar(palette[2], x, turn, 1, 4)
      bar(palette[3], x, turn + 4, 1, rows - turn - 4)
    }
  }
  function valley(x: number) {
    return 1 / (1 + ((x - sun) / (compact ? 31 : 43)) ** 4)
  }
  bank(1, 9, 1.8, x => 49 + 8 * valley(x) + 2 * sin(0.07 * x), ['#fffac9', '#ffda91', '#ffab87', '#ed89a1'])
  bank(2, 17, 3.8, x => 59 + 12 * valley(x) + 6 * cos(x * 0.042 + 4), ['#fffedb', '#ffdeb9', '#ffacac', '#cb83ba'])
  glow('#ffb65566', sun, 49, 53, 14)

  // Carve a soft, broad landing into the sunlit bank beneath the board.
  bank(3, 14, 7.3, x => 72 + 4 * sin(x * 0.067 - t * 0.32), ['#fffdf2', '#ffe2d6', '#f4bcdc', '#b4a1ed'])
  bank(4, 13, 10.4, x => 79 + 4 * cos(x * 0.06 - t * 0.41), ['#ffefdf', '#ffced2', '#cda7e1', '#8993e4'])
  bank(5, 18, 14.4, x => 95 + 6 * sin(x * 0.038 - t * 0.6), ['#d6dfff', '#a4bcff', '#8499ec', '#4759ac'])

  for (let i = 0; i < 21; i++) {
    const age = (t * 0.93 + seed(i)) % 1
    const x = rider + board * (0.24 + age * (0.29 + 0.23 * seed(i + 31)))
    const v = y + age * 8 - 4 * age * (1 - age) * (3 + 10 * seed(i + 61) + pulse * 8)
    const r = round((1 - age) * 3)
    bar('#fffdec', x - r, v, r * 2 + 1, r + 1)
    if (r > 0) {
      bar('#fffdec', x - r + 1, v - 1, r * 2 - 1)
      bar('#ffd6d5', x - r, v + r, r * 2)
    }
  }

  if (touch) {
    const { age } = touch
    ctx.save()
    const px = touch.u * cols, py = touch.v * rows
    ctx.globalCompositeOperation = 'screen'
    glow(`rgba(181,224,255,${pulse * 0.46})`, px, py, 35, 18)
    for (let i = 0; i < 13; i++) {
      const u = px + (seed(i) - 0.5) * (8 + 68 * age)
      const v = py - (8 + seed(65 + i) * 20) * Math.sin(age * 2.45)
      ctx.globalAlpha = Math.min(1, pulse * 1.8)
      if (i % 3 === 1) {
        bar('#8edefe', u - 1, v, 3)
        bar('#8edefe', u, v - 1, 1, 3)
      }
      bar('#ffffd9', u, v)
    }
    ctx.restore()
  }
  return { y, angle: atan(slope) }
}
