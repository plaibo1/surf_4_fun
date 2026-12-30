const test = require('node:test')
const assert = require('node:assert/strict')
const { mkdtempSync, rmSync, writeFileSync } = require('node:fs')
const { tmpdir } = require('node:os')
const { join } = require('node:path')
const { trackChord } = require('../dist/keyMonitor')
const { isSupportedShortcut, mouseShortcut, shortcutKey, usesKeyMonitor } = require('../dist/accelerators')
const { createShortcut, validShortcut } = require('../dist/shortcuts')
const { defaults, readPreferences, validPatch, validStatus } = require('../dist/settings')

test('toggle mode accepts single keys, mouse buttons and combinations including the former deafen shortcut', () => {
  for (const mac of [true, false]) {
    for (const key of ['[', ']', 'Control+[', 'Shift+]', 'Space', 'Mouse5', 'M', 'V', '1', 'F1', 'F9', 'Control+M', 'Shift+V', 'Shift+M', 'Shift+1', 'Control+K', 'Alt+J', 'Shift+F9', 'Control+Shift+7', 'Control+F24']) {
      assert.ok(validShortcut(key, mac), key)
    }
    for (const key of ['Shift', 'Control+Shift', 'Mouse1', 'Mouse2', 'Mouse6', 'Escape', 'F0', 'F25', '[[', '[]',
      'Alt+Alt+J', 'Shift+F0', 'Shift+F25', 'Control+', 'Alt+X+Y', null]) {
      assert.equal(validShortcut(key, mac), false, key)
    }
    assert.equal(validShortcut('F24', mac), !mac)
    assert.equal(validShortcut('Command+M', mac), mac)
    assert.equal(validShortcut('Command+X', mac), mac)
    assert.equal(validShortcut('Command+Shift+1', mac), mac)
  }
})

test('brackets match the physical key on press and release regardless of layout', () => {
  for (const [code, key] of [['BracketLeft', '['], ['BracketRight', ']']]) {
    assert.equal(shortcutKey(code), key)
    assert.ok(validPatch({ shortcut: key, talkShortcut: key }))
    assert.ok(usesKeyMonitor(key))
    assert.ok(usesKeyMonitor('Control+' + key))
    let down = false
    const events = []
    const poll = trackChord(key, name => name === key && down, held => events.push(held))
    for (const pressed of [true, true, true, false, true, false]) {
      down = pressed
      poll()
    }
    assert.deepEqual(events, [true, false, true, false])
  }
  assert.equal(usesKeyMonitor('Control+M'), false)
  assert.equal(usesKeyMonitor('Control+M', true), true)
})

test('push-to-talk has a separate binding that can be a single key', () => {
  for (const mac of [true, false]) {
    for (const key of ['Mouse3', 'Mouse4', 'Mouse5', 'V', 'M', '0', 'F9', 'F20', 'Space', 'Alt+Space', 'Shift+V', 'Control+M']) {
      assert.ok(isSupportedShortcut(key, mac, true), key)
    }
    for (const key of ['Mouse1', 'Mouse2', 'Mouse6', 'Shift+Mouse4', 'Shift', 'Escape', '', 'Ctrl+X', 'Alt+Alt+V', 'F25', 'A+B', null]) {
      assert.equal(isSupportedShortcut(key, mac, true), false, key)
    }
    assert.equal(isSupportedShortcut('Command+M', mac, true), mac)
    assert.equal(isSupportedShortcut('F24', mac, true), !mac)
  }
  assert.equal(defaults.pushToTalk, false)
  assert.ok(validPatch({ pushToTalk: true, talkShortcut: 'V' }))
  assert.ok(validPatch({ pushToTalk: true, shortcut: 'V' }))
  assert.equal(validPatch({ pushToTalk: 1 }), false)
  assert.equal(validPatch({ talkShortcut: 'F0' }), false)
})

test('push-to-talk ignores repeats and pre-held keys, and stops on either release', () => {
  const keys = new Set(['M', 'Control'])
  const events = []
  const poll = trackChord('Control+M', key => keys.has(key), held => events.push(held))
  poll()
  keys.delete('M')
  poll()
  keys.add('M')
  poll()
  poll()
  keys.delete('Control')
  poll()
  keys.add('Control')
  poll()
  assert.deepEqual(events, [true, false])
  keys.delete('M')
  poll()
  keys.add('M')
  poll()
  keys.delete('M')
  poll()
  assert.deepEqual(events, [true, false, true, false])
})

test('a bare talk key cannot be activated by an unrelated shortcut', () => {
  const keys = new Set()
  const events = []
  const poll = trackChord('V', key => keys.has(key), held => events.push(held))
  keys.add('Control').add('V')
  poll()
  keys.delete('Control')
  poll()
  keys.clear()
  poll()
  keys.add('V')
  poll()
  poll()
  keys.clear()
  poll()
  assert.deepEqual(events, [true, false])
})

test('side buttons work while holding game modifiers without checking the keyboard', () => {
  assert.deepEqual([0, 1, 2, 3, 4].map(mouseShortcut), [undefined, 'Mouse3', undefined, 'Mouse4', 'Mouse5'])
  for (const button of ['Mouse3', 'Mouse4', 'Mouse5']) {
    assert.ok(validShortcut(button))
    const events = []
    let down = false
    const poll = trackChord(button, key => {
      assert.equal(key, button)
      return down
    }, held => events.push(held))
    down = true
    poll()
    poll()
    down = false
    poll()
    assert.deepEqual(events, [true, false])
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

test('loading preferences retains single keys without losing custom settings', t => {
  const directory = mkdtempSync(join(tmpdir(), 'surf4fun-settings-'))
  t.after(() => rmSync(directory, { recursive: true, force: true }))
  const file = join(directory, 'prefs.json')
  const bounds = { x: 42, y: 12, width: 900, height: 600 }
  const settings = { overlayEnabled: false, soundVolume: 27, overlayPosition: 'top-left' }
  for (const shortcut of ['[', ']', 'V', 'Mouse5', 'F1', 'F9', 'F20', 'F24', 'Alt+F9', 'Control+Shift+7']) {
    writeFileSync(file, JSON.stringify({ bounds, settings: { ...settings, shortcut } }))
    assert.deepEqual(readPreferences(file), {
      bounds,
      settings: { ...defaults, ...settings, talkSoundVolume: 27, shortcut: shortcut === 'F24' && process.platform === 'darwin' ? defaults.shortcut : shortcut },
    })
  }
  assert.ok(validPatch({ shortcut: 'F9' }))
  assert.ok(validPatch({ shortcut: 'Shift+V' }))
})

test('loading push-to-talk retains the independent toggle and hold bindings', t => {
  const directory = mkdtempSync(join(tmpdir(), 'surf4fun-talk-'))
  t.after(() => rmSync(directory, { recursive: true, force: true }))
  const file = join(directory, 'prefs.json')
  for (const talkShortcut of ['F9', 'Mouse5', 'V']) {
    const settings = { shortcut: 'Control+M', pushToTalk: true, talkShortcut }
    writeFileSync(file, JSON.stringify({ settings }))
    assert.deepEqual(readPreferences(file).settings, { ...defaults, ...settings })
  }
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
