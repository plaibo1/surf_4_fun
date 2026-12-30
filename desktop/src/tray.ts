import { app, Menu, nativeImage, Tray } from 'electron'
import { join } from 'node:path'
import type { MicState, RoomStatus } from '../../src/desktop-contract'

const labels: Record<MicState, string> = {
  live: 'Микрофон включён',
  muted: 'Микрофон выключен',
  deafened: 'Тотальный мут',
  checking: 'Проверка микрофона',
  waiting: 'Микрофон недоступен',
}

export function createTray(actions: {
  show(): void
  toggleMic(): void
  toggleOverlay(): void
  settings(): void
  updates(): void
}) {
  const size = process.platform === 'darwin' ? 18 : 24
  function icon(state: MicState) {
    return nativeImage.createFromPath(join(__dirname, '../assets', state + '.png')).resize({ width: size })
  }

  const tray = new Tray(icon('waiting'))
  if (process.platform !== 'darwin') tray.on('click', actions.show)

  function update(room: RoomStatus, overlayEnabled: boolean, pushToTalk: boolean) {
    const { state, connected } = room
    const status = connected ? labels[state] : 'Вне комнаты'
    const canMute = !pushToTalk && connected && (state === 'live' || state === 'muted')
    tray.setImage(icon(state))
    tray.setToolTip('Surf 4 Fun — ' + status)
    tray.setContextMenu(Menu.buildFromTemplate([
      { label: 'Открыть Surf 4 Fun', click: actions.show },
      { label: canMute ? (state === 'live' ? 'Выключить микрофон' : 'Включить микрофон') : status,
        enabled: canMute, click: actions.toggleMic },
      { label: 'Показывать оверлей', type: 'checkbox', checked: overlayEnabled, click: actions.toggleOverlay },
      { type: 'separator' },
      { label: 'Настройки', click: actions.settings },
      { label: 'Проверить обновления', click: actions.updates },
      { type: 'separator' },
      { label: 'Выйти из приложения', click: () => app.quit() },
    ]))
  }
  return { update, destroy: () => tray.destroy() }
}
