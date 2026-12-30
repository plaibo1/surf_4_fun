export const commandName = 'toggle-microphone'

const modifiers = new Map([
  ['⌘', 'metaKey'], ['Command', 'metaKey'], ['Cmd', 'metaKey'],
  ['⇧', 'shiftKey'], ['Shift', 'shiftKey'],
  ['⌃', 'ctrlKey'], ['Ctrl', 'ctrlKey'], ['Control', 'ctrlKey'],
  ['⌥', 'altKey'], ['Alt', 'altKey'], ['Option', 'altKey'],
])

// Chrome returns e.g. "⌘J" on macOS and "Ctrl+Shift+1" on Windows.
// Never guess a layout for an unsupported key. Chrome still handles it natively.
export function parseShortcut(shortcut) {
  const labels = shortcut.replace(/([⌘⇧⌃⌥])/gu, '$1+').split('+').filter(Boolean)
  const keys = labels.map(label => ({ label, modifier: modifiers.get(label) }))
  const last = keys.at(-1)?.label.toUpperCase()
  const code = /^[A-Z]$/.test(last) ? 'Key' + last : /^[0-9]$/.test(last) ? 'Digit' + last : null
  const prefix = keys.slice(0, -1)
  if (!code || prefix.some(key => !key.modifier)) return { shortcut, keys }

  const match = { code, metaKey: false, altKey: false, ctrlKey: false, shiftKey: false }
  for (const key of prefix) match[key.modifier] = true
  return match.metaKey || match.ctrlKey || match.altKey ? { shortcut, keys, match } : { shortcut, keys }
}

export async function getBinding() {
  const commands = await chrome.commands.getAll()
  const lookup = name => commands.find(command => command.name === name)?.shortcut || ''
  return { ...parseShortcut(lookup(commandName)), action: lookup('_execute_action') }
}
