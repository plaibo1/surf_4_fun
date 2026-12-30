import { ipcRenderer } from 'electron'

interface Source {
  id: string
  name: string
  preview: string
}

// Keep even the source names and thumbnails inside this local window.
ipcRenderer.once('picker:sources', (_, sources: Source[]) => {
  const list = document.querySelector('main')!
  for (const [prefix, label] of [['screen:', 'Экраны'], ['window:', 'Окна']] as const) {
    const items = sources.filter(source => source.id.startsWith(prefix))
    if (!items.length) continue
    const heading = document.createElement('h2')
    heading.textContent = label
    const group = document.createElement('section')
    for (const source of items) {
      const choice = document.createElement('button')
      const image = document.createElement('img')
      image.alt = ''
      image.src = source.preview
      choice.title = source.name
      choice.append(image, source.name)
      choice.onclick = () => ipcRenderer.send('picker:choose', source.id)
      group.append(choice)
    }
    list.append(heading, group)
  }
})

window.addEventListener('DOMContentLoaded', () => {
  const cancel = () => ipcRenderer.send('picker:choose', null)
  document.getElementById('cancel')!.onclick = cancel
  window.addEventListener('keydown', event => {
    if (event.key === 'Escape') cancel()
  })
})
