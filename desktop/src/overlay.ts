import { BrowserWindow, screen } from 'electron'
import { join } from 'node:path'
import type { DesktopSettings, RoomStatus } from '../../src/desktop-contract'

function boundsFor(settings: DesktopSettings, width: number, height: number): Electron.Rectangle {
  const display = screen.getAllDisplays().find(item => item.id === settings.displayId) ?? screen.getPrimaryDisplay()
  const area = display.workArea
  const position = settings.overlayPosition
  const x = area.width - width
  const y = area.height - height
  // The window includes 7px for the shadow. Leave 16px to the visible edge.
  const offsetX = position === 'custom' ? x * settings.overlayX :
    position.endsWith('left') ? 9 : position.endsWith('right') ? x - 9 : x / 2
  const offsetY = position === 'custom' ? y * settings.overlayY :
    position.startsWith('top') ? 9 : position.startsWith('bottom') ? y - 9 : y / 2
  return { x: area.x + Math.round(offsetX), y: area.y + Math.round(offsetY), width, height }
}

function movedPosition(bounds: Electron.Rectangle): Partial<DesktopSettings> {
  const { id, workArea } = screen.getDisplayMatching(bounds)
  const fraction = (offset: number, space: number) => Math.min(1, Math.max(0, offset / Math.max(1, space)))
  return {
    displayId: id,
    overlayPosition: 'custom',
    overlayX: fraction(bounds.x - workArea.x, workArea.width - bounds.width),
    overlayY: fraction(bounds.y - workArea.y, workArea.height - bounds.height),
  }
}

export function createOverlay(save: (patch: Partial<DesktopSettings>) => void) {
  let settings: DesktopSettings
  let room: RoomStatus = { connected: false, state: 'waiting' }
  let panel: BrowserWindow | undefined
  let revision = 0
  let ready = false
  let moving = false
  let dragging = false
  let finishDrag: NodeJS.Timeout | undefined
  let previewTimer: NodeJS.Timeout | undefined
  let statusTimer: NodeJS.Timeout | undefined

  function createPanel() {
    const win = new BrowserWindow({
      show: false, frame: false, transparent: true, hasShadow: false,
      skipTaskbar: true, focusable: false, resizable: false, fullscreenable: false,
      webPreferences: { preload: join(__dirname, 'overlay-preload.js'), sandbox: true },
    })
    panel = win
    win.setIgnoreMouseEvents(true)
    win.setAlwaysOnTop(true, 'pop-up-menu')
    if (process.platform === 'darwin') win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true })
    win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
    win.webContents.on('will-navigate', event => event.preventDefault())
    // Fit the actual caption on this OS, including when a user drags it to an edge.
    win.webContents.ipc.on('overlay:layout', (event, id, width, height) => {
      if (event.senderFrame !== win.webContents.mainFrame || id !== revision || dragging) return
      if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1 || width > 400 || height > 128) return
      win.setBounds(boundsFor(settings, width + 14, height + 14))
      if (!win.isVisible()) win.showInactive()
    })
    win.on('will-move', () => { dragging = moving })
    win.on('moved', () => {
      if (!dragging) return
      // macOS also emits "moved" during a drag.
      clearTimeout(finishDrag)
      finishDrag = setTimeout(() => {
        const patch = movedPosition(win.getBounds())
        stopPreview()
        save(patch)
      }, process.platform === 'darwin' ? 450 : 0)
    })
    win.once('closed', () => {
      clearTimeout(finishDrag)
      ready = dragging = false
      panel = undefined
    })
    win.loadFile(join(__dirname, '../ui/overlay.html')).then(() => {
      if (win.isDestroyed()) return
      ready = true
      render()
    }).catch(() => { if (!win.isDestroyed()) win.destroy() })
  }

  function render() {
    revision++
    const muted = room.state === 'muted' || room.state === 'deafened'
    const visible = settings.overlayEnabled && room.connected &&
      (settings.overlayMode === 'always' || (settings.overlayMode === 'muted' ? muted : !!statusTimer))
    if (!previewTimer && !visible) return panel?.hide()
    if (!panel) return createPanel()
    if (!ready || dragging) return
    panel.setIgnoreMouseEvents(!moving)
    panel.webContents.send('overlay:state', {
      revision,
      state: room.connected ? room.state : 'muted',
      style: settings.overlayStyle,
      size: settings.overlaySize,
      opacity: moving ? 1 : settings.overlayOpacity / 100,
      moving,
    })
  }

  function stopPreview() {
    clearTimeout(finishDrag)
    clearTimeout(previewTimer)
    previewTimer = undefined
    moving = dragging = false
    render()
  }

  function preview(move: boolean) {
    if (dragging) return
    clearTimeout(previewTimer)
    moving = move
    previewTimer = setTimeout(stopPreview, move ? 15000 : 3000)
    render()
  }

  return {
    update(next: DesktopSettings, status: RoomStatus) {
      const changed = room.connected && status.connected && room.state !== status.state
      const leaving = room.connected && !status.connected
      const disabled = settings?.overlayEnabled && !next.overlayEnabled
      room = status
      settings = next
      if (changed || !room.connected || !next.overlayEnabled || next.overlayMode !== 'temporary') {
        clearTimeout(statusTimer)
        statusTimer = undefined
        if (changed && next.overlayEnabled && next.overlayMode === 'temporary') {
          statusTimer = setTimeout(() => {
            statusTimer = undefined
            render()
          }, 3000)
        }
      }
      if (leaving || disabled) stopPreview()
      else render()
    },
    preview: () => preview(false),
    move: () => preview(true),
    destroy() {
      clearTimeout(statusTimer)
      clearTimeout(previewTimer)
      clearTimeout(finishDrag)
      panel?.destroy()
    },
  }
}
