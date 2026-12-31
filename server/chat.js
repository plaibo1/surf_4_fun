import { isUtf8 } from 'node:buffer'
import { randomUUID } from 'node:crypto'
import limits from './chatLimits.json' with { type: 'json' }

const mimeTypes = {
  png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', gif: 'image/gif',
  txt: 'text/plain', log: 'text/plain', yaml: 'application/yaml', yml: 'application/yaml',
  json: 'application/json', md: 'text/markdown', csv: 'text/csv',
}

function matchesFileType(extension, data) {
  if (limits.documentExtensions.includes(extension)) {
    return isUtf8(data) && !data.includes(0)
  }
  if (!limits.imageExtensions.includes(extension)) return false
  const header = data.toString('latin1', 0, 12)
  switch (mimeTypes[extension]) {
    case 'image/png': return header.startsWith('\x89PNG\r\n\x1a\n')
    case 'image/jpeg': return header.startsWith('\xff\xd8\xff')
    case 'image/gif': return header.startsWith('GIF87a') || header.startsWith('GIF89a')
    case 'image/webp': return header.startsWith('RIFF') && header.slice(8) === 'WEBP'
    default: return false
  }
}

function validateFile({ name, data }) {
  if (typeof name !== 'string' || name.length > 255 || !Buffer.isBuffer(data) || !data.length) {
    return { error: 'invalid' }
  }
  if (data.length > limits.maxFileBytes) return { error: 'too-large' }
  name = name.split(/[\\/]/).pop().replace(/[\p{Cc}\p{Cf}<>:"|?*]/gu, '').trim()
  if (!name || Buffer.byteLength(name) > 255) return { error: 'invalid' }

  const dot = name.lastIndexOf('.')
  const extension = name.slice(dot + 1).toLowerCase()
  if (dot <= 0 || !matchesFileType(extension, data)) return { error: 'unsupported' }
  return { attachment: { id: randomUUID(), name, type: mimeTypes[extension], size: data.length } }
}

export function createChat(rooms, sockets) {
  const histories = new Map()
  // Map iteration order is the global upload order, independent of reads and room.
  const files = new Map()
  let totalBytes = 0

  function broadcast(roomId, event, value) {
    for (const id of rooms.get(roomId) ?? []) {
      const peer = sockets.get(id)
      if (peer?.roomId === roomId) peer.emit(event, value)
    }
  }

  function removeFile(id) {
    const stored = files.get(id)
    if (!stored) return
    files.delete(id)
    totalBytes -= stored.data.length
    stored.attachment.expired = true
    broadcast(stored.roomId, 'attachment-expired', id)
  }

  function storeFile(roomId, attachment, data) {
    while (files.size >= limits.maxFiles || totalBytes + data.length > limits.maxTotalBytes) {
      removeFile(files.keys().next().value)
    }
    files.set(attachment.id, { roomId, attachment, data })
    totalBytes += data.length
  }

  function register(socket) {
    const uploads = []
    function send({ roomId, text = '', file }) {
      if (socket.roomId !== roomId || !rooms.get(roomId)?.has(socket.id)) return 'not-connected'
      if (typeof text !== 'string') return 'invalid'
      if (text.length > limits.maxTextLength) return 'too-large'
      if (!file && !text.trim()) return 'invalid'

      const message = {
        id: randomUUID(), text, senderId: socket.id, senderName: socket.userName, timestamp: Date.now(),
      }
      if (file !== undefined) {
        while (uploads.length && uploads[0] <= message.timestamp - 10_000) uploads.shift()
        if (uploads.length >= 10) return 'rate-limited'
        const { attachment, error } = validateFile(file ?? {})
        if (error) return error
        uploads.push(message.timestamp)
        message.attachment = attachment
      }

      const history = histories.get(roomId) ?? []
      if (history.length >= limits.maxMessages) removeFile(history.shift().attachment?.id)
      if (message.attachment) storeFile(roomId, message.attachment, file.data)
      history.push(message)
      histories.set(roomId, history)
      broadcast(roomId, 'new-message', message)
    }

    socket.on('send-message', (payload, ack) => {
      const error = send(payload ?? {})
      if (typeof ack === 'function') ack(error ? { ok: false, error } : { ok: true })
    })

    socket.on('get-attachment', (id, ack) => {
      if (typeof ack !== 'function') return
      const file = files.get(id)
      if (!file || file.roomId !== socket.roomId || !rooms.get(file.roomId)?.has(socket.id)) {
        return ack({ ok: false, error: 'unavailable' })
      }
      ack({ ok: true, data: file.data })
    })
  }

  function clear(roomId) {
    for (const message of histories.get(roomId) ?? []) removeFile(message.attachment?.id)
    histories.delete(roomId)
  }

  return { register, clear, history: (roomId) => histories.get(roomId) ?? [] }
}
