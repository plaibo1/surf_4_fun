import { drawDawn } from './drawDawn'

const rows = 100
const framesPerSecond = 40
const touchDuration = 1.45

// Keep the landscape pixelated while the board moves in CSS pixels.
export function mountDawn(canvas: HTMLCanvasElement, rider: HTMLElement, paused: boolean) {
  const layer = document.createElement('canvas')
  layer.height = rows
  const pixels = layer.getContext('2d')
  const output = canvas.getContext('2d')

  let width = 0
  let height = 0
  let board = 0
  let frame = 0
  let last = 0
  let time = 0
  let visible = false
  let destroyed = false
  let touch: { u: number, v: number, start: number } | null = null

  function paint() {
    if (!width || !height || !pixels || !output) return
    const size = height / rows
    // On laptops the favorites row shares the top of the sky with the surfer.
    const center = width < 650 ? 0.69 : width <= 950 ? 0.77 : width < 1600 ? 0.875 : 0.83
    const x = width * (center + 0.028 * Math.sin(0.78 * time - 0.8))
    if (touch && time - touch.start >= touchDuration) touch = null

    pixels.clearRect(0, 0, layer.width, rows)
    const { y, angle } = drawDawn(pixels, {
      rider: x / size,
      board: board / size,
      t: time,
      touch: touch && { u: touch.u, v: touch.v, age: (time - touch.start) / touchDuration },
    })
    output.clearRect(0, 0, width, height)
    output.drawImage(layer, 0, 0, layer.width * size, height)

    rider.style.transform = `translate3d(${x}px, ${y * size}px, 0) translate(-50%, -95%) rotate(${angle}rad)`
    rider.style.setProperty('--lean', `${-0.48 * angle}rad`)
  }

  function tick(now: number) {
    const elapsed = now - last
    if (elapsed >= 1000 / framesPerSecond - 1) {
      time += Math.min(elapsed, 100) / 1000
      last = now
      paint()
    }
    frame = requestAnimationFrame(tick)
  }

  function schedule() {
    cancelAnimationFrame(frame)
    if (visible && !paused && !destroyed && !document.hidden && pixels && output) {
      last = performance.now()
      frame = requestAnimationFrame(tick)
    }
  }

  const size = new ResizeObserver(() => {
    width = canvas.clientWidth
    height = canvas.clientHeight
    board = Math.max(1, rider.offsetWidth)
    if (!width || !height || !output) return
    layer.width = Math.ceil(width / (height / rows))
    const density = Math.min(window.devicePixelRatio, 2, 3200 / width)
    canvas.width = Math.round(width * density)
    canvas.height = Math.round(height * density)
    output.setTransform(canvas.width / width, 0, 0, canvas.height / height, 0, 0)
    output.imageSmoothingEnabled = false
    paint()
  })
  const visibility = new IntersectionObserver(([entry]) => {
    visible = entry?.isIntersecting ?? false
    schedule()
  })
  size.observe(canvas)
  size.observe(rider)
  visibility.observe(canvas)
  document.addEventListener('visibilitychange', schedule)

  return {
    touch(u: number, v: number) {
      if (!paused) touch = { u, v, start: time }
    },
    setPaused(value: boolean) {
      paused = value
      schedule()
    },
    destroy() {
      destroyed = true
      size.disconnect()
      visibility.disconnect()
      document.removeEventListener('visibilitychange', schedule)
      cancelAnimationFrame(frame)
    },
  }
}
