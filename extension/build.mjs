import { execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { zipSync } from 'fflate'

const source = new URL('./chrome/', import.meta.url)
const output = new URL('./dist/', import.meta.url)
const read = file => readFileSync(new URL(file, source))
const manifest = JSON.parse(read('manifest.json'))
const hosts = manifest.host_permissions
const matches = manifest.content_scripts[0].matches
if (hosts.length !== 1 || hosts[0] !== 'https://jamalvoice.mooo.com/*' ||
    matches.length !== 1 || matches[0] !== hosts[0]) {
  throw new Error('Check the Surf 4 Fun domain before packaging')
}

// Keep store assets, development permissions and unrelated local files out of the upload.
const files = [
  'manifest.json', 'background.js', 'rooms.js', 'room.js', 'shortcut.js', 'popup.html', 'popup.css', 'popup.js',
  ...Object.values(manifest.icons), 'icons/LICENSE.txt',
]
const contents = {}
for (const file of files) {
  if (file.endsWith('.js')) {
    execFileSync(process.execPath, ['--check', fileURLToPath(new URL(file, source))])
  }
  contents[file] = read(file)
}

if (process.argv.includes('--dev')) {
  const local = new URL('localhost/', output)
  mkdirSync(new URL('icons/', local), { recursive: true })
  manifest.host_permissions = manifest.content_scripts[0].matches = ['http://localhost/*']
  manifest.homepage_url = 'http://localhost:5173/'
  manifest.name += ' (localhost)'
  contents['manifest.json'] = JSON.stringify(manifest, null, 2)
  for (const [file, data] of Object.entries(contents)) writeFileSync(new URL(file, local), data)
  console.log(fileURLToPath(local))
} else {
  mkdirSync(output, { recursive: true })
  const archive = new URL(`surf-4-fun-mic-${manifest.version}.zip`, output)
  writeFileSync(archive, zipSync(contents, { mtime: new Date(2020, 0, 1) }))
  console.log(fileURLToPath(archive))
}
