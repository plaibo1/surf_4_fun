const test = require('node:test')
const assert = require('node:assert/strict')
const { createShortcut, validShortcut } = require('../dist/shortcuts')
const { validPatch, validStatus } = require('../dist/settings')

test('desktop accepts supported accelerators and protects local room bindings', () => {
  for (const os of [true, false]) {
    for (const key of ['Control+Shift+7', 'Alt+J', 'F9', 'Control+F24']) assert.ok(validShortcut(key, os))
    for (const key of ['M', 'Shift+M', 'Control+M', 'Alt+Alt+J', 'F0', 'F25', 'Ctrl+', 'Alt+X+Y', null]) {
      assert.equal(validShortcut(key, os), false)
    }
  }
  assert.ok(validShortcut('Command+Shift+1', true))
  assert.equal(validShortcut('Command+Shift+1', false), false)
  assert.equal(validShortcut('Command+M', true), false)
})

test('a conflict or a failed write preserves the previous binding', () => {
  const keys = new Map()
  const registry = {
    register(key, handler) {
      if (key === 'F2') return false
      if (key === 'F3') throw new Error('unavailable')
      keys.set(key, handler)
      return true
    },
    unregister: key => keys.delete(key),
  }
  let presses = 0
  const shortcut = createShortcut(registry, () => presses++)
  assert.equal(shortcut.change('F2'), false)
  assert.equal(shortcut.registered, false)
  assert.ok(shortcut.change('F1'))
  assert.equal(shortcut.change('F2', assert.fail), false)
  assert.equal(shortcut.change('F3', assert.fail), false)
  assert.throws(() => shortcut.change('F4', () => { throw new Error('disk full') }), /disk full/)
  assert.deepEqual([...keys.keys()], ['F1'])
  assert.ok(shortcut.change('F5', () => assert.deepEqual([...keys.keys()], ['F1', 'F5'])))
  assert.deepEqual([...keys.keys()], ['F5'])
  keys.get('F5')()
  keys.get('F5')()
  assert.equal(presses, 1)
  shortcut.release()
  assert.equal(keys.size, 0)
  assert.equal(shortcut.registered, false)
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
