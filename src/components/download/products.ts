import { clientPlatform } from '@/lib/clientPlatform'

export { chromeExtensionUrl } from '../../../desktop/src/chromeExtension'

export const platform = clientPlatform(navigator)
export const downloadLabel = platform === 'mac' ? 'Скачать для macOS'
  : platform === 'windows' ? 'Скачать для Windows' : 'Скачать приложение'
