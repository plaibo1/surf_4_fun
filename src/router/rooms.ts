import type { RouteLocationNormalized } from 'vue-router'
import roomLimits from '../../server/roomLimits.json'

export function normalizeRoom(value: string) {
  return value.trim().toLowerCase()
}

export function roomError(id: string) {
  if (!id) return 'Укажи название комнаты.'
  if (id.length > roomLimits.maxRoomIdLength) {
    return `В названии комнаты должно быть не больше ${roomLimits.maxRoomIdLength} символов.`
  }
  if (/\p{Cc}/u.test(id)) return 'Убери управляющие символы из названия комнаты.'
}

// Browsers remove "." and ".." path segments, even when percent-encoded.
// Escape those names and the escape prefix itself. Vue Router encodes the rest.
export function roomLocation(id: string) {
  const roomId = id === '.' || id === '..' || id.startsWith('~') ? '~' + id : id
  return { name: 'room', params: { roomId } }
}

export function roomFromParam(param: string) {
  return normalizeRoom(param.replace(/^~(?=~|\.{1,2}$)/, ''))
}

export function redirectRoom(to: RouteLocationNormalized) {
  if (to.name !== 'home' && to.name !== 'room') return
  const { room: legacy, ...query } = to.query
  if (to.name === 'home' && legacy === undefined) return
  const param = to.params.roomId
  const id = typeof param === 'string'
    ? roomFromParam(param)
    : normalizeRoom((Array.isArray(legacy) ? legacy[0] : legacy) ?? '')
  if (roomError(id)) return { name: 'home', query, hash: to.hash, replace: true }
  const target = roomLocation(id)
  if (legacy !== undefined || param !== target.params.roomId) {
    return { ...target, query, hash: to.hash, replace: true }
  }
}

// Extract just the room name. Pasting an invitation never changes the server.
export function invitationId(value: string) {
  const absolute = /^https?:\/\//i.test(value)
  const relative = /^\/?\?|^\/room(?:\/|$)/i.test(value)
  const bareHost = /^(?:localhost|[^/\s]+\.\w+)(?::\d+)?\//i.test(value)
  if (!absolute && !relative && !bareHost) return null
  try {
    const url = new URL(bareHost ? 'https://' + value : value, window.location.origin)
    const match = /^\/room\/([^/]+)\/?$/i.exec(url.pathname)
    if (match?.[1]) return roomFromParam(decodeURIComponent(match[1]))
    return normalizeRoom(url.searchParams.get('room') ?? '')
  } catch {
    return ''
  }
}
