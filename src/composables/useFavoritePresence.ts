import { onBeforeUnmount, onMounted, shallowRef, watch, type Ref } from 'vue'
import { favoriteTokenFor, forgetFavoriteToken } from './useFavorites'

const refreshMs = 15_000
type Presence = string[] | 'loading' | 'unavailable' | 'unconfirmed'
interface Roster { roomId: string, participants: string[] }

export function useFavoritePresence(roomIds: Ref<string[]>) {
  const presence = shallowRef(new Map<string, Presence>())
  const visible = shallowRef(false)
  let retryAfter = 0

  function syncVisibility() {
    visible.value = !document.hidden
  }

  onMounted(() => {
    syncVisibility()
    document.addEventListener('visibilitychange', syncVisibility)
  })
  onBeforeUnmount(() => document.removeEventListener('visibilitychange', syncVisibility))

  watch([roomIds, visible], ([ids, shown], _, onCleanup) => {
    const states = new Map<string, Presence>()
    let rooms = ids.flatMap(roomId => {
      const token = favoriteTokenFor(roomId)
      states.set(roomId, token ? 'loading' : 'unconfirmed')
      return token ? [{ roomId, token }] : []
    })
    presence.value = states
    if (!shown || !rooms.length) return

    const controller = new AbortController()
    const { signal } = controller
    let timer: ReturnType<typeof setTimeout>
    onCleanup(() => {
      controller.abort()
      clearTimeout(timer)
    })

    async function refresh() {
      const next = new Map(presence.value)
      try {
        const response = await fetch('/api/favorites/presence', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ rooms }),
          cache: 'no-store',
          redirect: 'error',
          signal: AbortSignal.any([signal, AbortSignal.timeout(8000)]),
        })
        if (signal.aborted) return
        if (response.status === 429) {
          const seconds = Number(response.headers.get('Retry-After')) || 60
          retryAfter = Date.now() + seconds * 1000
        }
        if (!response.ok) throw new Error('Presence unavailable')
        const result: { rooms: Roster[] } = await response.json()
        if (signal.aborted) return
        const rosters = new Map(result.rooms.map(room => [room.roomId, room.participants]))
        // Missing rooms have no valid access, unlike an authorized but empty room.
        for (const { roomId, token } of rooms) {
          const names = rosters.get(roomId)
          if (!names) forgetFavoriteToken(roomId, token)
          next.set(roomId, names ?? 'unconfirmed')
        }
        rooms = rooms.filter(({ roomId }) => rosters.has(roomId))
      } catch {
        if (signal.aborted) return
        for (const { roomId } of rooms) next.set(roomId, 'unavailable')
      }
      presence.value = next
      if (rooms.length) {
        timer = setTimeout(refresh, Math.max(refreshMs, retryAfter - Date.now()))
      }
    }

    // Coalesce quick changes and skip the home page when an invite joins automatically.
    timer = setTimeout(refresh, Math.max(100, retryAfter - Date.now()))
  })

  return presence
}
