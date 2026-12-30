import { ref, watch, type Ref } from 'vue'
import { useMicCheck } from './useMicCheck'
import { createNoiseFilter, type FilterMode } from '@/lib/noiseFilter'

export type NoiseMode = 'off' | 'standard' | FilterMode

function isFilter(mode: string | null): mode is FilterMode {
  // 'enhanced' is the stored preference for the original RNNoise model.
  return mode === 'enhanced' || mode === 'rnnoise-v2' || mode === 'gtcrn'
}

interface Microphone {
  input: MediaStreamTrack
  roomTrack?: MediaStreamTrack
  temporary?: boolean
  filter?: Awaited<ReturnType<typeof createNoiseFilter>>
}

function release(mic?: Microphone) {
  if (!mic) return
  mic.input.onended = null
  if (mic.roomTrack) mic.roomTrack.onended = null
  mic.roomTrack?.stop()
  mic.input.stop()
  return mic.filter?.close()
}

function constraints(mode: NoiseMode): MediaTrackConstraints {
  return {
    noiseSuppression: mode === 'standard',
    echoCancellation: mode !== 'off',
    autoGainControl: mode !== 'off',
  }
}

function matchesSuppression(track: MediaStreamTrack, mode: NoiseMode) {
  const { noiseSuppression } = track.getSettings()
  return noiseSuppression === undefined || noiseSuppression === (mode === 'standard')
}

function processingNotice(track: MediaStreamTrack, mode: NoiseMode) {
  if (!matchesSuppression(track, mode)) {
    if (isFilter(mode)) return 'Браузер оставил своё шумоподавление включённым поверх фильтра.'
    return mode === 'off'
      ? 'Браузер оставил шумоподавление включённым.'
      : 'Браузер не включил штатное шумоподавление.'
  }
  const { echoCancellation, autoGainControl } = track.getSettings()
  const enabled = mode !== 'off'
  if (echoCancellation !== undefined && echoCancellation !== enabled) {
    return 'Браузер не изменил настройку эхоподавления.'
  }
  if (autoGainControl !== undefined && autoGainControl !== enabled) {
    return 'Браузер не изменил автоматическую регулировку громкости.'
  }
  return ''
}

function failureMessage(reason: string, error: unknown) {
  const detail = error instanceof Error ? error.message || error.name : ''
  return detail ? `${reason} (${detail})` : reason
}

async function capture(mode: NoiseMode, signal: AbortSignal, current?: MediaStreamTrack) {
  signal.throwIfAborted()
  const audio = constraints(mode)
  if (current) {
    // A preference can silently reuse the old Chrome audio source and its processing.
    const { deviceId } = current.getSettings()
    if (deviceId) audio.deviceId = { exact: deviceId }
    if (navigator.mediaDevices.getSupportedConstraints().noiseSuppression) {
      audio.noiseSuppression = { exact: mode === 'standard' }
    }
  }
  const stream = await navigator.mediaDevices.getUserMedia({ audio })
  const track = stream.getAudioTracks()[0]
  if (!track) throw new Error('No microphone track')
  if (signal.aborted) {
    track.stop()
    signal.throwIfAborted()
  }
  if (current && !matchesSuppression(track, mode)) {
    track.stop()
    throw new DOMException('Браузер сохранил прежнее шумоподавление.', 'OverconstrainedError')
  }
  return track
}

