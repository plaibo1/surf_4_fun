import { onBeforeUnmount, onMounted, shallowRef } from 'vue'
import { toast } from 'vue-sonner'

const favoritesKey = 'surf4fun_favorites'
const tokenPrefix = 'surf4fun_favorite_access:'

// Keep the original string[] format. A star alone never grants access to the roster.
function readFavorites(): string[] {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(favoritesKey) ?? '[]')
    if (Array.isArray(saved)) {
      return [...new Set(saved.filter((id): id is string => typeof id === 'string' && !!id.trim()))]
    }
  } catch {
    // Invalid or unavailable storage.
  }
  return []
}

export function favoriteTokenFor(roomId: string) {
  try {
    return localStorage.getItem(tokenPrefix + roomId)
  } catch {
    return null
  }
}

export function forgetFavoriteToken(roomId: string, token: string) {
  // A different tab might have joined again while the request was in flight.
  try {
    if (favoriteTokenFor(roomId) === token) localStorage.removeItem(tokenPrefix + roomId)
  } catch {
    // The server already rejected this token. Don't hide the other rooms.
  }
}

export function useFavorites() {
  const favorites = shallowRef(readFavorites())

  function syncTabs(event: StorageEvent) {
    if (event.key === null || event.key === favoritesKey || event.key.startsWith(tokenPrefix)) {
      favorites.value = readFavorites()
    }
  }

  onMounted(() => window.addEventListener('storage', syncTabs))
  onBeforeUnmount(() => window.removeEventListener('storage', syncTabs))

  function isFavorite(roomId: string) {
    return favorites.value.includes(roomId)
  }

  function toggleFavorite(roomId: string) {
    const remove = isFavorite(roomId)
    const updated = remove
      ? favorites.value.filter(id => id !== roomId)
      : [...favorites.value, roomId]
    try {
      if (remove) localStorage.removeItem(tokenPrefix + roomId)
      localStorage.setItem(favoritesKey, JSON.stringify(updated))
    } catch {
      toast.error('Не удалось сохранить избранное на этом устройстве.')
      return false
    }
    favorites.value = updated
    return true
  }

  function rememberFavoriteToken(roomId: string, token: string) {
    if (!isFavorite(roomId)) return
    try {
      localStorage.setItem(tokenPrefix + roomId, token)
    } catch {
      // A storage failure must not interrupt the call.
    }
  }

  return { favorites, toggleFavorite, isFavorite, rememberFavoriteToken }
}
