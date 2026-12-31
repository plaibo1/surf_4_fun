import { shallowRef, watch, watchEffect, type Ref } from 'vue'
import type { Socket } from 'socket.io-client'
import sounds from '../../server/soundboard.json'

export type SoundId = keyof typeof sounds

const soundIds = Object.keys(sounds) as SoundId[]
const volumeKey = 'surf4fun_soundboard_volume'
const defaultVolume = 60

function readVolume() {
  try {
    const saved = Number(localStorage.getItem(volumeKey) ?? defaultVolume)
    if (saved >= 0 && saved <= 100) return saved
  } catch {
    // Storage may be disabled in a private window.
  }
  return defaultVolume
}

export function useSoundboard(
  socket: Ref<Socket | null>,
  isConnected: Ref<boolean>,
  isTotalMuted: Ref<boolean>,
  initAudioContext: () => AudioContext,
) {
  const soundboardVolume = shallowRef(readVolume())
  const activeSound = shallowRef<SoundId | null>(null)

  watch(soundboardVolume, (volume) => {
    try {
      localStorage.setItem(volumeKey, String(volume))
    } catch (error) {
      console.warn('[Soundboard] Failed to save volume', error)
    }
  })

  watch([socket, isConnected], ([client, connected], _, onCleanup) => {
    if (!client || !connected) return

    const context = initAudioContext()
    const output = context.createGain()
    output.connect(context.destination)
    const stopVolume = watchEffect(() => {
      output.gain.value = isTotalMuted.value ? 0 : soundboardVolume.value / 100
    })

    const controller = new AbortController()
    const { signal } = controller
    // A saved name and an invite can bypass the usual click on "Join".
    if (context.state === 'suspended') {
      const options = { once: true, capture: true, signal }
      window.addEventListener('click', initAudioContext, options)
      window.addEventListener('keydown', initAudioContext, options)
    }

    const buffers = new Map<SoundId, Promise<AudioBuffer | null>>()
    let current: { source: AudioBufferSourceNode, fade: GainNode } | null = null
    let sequence = 0
    let startAfter = 0

    function load(id: SoundId) {
      const cached = buffers.get(id)
      if (cached) return cached
      const buffer = fetch(sounds[id], { signal })
        .then(response => {
          if (!response.ok) throw new Error(response.statusText)
          return response.arrayBuffer()
        })
        .then(data => context.decodeAudioData(data))
        .catch(error => {
          if (!signal.aborted) console.warn('[Soundboard] Failed to load', id, error)
          buffers.delete(id)
          return null
        })
      buffers.set(id, buffer)
      return buffer
    }

    function stopPlayback() {
      if (!current) return
      // Avoid a click when interrupting a waveform away from a zero crossing.
      const now = context.currentTime
      startAfter = now + 0.005
      current.fade.gain.setValueAtTime(1, now)
      current.fade.gain.linearRampToValueAtTime(0, startAfter)
      current.source.stop(startAfter)
      current = null
      activeSound.value = null
    }

    async function play(id: SoundId) {
      if (!soundIds.includes(id)) return
      stopPlayback()
      const request = ++sequence
      const buffer = await load(id)
      // Another click or a room change can overtake the first decode.
      if (!buffer || signal.aborted || request !== sequence || context.state !== 'running') return

      const source = context.createBufferSource()
      const fade = context.createGain()
      source.buffer = buffer
      source.connect(fade).connect(output)
      source.onended = () => {
        source.disconnect()
        fade.disconnect()
        if (current?.source !== source) return
        current = null
        activeSound.value = null
      }
      current = { source, fade }
      activeSound.value = id
      source.start(Math.max(context.currentTime, startAfter))
    }

    soundIds.forEach(load)
    client.on('room-sound', play)
    onCleanup(() => {
      client.off('room-sound', play)
      controller.abort()
      stopPlayback()
      stopVolume()
      output.disconnect()
    })
  }, { flush: 'sync' })

  function playSound(id: SoundId) {
    if (!isConnected.value || !socket.value?.connected) return
    initAudioContext()
    socket.value.emit('play-sound', id)
  }

  return { playSound, activeSound, soundboardVolume }
}
