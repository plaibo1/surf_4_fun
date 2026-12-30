const test = require('node:test')
const assert = require('node:assert/strict')
const { EventEmitter } = require('node:events')
const { createWindowsUpdates, validateWindowsUpdate } = require('../dist/windowsUpdates')
const { installerNames } = require('../dist/releases')

const file = { url: 'Surf4Fun-win-x64.exe', size: 1024, sha512: Buffer.alloc(64).toString('base64') }
const info = { version: '0.10.0', files: [file] }

function setup(t, current = '0.9.9') {
  const fetch = t.mock.method(global, 'fetch', async () => Response.json({
    draft: false, prerelease: false, tag_name: 'desktop-v0.10.0',
    assets: Object.values(installerNames).map(name => ({ name, state: 'uploaded', size: 1024 })),
  }))
  const updater = Object.assign(new EventEmitter(), {
    setFeedURL: t.mock.fn(),
    checkForUpdates: t.mock.fn(async () => ({ isUpdateAvailable: true, updateInfo: info })),
    downloadUpdate: t.mock.fn(async () => updater.emit('download-progress', { percent: 45.7 })),
    quitAndInstall: t.mock.fn(),
  })
  const states = []
  let connected = false
  const updates = createWindowsUpdates(updater, current, state => states.push(state), () => connected)
  return { updates, updater, states, fetch, setRoom(value) { connected = value } }
}

test('Windows pins downloads to the verified release and coalesces startup and manual checks', async t => {
  const { updates, updater, states, fetch } = setup(t)
  assert.equal(updater.autoDownload, false)
  assert.equal(updater.disableWebInstaller, true)
  assert.equal(updater.autoInstallOnAppQuit, true)
  await Promise.all([updates.check(), updates.check()])
  await updates.check()
  assert.equal(fetch.mock.callCount(), 1)
  assert.deepEqual(updater.setFeedURL.mock.calls[0].arguments, [{
    provider: 'generic', url: 'https://github.com/plaibo1/surf_4_fun/releases/download/desktop-v0.10.0/',
    useMultipleRangeRequest: false,
  }])
  assert.equal(updater.downloadUpdate.mock.callCount(), 1)
  assert.deepEqual(states, [
    { phase: 'checking' }, { phase: 'downloading', percent: 0 },
    { phase: 'downloading', percent: 45 }, { phase: 'ready', version: '0.10.0' },
  ])
  assert.equal(updater.quitAndInstall.mock.callCount(), 0)
})

test('only an explicit restart after download and outside a room relaunches the app', async t => {
  const { updates, updater, setRoom } = setup(t)
  updates.restart()
  await updates.check()
  setRoom(true)
  updates.restart()
  assert.equal(updater.quitAndInstall.mock.callCount(), 0)
  setRoom(false)
  updates.restart()
  updates.restart()
  assert.equal(updater.quitAndInstall.mock.callCount(), 1)
  assert.deepEqual(updater.quitAndInstall.mock.calls[0].arguments, [true, true])
})

test('Windows skips equal and older versions before fetching updater metadata', async t => {
  for (const version of ['0.10.0', '1.0.0']) {
    const { updates, updater } = setup(t, version)
    await updates.check()
    assert.equal(updates.state.phase, 'current')
    assert.equal(updater.checkForUpdates.mock.callCount(), 0)
  }
})

test('invalid update metadata never authorizes other executables or a different release', () => {
  for (const change of [
    { version: '0.11.0' }, { files: [] }, { files: [file, file] }, { packages: {} },
    ...[{ url: 'https://example.org/program.exe' }, { url: '../program.exe' }, { size: 0 },
      { sha512: 'wrong' }, { isAdminRightsRequired: true }].map(diff => ({ files: [{ ...file, ...diff }] })),
  ]) {
    assert.throws(() => validateWindowsUpdate({ ...info, ...change }, info.version), /Invalid Windows/)
  }
})

test('manifest or download failures allow retry and never trigger a restart', async t => {
  t.mock.method(console, 'warn', () => {})
  const { updates, updater } = setup(t)
  updater.checkForUpdates.mock.mockImplementationOnce(async () => ({
    isUpdateAvailable: true, updateInfo: { ...info, version: '0.11.0' },
  }))
  await updates.check()
  assert.equal(updates.state.phase, 'failed')
  assert.equal(updater.downloadUpdate.mock.callCount(), 0)
  updater.downloadUpdate.mock.mockImplementationOnce(async () => { throw new Error('checksum mismatch') })
  await updates.check()
  assert.equal(updates.state.phase, 'failed')
  updates.restart()
  assert.equal(updater.quitAndInstall.mock.callCount(), 0)
  await updates.check()
  assert.equal(updates.state.phase, 'ready')
})
