import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { test } from 'node:test'
import { io } from 'socket.io-client'
import limits from './chatLimits.json' with { type: 'json' }

const next = (socket, event) => once(socket, event, { signal: AbortSignal.timeout(5000) })
const request = (socket, event, payload) => socket.timeout(5000).emitWithAck(event, payload)
const download = (socket, id) => request(socket, 'get-attachment', id)
const unavailable = { ok: false, error: 'unavailable' }

async function startServer(t) {
  const server = spawn(process.execPath, ['index.js'], {
    cwd: import.meta.dirname,
    env: { PORT: '0' },
    stdio: ['ignore', 'pipe', 'inherit'],
  })
  const exited = once(server, 'exit')
  const sockets = []
  t.after(async () => {
    for (const socket of sockets) socket.disconnect()
    server.kill()
    await exited
  })

  const [line] = await Promise.race([next(server.stdout, 'data'), exited])
  const port = Number(line?.toString().match(/localhost:(\d+)/)?.[1])
  assert.ok(port, 'Expected an ephemeral signaling server port')
  const url = `http://127.0.0.1:${port}`

  async function join(roomId) {
    const socket = io(url, { transports: ['websocket'], reconnection: false })
    sockets.push(socket)
    const joined = next(socket, 'joined')
    socket.emit('join-room', { roomId, userName: 'Мира' })
    const [snapshot] = await joined
    return { socket, ...snapshot }
  }
  return { url, join }
}

test('only members can send and retrieve attachments, including from chat history', async t => {
  const { join } = await startServer(t)
  const roomId = 'chat'
  const { socket: sender } = await join(roomId)
  const { socket: peer } = await join(roomId)
  const { socket: outsider } = await join('other')
  const file = { name: 'настройки.yaml', data: Buffer.from('name: Мира\n') }
  const payload = { roomId, text: 'Пример', file }
  assert.deepEqual(await request(outsider, 'send-message', payload), { ok: false, error: 'not-connected' })

  const [[message], result] = await Promise.all([
    next(peer, 'new-message'),
    request(sender, 'send-message', payload),
  ])
  assert.equal(result.ok, true)
  assert.equal(message.text, payload.text)
  assert.equal(message.senderId, sender.id)
  const { id } = message.attachment
  assert.ok(id)
  assert.deepEqual(message.attachment, { id, name: file.name, size: file.data.length, type: 'application/yaml' })
  assert.deepEqual(await download(outsider, id), unavailable)
  assert.deepEqual(await download(peer, id), { ok: true, data: file.data })

  sender.disconnect()
  const newcomer = await join(roomId)
  assert.deepEqual(newcomer.messages, [message])
  assert.deepEqual(await download(newcomer.socket, id), { ok: true, data: file.data })
})

test('rejects invalid files without posting messages and accepts a PNG without a caption', async t => {
  const { join } = await startServer(t)
  const roomId = 'upload'
  const { socket } = await join(roomId)
  const upload = (name, data) => request(socket, 'send-message', { roomId, text: '', file: { name, data } })
  for (const [name, data, error] of [
    ['empty.txt', Buffer.alloc(0), 'invalid'],
    ['script.svg', Buffer.from('<svg></svg>'), 'unsupported'],
    ['fake.png', Buffer.from('not an image'), 'unsupported'],
    ['invalid.json', Buffer.from([0xff, 0xfe]), 'unsupported'],
    ['large.txt', Buffer.alloc(limits.maxFileBytes + 1, 'a'), 'too-large'],
  ]) {
    assert.deepEqual(await upload(name, data), { ok: false, error }, name)
  }

  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=', 'base64')
  assert.equal((await upload('image.png', png)).ok, true)
  const { messages } = await join(roomId)
  assert.equal(messages.length, 1)
  assert.equal(messages[0].attachment.type, 'image/png')
  assert.deepEqual(await download(socket, messages[0].attachment.id), { ok: true, data: png })
})

test('dropping a message or closing the room removes its file', async t => {
  const { url, join } = await startServer(t)
  const roomId = 'cleanup'
  const { socket, favoriteToken: token } = await join(roomId)
  const file = { name: 'item.json', data: Buffer.from('{}') }
  const send = async () => {
    const received = next(socket, 'new-message')
    socket.emit('send-message', { roomId, text: '', file })
    return (await received)[0].attachment.id
  }
  const oldest = await send()
  for (let i = 1; i < limits.maxMessages; i++) socket.emit('send-message', { roomId, text: String(i) })
  assert.equal((await download(socket, oldest)).ok, true)
  const latest = await send()
  assert.deepEqual(await download(socket, oldest), unavailable)
  assert.equal((await download(socket, latest)).ok, true)
  socket.disconnect()

  // Wait for the server to observe the last departure before reopening the same room.
  await t.waitFor(async () => {
    const response = await fetch(url + '/api/favorites/presence', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ rooms: [{ roomId, token }] }),
    })
    assert.deepEqual((await response.json()).rooms[0].participants, [])
  })
  const reopened = await join(roomId)
  assert.deepEqual(reopened.messages, [])
  assert.deepEqual(await download(reopened.socket, latest), unavailable)
})

for (const size of [1, limits.maxFileBytes]) {
  test(`global FIFO expires the oldest of ${size}-byte files across rooms`, async t => {
    const { join } = await startServer(t)
    const { socket } = await join('first')
    const file = { name: 'note.txt', data: Buffer.alloc(size, 'a') }
    const post = (sender, roomId) => request(sender, 'send-message', { roomId, text: '', file })
    const first = next(socket, 'new-message')
    assert.equal((await post(socket, 'first')).ok, true)
    const { id } = (await first)[0].attachment
    const capacity = Math.min(limits.maxFiles, Math.floor(limits.maxTotalBytes / size))
    // Distribute uploads so each connection stays within its own rate limit.
    let sender
    for (let i = 1; i < capacity; i++) {
      if (i % 10 === 1) sender = (await join('second')).socket
      assert.equal((await post(sender, 'second')).ok, true)
    }
    assert.equal((await download(socket, id)).ok, true)
    const expired = next(socket, 'attachment-expired')
    assert.equal((await post(socket, 'first')).ok, true)
    assert.deepEqual(await expired, [id])
    assert.deepEqual(await download(socket, id), unavailable)
    const { messages } = await join('first')
    assert.equal(messages[0].attachment.expired, true)
    assert.equal((await download(socket, messages[1].attachment.id)).ok, true)
  })
}
