const test = require('node:test')
const assert = require('node:assert/strict')
const { mkdtempSync, rmSync, writeFileSync } = require('node:fs')
const { tmpdir } = require('node:os')
const { join } = require('node:path')
const { createShortcut, validShortcut } = require('../dist/shortcuts')
const { defaults, readPreferences, validPatch, validStatus } = require('../dist/settings')

test('desktop requires a modifier and a key, reserving the room deafen shortcut', () => {
  for (const mac of [true, false]) {
    for (const key of ['Shift+V', 'Shift+M', 'Shift+1', 'Control+K', 'Alt+J', 'Shift+F9', 'Control+Shift+7', 'Control+F24']) {
      assert.ok(validShortcut(key, mac), key)
    }
    for (const key of ['M', 'V', '1', 'F1', 'F9', 'F24', 'Shift', 'Control+Shift', 'Control+M', 'Command+M',
      'Alt+Alt+J', 'Shift+F0', 'Shift+F25', 'Control+', 'Alt+X+Y', null]) {
      assert.equal(validShortcut(key, mac), false, key)
    }
    assert.equal(validShortcut('Command+X', mac), mac)
    assert.equal(validShortcut('Command+Shift+1', mac), mac)
  }
})

test('a conflict or a failed write preserves the previous binding', () => {
  const keys = new Map()
  const registry = {
    register(key, handler) {
      if (key === 'Alt+F2') return false
      if (key === 'Alt+F3') throw new Error('unavailable')
      keys.set(key, handler)
      return true
    },
    unregister: key => keys.delete(key),
  }
  let presses = 0
  const shortcut = createShortcut(registry, () => presses++)
  assert.equal(shortcut.change('Alt+F2'), false)
  assert.equal(shortcut.registered, false)
  assert.ok(shortcut.change('Alt+F1'))
  assert.equal(shortcut.change('F9', assert.fail), false)
  assert.equal(shortcut.change('Alt+F2', assert.fail), false)
  assert.equal(shortcut.change('Alt+F3', assert.fail), false)
  assert.throws(() => shortcut.change('Alt+F4', () => { throw new Error('disk full') }), /disk full/)
  assert.deepEqual([...keys.keys()], ['Alt+F1'])
  assert.ok(shortcut.change('Alt+F5', () => assert.deepEqual([...keys.keys()], ['Alt+F1', 'Alt+F5'])))
  assert.deepEqual([...keys.keys()], ['Alt+F5'])
  keys.get('Alt+F5')()
  keys.get('Alt+F5')()
  assert.equal(presses, 1)
  shortcut.release()
  assert.equal(keys.size, 0)
  assert.equal(shortcut.registered, false)
})

test('printable Shift shortcuts are global only for background calls or an explicit test', () => {
  const keys = new Map()
  let presses = 0
  const shortcut = createShortcut({
    register(key, handler) {
      if (keys.has(key)) return false
      keys.set(key, handler)
      return true
    },
    unregister: key => keys.delete(key),
  }, () => presses++)
  const idle = { connected: false, focused: false, testing: false }
  const inGame = { ...idle, connected: true }
  const inRoom = { ...inGame, focused: true }
  for (const binding of ['Shift+V', 'Shift+1']) {
    assert.ok(shortcut.change(binding))
    shortcut.sync(binding, idle)
    assert.ok(shortcut.paused)
    assert.equal(keys.size, 0)
    shortcut.sync(binding, { ...idle, testing: true, focused: true })
    assert.ok(shortcut.registered)
    assert.equal(shortcut.paused, false)
    keys.get(binding)()
    shortcut.sync(binding, idle)
    assert.equal(keys.size, 0)
    shortcut.sync(binding, inGame)
    keys.get(binding)()
    shortcut.sync(binding, inRoom)
    assert.ok(shortcut.paused)
    assert.equal(shortcut.registered, false)
    assert.equal(keys.size, 0)

    // Another program can claim the combination while the user is typing.
    keys.set(binding, assert.fail)
    shortcut.sync(binding, inGame)
    assert.equal(shortcut.registered, false)
    assert.equal(shortcut.paused, false)
    assert.equal(keys.get(binding), assert.fail)
    keys.delete(binding)
    shortcut.sync(binding, inGame)
    assert.ok(shortcut.registered)
    shortcut.sync(binding, idle)
    assert.equal(keys.size, 0)
  }
  assert.equal(presses, 4)
  for (const binding of ['Shift+F9', 'Control+Shift+1']) {
    shortcut.sync(binding, idle)
    shortcut.sync(binding, inRoom)
    assert.deepEqual([...keys.keys()], [binding])
    assert.equal(shortcut.paused, false)
  }
})

test('loading 0.1.0 preferences replaces a lone function key without losing custom settings', t => {
  const directory = mkdtempSync(join(tmpdir(), 'surf4fun-settings-'))
  t.after(() => rmSync(directory, { recursive: true, force: true }))
  const file = join(directory, 'prefs.json')
  const bounds = { x: 42, y: 12, width: 900, height: 600 }
  const settings = { overlayEnabled: false, soundVolume: 27, overlayPosition: 'top-left' }
  for (const shortcut of ['F1', 'F9', 'F24', 'Alt+F9', 'Control+Shift+7']) {
    writeFileSync(file, JSON.stringify({ bounds, settings: { ...settings, shortcut } }))
    assert.deepEqual(readPreferences(file), {
      bounds,
      settings: { ...defaults, ...settings, shortcut: shortcut.startsWith('F') ? defaults.shortcut : shortcut },
    })
  }
  assert.equal(validPatch({ shortcut: 'F9' }), false)
  assert.ok(validPatch({ shortcut: 'Shift+V' }))
})

test('invalid data cannot pass the desktop settings and room boundary', () => {
  assert.ok(validPatch({ overlaySize: 64, soundVolume: 0, displayId: null }))
  for (const overlayStyle of ['icon', 'plain', 'label']) assert.ok(validPatch({ overlayStyle }))
  assert.equal(validPatch({ overlayStyle: 'unknown' }), false)
  for (const patch of [null, [], { overlayEnabled: 'yes' }, { overlaySize: NaN }, { soundVolume: -1 },
    { overlayX: 2 }, { overlayOpacity: 101 }, { displayId: 1.5 }, { constructor: 'x' }, { url: 'https://example.com' }]) {
    assert.equal(validPatch(patch), false)
  }
  assert.ok(validStatus({ connected: true, state: 'deafened' }))
  assert.equal(validStatus({ connected: 'true', state: 'muted' }), false)
  assert.equal(validStatus({ connected: true, state: '../file' }), false)
})
