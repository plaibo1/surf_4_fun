import { clientPlatform } from '@/lib/clientPlatform'

export const chromeExtensionUrl = 'https://chromewebstore.google.com/detail/eoghhijkmllnkklhgajlnchgifpdifpp?utm_source=item-share-cb'
export const platform = clientPlatform(navigator)
export const downloadLabel = platform === 'mac' ? 'Скачать для macOS'
  : platform === 'windows' ? 'Скачать для Windows' : 'Скачать приложение'
