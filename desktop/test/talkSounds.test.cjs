const test = require('node:test')
const assert = require('node:assert/strict')
const { mkdtempSync, rmSync, writeFileSync } = require('node:fs')
const { tmpdir } = require('node:os')
const { join } = require('node:path')
const { defaults, readPreferences, savePreferences, validPatch } = require('../dist/settings')
const { talkSounds } = require('../dist/talkSounds')

function preferencesFile(t) {
  const directory = mkdtempSync(join(tmpdir(), 'surf4fun-sounds-'))
  t.after(() => rmSync(directory, { recursive: true, force: true }))
  return join(directory, 'prefs.json')
}

test('upgrading preserves quiet and disabled cues on the corresponding press or release', t => {
  const file = preferencesFile(t)
  for (const [unmuteSound, muteSound, soundVolume] of [[false, true, 30], [true, false, 100], [true, true, 0]]) {
    const settings = { unmuteSound, muteSound, soundVolume, talkShortcut: 'Mouse5' }
    writeFileSync(file, JSON.stringify({ settings }))
    assert.deepEqual(readPreferences(file).settings, {
      ...defaults, ...settings, talkPressSound: unmuteSound ? 'drop' : 'off',
      talkReleaseSound: muteSound ? 'drop' : 'off', talkSoundVolume: Math.min(soundVolume, 70),
    })
  }
})

test('press, release and volume persist independently of ordinary mute preferences', t => {
  const file = preferencesFile(t)
  const settings = { ...defaults, unmuteSound: false, unmuteSoundStyle: 'pulse', muteSoundStyle: 'drop',
    soundVolume: 0, talkPressSound: 'click',
    talkReleaseSound: 'off', talkSoundVolume: 96 }
  savePreferences(file, { settings })
  assert.deepEqual(readPreferences(file).settings, settings)
})

test('ordinary mute keeps the original sounds and respects disabled cues on upgrade', t => {
  const file = preferencesFile(t)
  writeFileSync(file, JSON.stringify({ settings: {
    muteSound: false, unmuteSound: true, soundVolume: 42, talkPressSound: 'click', talkReleaseSound: 'pulse',
  } }))
  const { settings } = readPreferences(file)
  assert.equal(settings.muteSoundStyle, 'classic')
  assert.equal(settings.unmuteSoundStyle, 'classic')
  assert.equal(settings.muteSound, false)
  assert.equal(settings.unmuteSound, true)
  assert.equal(settings.soundVolume, 42)
  assert.equal(settings.talkPressSound, 'click')
  assert.equal(settings.talkReleaseSound, 'pulse')
})

test('ordinary mute accepts classic and short styles, while hold cues remain short', () => {
  for (const style of ['classic', 'click', 'drop', 'pulse']) {
    assert.ok(validPatch({ muteSoundStyle: style, unmuteSoundStyle: style }))
  }
  for (const invalid of ['off', '', 'other', null, true, 1]) {
    assert.equal(validPatch({ muteSoundStyle: invalid }), false)
    assert.equal(validPatch({ unmuteSoundStyle: invalid }), false)
  }
  assert.equal(validPatch({ talkPressSound: 'classic' }), false)
  assert.equal(validPatch({ talkReleaseSound: 'classic' }), false)
})

test('desktop accepts only known short cue pairs, silence and valid volume', () => {
  for (const [sound, preset] of Object.entries(talkSounds)) {
    assert.ok(validPatch({ talkPressSound: sound, talkReleaseSound: sound }))
    assert.ok(preset.duration > 0 && preset.duration < 0.1)
    assert.notDeepEqual(preset.press, preset.release)
  }
  assert.ok(validPatch({ talkPressSound: 'off', talkReleaseSound: 'off', talkSoundVolume: 0 }))
  for (const invalid of [false, null, 'unknown', '__proto__', 1]) {
    assert.equal(validPatch({ talkPressSound: invalid }), false)
    assert.equal(validPatch({ talkReleaseSound: invalid }), false)
  }
  for (const talkSoundVolume of [-1, 101, NaN, '40']) assert.equal(validPatch({ talkSoundVolume }), false)
})
