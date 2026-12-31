import limits from '../../server/chatLimits.json'

export const extensions = [...limits.imageExtensions, ...limits.documentExtensions]
export const acceptedFiles = extensions.map(extension => '.' + extension).join(',')

export function fileSize(bytes: number) {
  if (bytes < 1024) return `${bytes} Б`
  if (bytes < 1024 ** 2) return `${Math.ceil(bytes / 1024)} КБ`
  const size = (bytes / 1024 ** 2).toLocaleString('ru-RU', { maximumFractionDigits: 1 })
  return `${size} МБ`
}

export function fileExtension(name: string) {
  const dot = name.lastIndexOf('.')
  return dot > 0 ? name.slice(dot + 1).toLowerCase() : ''
}

export function pastedFile(data: DataTransfer) {
  const file = data.files[0] ?? Array.from(data.items).find(item => item.kind === 'file')?.getAsFile()
  if (!file || fileExtension(file.name)) return file
  // Some browsers provide a nameless screenshot on paste.
  const extension = file.type.split('/')[1]
  if (!file.type.startsWith('image/') || !extension || !limits.imageExtensions.includes(extension)) return file
  return new File([file], `image.${extension}`, { type: file.type })
}
