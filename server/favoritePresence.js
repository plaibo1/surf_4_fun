import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto'
import { isIP } from 'node:net'
import roomLimits from './roomLimits.json' with { type: 'json' }

const minute = 60_000
const tokenLifetime = 30 * 24 * 60 * minute
const secret = process.env.FAVORITES_SECRET?.trim() || randomBytes(32)
const maxBodyBytes = 32 * 1024
const clients = new Map()
const budgetKey = randomBytes(32)

// Keep short-lived counters without retaining a readable IP-to-room history.
function bucket(value) {
  return createHmac('sha256', budgetKey).update(value).digest('base64url')
}

// The server keeps no list of favorites. Only a successful join grants a room-specific pass.
function signature(roomId, expires) {
  return createHmac('sha256', secret)
    .update(JSON.stringify(['favorite-presence-v1', roomId, expires]))
    .digest('base64url')
}

export function createFavoriteToken(roomId, now = Date.now()) {
  const expires = now + tokenLifetime
  return `${expires}.${signature(roomId, expires)}`
}

export function verifyFavoriteToken(roomId, token, now = Date.now()) {
  if (typeof token !== 'string') return false
  const match = /^([1-9]\d{0,14})\.([A-Za-z0-9_-]{43})$/.exec(token)
  if (!match) return false
  const expires = Number(match[1])
  if (expires <= now) return false
  return timingSafeEqual(Buffer.from(match[2]), Buffer.from(signature(roomId, expires)))
}

function validRoomId(id) {
  return typeof id === 'string' && id.length > 0 && id.length <= roomLimits.maxRoomIdLength
    && id === id.trim() && !/\p{Cc}/u.test(id)
}

function clientAddress({ headers, address, socket }) {
  const forwarded = headers['x-real-ip']
  if (process.env.TRUST_PROXY === '1' && isIP(forwarded)) return forwarded
  // Socket.IO retains the handshake address after its initial polling request closes.
  return address ?? socket?.remoteAddress
}

// Share budgets across reconnects, and expire entries even for clients that never return.
const roomWindow = 10 * minute
setInterval(() => {
  const cutoff = Date.now() - roomWindow
  for (const [address, client] of clients) {
    if (client.lastSeen <= cutoff) clients.delete(address)
  }
}, minute).unref()

function retryAfter(req, action, roomId) {
  const address = bucket(clientAddress(req) ?? 'unknown')
  const now = Date.now()
  let client = clients.get(address)
  if (!client) {
    if (clients.size >= 10_000) return 60
    client = { queries: [], joins: [], rooms: new Map() }
    clients.set(address, client)
  }
  client.lastSeen = now
  const attempts = client[action]
  while (attempts.length && attempts[0] <= now - minute) attempts.shift()
  if (attempts.length >= 60) return Math.ceil((attempts[0] + minute - now) / 1000)
  attempts.push(now)

  for (const [id, seen] of client.rooms) {
    if (seen <= now - roomWindow) client.rooms.delete(id)
  }
  if (action === 'joins' && validRoomId(roomId)) {
    const key = bucket(roomId)
    if (!client.rooms.has(key) && client.rooms.size >= 20) {
      return Math.ceil((Math.min(...client.rooms.values()) + roomWindow - now) / 1000)
    }
    client.rooms.set(key, now)
  }
  return 0
}

export function joinError(socket, payload) {
  const { roomId, userName = '' } = payload ?? {}
  if (retryAfter(socket.handshake, 'joins', roomId)) return 'rate-limited'
  if (socket.roomId || !validRoomId(roomId) || typeof userName !== 'string'
    || userName.length > roomLimits.maxUserNameLength || /\p{Cc}/u.test(userName)) return 'invalid'
}

function validBatch(batch) {
  if (!Array.isArray(batch) || !batch.length || batch.length > roomLimits.maxFavoriteBatch) return false
  const seen = new Set()
  for (const item of batch) {
    if (!validRoomId(item?.roomId) || seen.has(item.roomId)
      || typeof item.token !== 'string' || item.token.length > 128) return false
    seen.add(item.roomId)
  }
  return true
}

export async function favoritePresence(req, res, rooms, sockets) {
  res.setHeader('Cache-Control', 'no-store')
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  function reject(status, error) {
    req.resume()
    res.writeHead(status)
    res.end(JSON.stringify({ error }))
  }

  const wait = retryAfter(req, 'queries')
  if (wait) {
    res.setHeader('Retry-After', wait)
    return reject(429, 'rate-limited')
  }
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST')
    return reject(405, 'method-not-allowed')
  }
  if (req.headers['content-type']?.split(';')[0].trim().toLowerCase() !== 'application/json') {
    return reject(415, 'json-required')
  }
  if (Number(req.headers['content-length']) > maxBodyBytes) return reject(413, 'too-large')

  let batch
  try {
    let size = 0
    const chunks = []
    for await (const chunk of req.iterator({ destroyOnReturn: false })) {
      size += chunk.length
      if (size > maxBodyBytes) return reject(413, 'too-large')
      chunks.push(chunk)
    }
    batch = JSON.parse(Buffer.concat(chunks).toString('utf8'))?.rooms
  } catch {
    return reject(400, 'invalid')
  }
  if (!validBatch(batch)) return reject(400, 'invalid')

  const result = []
  for (const { roomId, token } of batch) {
    if (!verifyFavoriteToken(roomId, token)) continue
    const participants = []
    for (const id of rooms.get(roomId) ?? []) {
      const peer = sockets.get(id)
      if (peer?.roomId === roomId) participants.push(peer.userName)
    }
    result.push({ roomId, participants })
  }
  res.end(JSON.stringify({ rooms: result }))
}
