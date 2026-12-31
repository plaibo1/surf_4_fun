import roomLimits from '../../server/roomLimits.json'

const userNameKey = 'surf4fun_username'

export function normalizeUserName(value: string) {
  return value.trim().slice(0, roomLimits.maxUserNameLength).trimEnd()
}

export function savedUserName() {
  return normalizeUserName(localStorage.getItem(userNameKey) ?? '')
}

export function rememberUserName(name: string) {
  localStorage.setItem(userNameKey, name)
}