export function useMicrophone(
  isMuted: Readonly<Ref<boolean>>,
  replaceAudio: (track: MediaStreamTrack) => Promise<void>,
  onInputLost: () => void,
  muteForSafety: () => void,
) {
  const supportsStandard = !!navigator.mediaDevices?.getSupportedConstraints().noiseSuppression
  const defaultMode = supportsStandard ? 'standard' : 'off'
  const saved = localStorage.getItem('noiseSuppressionMode')
  const noiseMode = ref<NoiseMode>(saved === 'off' || isFilter(saved) ? saved : defaultMode)
  const { checking, checkLevel, checkError, listenTo, toggleCheck, stopCheck } = useMicCheck(muteForSafety)
  const noisePending = ref(false)
  const noiseNotice = ref('')
  let active: Microphone | undefined
  let pending: Microphone | undefined
  let session = new AbortController()

  // A worklet's output can stay live after the physical device is gone.
  function watchDevice(mic: Microphone) {
    function ended() {
      if (mic !== active) return
      muteForSafety()
      stopMicrophone()
      onInputLost()
      noiseNotice.value = 'Микрофон отключён. Подключите устройство и войдите в комнату заново.'
    }
    mic.input.onended = ended
    if (mic.roomTrack) mic.roomTrack.onended = ended
    // The device could have disappeared while loading the filter or replacing senders.
    if (mic.input.readyState === 'ended' || mic.roomTrack?.readyState === 'ended') ended()
  }

  function syncMute() {
    // A sender can still be using the old track until replaceTrack resolves.
    for (const mic of [active, pending]) {
      if (!mic) continue
      // Only a separate, independently muted clone ever goes to WebRTC.
      if (mic.roomTrack) mic.roomTrack.enabled = !mic.temporary && !checking.value && !isMuted.value
      mic.input.enabled = !mic.temporary && (checking.value || !isMuted.value)
      if (mic.filter) mic.filter.track.enabled = mic.input.enabled
    }
  }

  watch([isMuted, checking], syncMute, { flush: 'sync' })
  watch(isMuted, muted => {
    if (!muted) checkError.value = ''
  })

  function toggleMicCheck() {
    if (active?.roomTrack) void toggleCheck(active.filter?.track ?? active.input)
  }

  async function handleFilterError() {
    if (!active?.filter) return
    await setNoiseMode(defaultMode)
    noiseNotice.value = 'Фильтр остановился. Проверьте режим шумоподавления.'
  }

  async function startMicrophone() {
    const { signal } = session
    const mic = await capture(noiseMode.value, signal)
    if (signal.aborted) {
      mic.stop()
      return
    }
    active = { input: mic }
    syncMute()
    noiseNotice.value = processingNotice(mic, noiseMode.value)
    if (isFilter(noiseMode.value)) {
      noisePending.value = true
      try {
        const filter = await createNoiseFilter(noiseMode.value, handleFilterError, signal)
        if (signal.aborted) {
          filter.close()
          return
        }
        active.filter = filter
        filter.connect(mic)
        syncMute()
      } catch (error) {
        if (signal.aborted) return
        active.filter?.close()
        active.filter = undefined
        console.warn('[Microphone] Failed to start filter', error)
        await mic.applyConstraints(constraints(defaultMode)).catch(console.warn)
        if (signal.aborted) return
        noiseMode.value = mic.getSettings().noiseSuppression ? 'standard' : 'off'
        noiseNotice.value = failureMessage('Не удалось запустить фильтр.', error)
      } finally {
        if (!signal.aborted) noisePending.value = false
      }
    }
    if (signal.aborted) return
    active.roomTrack = (active.filter?.track ?? mic).clone()
    watchDevice(active)
    if (signal.aborted) return
    syncMute()
    return active.roomTrack
  }

  async function installSource(next: Microphone, signal: AbortSignal) {
    if (signal.aborted) {
      await release(next)
      signal.throwIfAborted()
    }
    const previous = active
    pending = next
    syncMute()
    try {
      next.filter?.connect(next.input)
      const output = next.filter?.track ?? next.input
      next.roomTrack = output.clone()
      syncMute()
      await replaceAudio(next.roomTrack)
      signal.throwIfAborted()
      active = next
      pending = undefined
      watchDevice(next)
      listenTo(output)
      await release(previous)
    } catch (error) {
      if (!signal.aborted) {
        pending = undefined
        await release(next)
      }
      throw error
    }
  }

  async function nextInput(current: Microphone, mode: NoiseMode, signal: AbortSignal) {
    signal.throwIfAborted()
    const { input } = current
    if (isFilter(mode) && current.filter && input.readyState === 'live' && matchesSuppression(input, mode)) {
      // The local models share capture settings. Each owns a clone so the
      // previous filter can be released without interrupting the new one.
      return input.clone()
    }
    if (current.temporary || noiseMode.value === 'off' || mode === 'off') {
      return capture(mode, signal, input)
    }
    // Chrome may retain processing settings briefly after track.stop().
    // Reopen through Off with a silent track, without persisting it.
    const raw = await capture('off', signal, input)
    await installSource({ input: raw, temporary: true }, signal)
    await new Promise(resolve => setTimeout(resolve, 200))
    return capture(mode, signal, raw)
  }

  async function switchSource(mode: NoiseMode, signal: AbortSignal) {
    signal.throwIfAborted()
    if (!active) return
    // Keep the current sound live until the new worklet has finished loading.
    const filter = isFilter(mode) ? await createNoiseFilter(mode, handleFilterError, signal) : undefined
    let input: MediaStreamTrack
    try {
      if (filter) filter.track.enabled = false
      input = await nextInput(active, mode, signal)
    } catch (error) {
      await filter?.close()
      throw error
    }
    await installSource({ input, filter }, signal)
  }

  async function setNoiseMode(mode: NoiseMode) {
    if (!active || noisePending.value || (mode === noiseMode.value && !active.temporary)) return
    const { signal } = session
    const previousMode = noiseMode.value
    noisePending.value = true
    noiseNotice.value = ''
    try {
      await switchSource(mode, signal)
      if (signal.aborted) return
      noiseMode.value = mode
      noiseNotice.value = processingNotice(active.input, mode)
    } catch (error) {
      if (signal.aborted) return
      console.warn('[Microphone] Failed to switch noise suppression', error)
      noiseNotice.value = failureMessage('Не удалось переключить шумоподавление.', error)
      if (active.temporary && previousMode !== 'off') {
        try {
          await switchSource(previousMode, signal)
        } catch {
          if (signal.aborted) return
          // Keep the room muted if neither processed source can be opened.
          noiseMode.value = 'off'
          noiseNotice.value = 'Микрофон приостановлен. Выберите режим ещё раз.'
        }
      }
      return
    } finally {
      if (!signal.aborted) noisePending.value = false
    }
    try {
      localStorage.setItem('noiseSuppressionMode', mode)
    } catch {
      noiseNotice.value = 'Режим включён, но браузер не сохранил выбор.'
    }
  }

  function stopMicrophone() {
    session.abort()
    session = new AbortController()
    release(pending)
    release(active)
    pending = undefined
    active = undefined
    stopCheck()
    noisePending.value = false
    noiseNotice.value = ''
  }

  return {
    noiseMode, noisePending, noiseNotice, supportsStandard, setNoiseMode,
    startMicrophone, stopMicrophone,
    checking, checkLevel, checkError, toggleMicCheck, stopCheck,
  }
}
