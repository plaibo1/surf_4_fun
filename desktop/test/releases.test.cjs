const test = require('node:test')
const assert = require('node:assert/strict')
const { installerUrl, latestDesktopVersion } = require('../dist/releases')

const names = ['Surf4Fun-mac-arm64.dmg', 'Surf4Fun-mac-x64.dmg', 'Surf4Fun-win-x64.exe']
const release = {
  draft: false, prerelease: false, tag_name: 'desktop-v1.12.3',
  assets: names.map(name => ({ name, state: 'uploaded', size: 1024 })),
}

test('desktop reads only a complete stable release from the public GitHub API', async t => {
  const signal = new AbortController().signal
  let body = release
  t.mock.method(global, 'fetch', async (url, options) => {
    assert.equal(url, 'https://api.github.com/repos/plaibo1/surf_4_fun/releases/latest')
    assert.equal(options.signal, signal)
    assert.equal(options.redirect, 'error')
    return Response.json(body)
  })
  assert.equal(await latestDesktopVersion(signal), '1.12.3')
  for (const diff of [
    { draft: true }, { prerelease: true }, { tag_name: 'v1.12.3' }, { tag_name: 'desktop-v01.0.0' },
    { tag_name: 'desktop-v1.2.3-beta' }, { tag_name: 'desktop-v1.2.3/extra' },
    { assets: release.assets.slice(1) },
    { assets: release.assets.map(asset => ({ ...asset, state: 'new' })) },
    { assets: release.assets.map(asset => ({ ...asset, size: 0 })) },
  ]) {
    body = { ...release, ...diff }
    await assert.rejects(latestDesktopVersion(signal))
  }
})

test('no full release is different from a GitHub outage or rate limit', async t => {
  let status = 404
  t.mock.method(global, 'fetch', async () => new Response(null, { status }))
  const signal = new AbortController().signal
  assert.equal(await latestDesktopVersion(signal), null)
  for (status of [403, 429, 500]) await assert.rejects(latestDesktopVersion(signal), /GitHub Releases/)
})

test('permanent download links and version-specific updates use only the expected installers', () => {
  const base = 'https://github.com/plaibo1/surf_4_fun/releases'
  for (const [index, target] of ['mac-arm64', 'mac-x64', 'win-x64'].entries()) {
    assert.equal(installerUrl(target), `${base}/latest/download/${names[index]}`)
    assert.equal(installerUrl(target, '1.12.3'), `${base}/download/desktop-v1.12.3/${names[index]}`)
  }
  assert.throws(() => installerUrl('win-x64', '../bad'))
})
