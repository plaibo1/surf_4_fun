import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { test } from 'node:test'
import { io } from 'socket.io-client'
import { createFavoriteToken, verifyFavoriteToken } from './favoritePresence.js'
import limits from './roomLimits.json' with { type: 'json' }

// Each test gets a fresh room registry and independent IP budgets.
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

  const [line] = await Promise.race([once(server.stdout, 'data', { signal: AbortSignal.timeout(5000) }), exited])
  const port = Number(line?.toString().match(/localhost:(\d+)/)?.[1])
  assert.ok(port, 'Expected an ephemeral signaling server port')
  const url = `http://127.0.0.1:${port}`

  function connect(extraHeaders) {
    const socket = io(url, { transports: ['websocket'], reconnection: false, extraHeaders })
    sockets.push(socket)
    return socket
  }

  function post(rooms, headers) {
    return fetch(url + '/api/favorites/presence', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...headers },
      body: JSON.stringify({ rooms }),
      signal: AbortSignal.timeout(3000),
    })
  }

  return { connect, post }
}

async function join(socket, roomId, userName = 'Мира', event = 'joined') {
  const reply = once(socket, event, { signal: AbortSignal.timeout(3000) })
  socket.emit('join-room', { roomId, userName })
  return (await reply)[0]
}

test('a visit grants access to that room for exactly 30 days', () => {
  const now = Date.now()
  const expires = now + 30 * 24 * 60 * 60 * 1000
  const token = createFavoriteToken('abc', now)
  assert.equal(verifyFavoriteToken('other', token, now), false)
  assert.equal(verifyFavoriteToken('abc', token, expires - 1), true)
  assert.equal(verifyFavoriteToken('abc', token, expires), false)
})

test('only visited rooms return current names, including duplicate names and empty rooms', async t => {
  const { connect, post } = await startServer(t)
  const roomId = 'моя комната'
  const first = connect()
  const second = connect()
  const { favoriteToken: token } = await join(first, roomId)
  assert.ok(token)
  const arrival = once(first, 'participant-joined', { signal: AbortSignal.timeout(3000) })
  const { participants } = await join(second, roomId)
  assert.equal('favoriteToken' in participants[0], false)
  assert.equal('favoriteToken' in (await arrival)[0], false)
  const other = await join(connect(), 'other', 'Макс')

  const response = await post([{ roomId, token }, { roomId: 'other', token }, { roomId: 'absent', token }])
  assert.equal(response.status, 200)
  assert.match(response.headers.get('cache-control'), /no-store/)
  assert.deepEqual(await response.json(), { rooms: [{ roomId, participants: ['Мира', 'Мира'] }] })
  const unauthorized = await post([{ roomId, token: '' }, { roomId: 'other', token: other.favoriteToken + 'x' }])
  assert.deepEqual(await unauthorized.json(), { rooms: [] })

  first.disconnect()
  second.disconnect()
  await t.waitFor(async () => {
    const snapshot = await post([{ roomId, token }, { roomId: 'other', token: other.favoriteToken }])
    assert.deepEqual(await snapshot.json(), { rooms: [
      { roomId, participants: [] },
      { roomId: 'other', participants: ['Макс'] },
    ] })
  })
  await join(connect(), roomId, 'Лео')
  const next = await post([{ roomId, token }])
  assert.deepEqual(await next.json(), { rooms: [{ roomId, participants: ['Лео'] }] })
})

test('rejects malformed, duplicate and oversized batches', async t => {
  const { post } = await startServer(t)
  const room = { roomId: 'abc', token: '' }
  const batch = Array.from({ length: limits.maxFavoriteBatch }, (_, i) => ({ roomId: String(i), token: '' }))
  assert.equal((await post(batch)).status, 200)
  for (const invalid of [null, [], [null], [room, room], [{ roomId: 'abc' }], [...batch, room]]) {
    assert.equal((await post(invalid)).status, 400)
  }
  assert.equal((await post([room], { 'Content-Type': 'text/plain' })).status, 415)
  assert.equal((await post([{ roomId: 'abc', token: 'x'.repeat(32768) }])).status, 413)
})

test('invalid requests consume the same IP budget, regardless of client-supplied proxy headers', async t => {
  const { post } = await startServer(t)
  for (let i = 1; i <= 60; i++) {
    const response = await post([], { 'X-Real-IP': `192.0.2.${i}`, 'X-Forwarded-For': `192.0.2.${i}` })
    assert.equal(response.status, 400)
  }
  const limited = await post([{ roomId: 'abc', token: '' }])
  assert.equal(limited.status, 429)
  assert.ok(Number(limited.headers.get('retry-after')) > 0)
})

test('invalid joins and full rooms issue no access token', async t => {
  const { connect } = await startServer(t)
  const socket = connect()
  assert.deepEqual(await join(socket, ' ', 'Мира', 'join-error'), { code: 'invalid' })
  for (let i = 0; i < limits.maxParticipants; i++) await join(connect(), 'full')
  assert.equal(await join(socket, 'full', 'Мира', 'room-full'), undefined)
})

test('one socket cannot join twice and distinct room limits apply across connections', async t => {
  const { connect } = await startServer(t)
  const first = connect()
  await join(first, '0')
  assert.deepEqual(await join(first, '1', 'Мира', 'join-error'), { code: 'invalid' })
  for (let i = 1; i < 20; i++) {
    const peer = connect({ 'X-Real-IP': `192.0.2.${i}` })
    await join(peer, String(i))
    peer.disconnect()
  }
  assert.deepEqual(await join(connect(), '20', 'Мира', 'join-error'), { code: 'rate-limited' })
  await join(connect(), '0')
})
