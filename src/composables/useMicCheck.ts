import { ref } from 'vue'

export function useMicCheck(onFailure: () => void) {
  const checking = ref(false)
  const checkLevel = ref(0)
  const checkError = ref('')
  let context: AudioContext | undefined
  let disconnect: (() => void) | undefined

  function stopCheck() {
    disconnect?.()
    disconnect = undefined
    if (context) void context.close()
    context = undefined
    checkLevel.value = 0
    checking.value = false
  }

  function failCheck() {
    // Never resume transmission implicitly when private monitoring fails.
    onFailure()
    stopCheck()
    checkError.value = 'Проверка прервалась. Микрофон выключен для комнаты. Проверьте доступ к звуку в браузере.'
  }

  function listenTo(track: MediaStreamTrack) {
    if (!context) return
    disconnect?.()
    try {
      if (track.readyState === 'ended') throw new Error('Microphone disconnected')
      const source = context.createMediaStreamSource(new MediaStream([track]))
      const analyser = context.createAnalyser()
      analyser.fftSize = 1024
      // Replace the delay line too, so different modes never overlap.
      const delay = context.createDelay()
      delay.delayTime.value = 0.45
      const volume = context.createGain()
      volume.gain.value = 0.5
      source.connect(analyser).connect(delay).connect(volume).connect(context.destination)

      const samples = new Float32Array(analyser.fftSize)
      let frame = 0
      function measure() {
        analyser.getFloatTimeDomainData(samples)
        let power = 0
        for (const sample of samples) power += sample * sample
        const db = 10 * Math.log10(power / samples.length)
        checkLevel.value = Math.max(0, Math.min(1, (db + 60) / 60))
        frame = requestAnimationFrame(measure)
      }
      measure()
      track.addEventListener('ended', failCheck)
      disconnect = () => {
        cancelAnimationFrame(frame)
        track.removeEventListener('ended', failCheck)
        source.disconnect()
        volume.disconnect()
      }
    } catch {
      failCheck()
    }
  }

  async function toggleCheck(track: MediaStreamTrack) {
    if (checking.value) {
      stopCheck()
      return
    }
    checkError.value = ''
    checking.value = true
    try {
      const audio = new AudioContext()
      context = audio
      listenTo(track)
      if (context !== audio) return
      await audio.resume().catch(() => {
        if (context === audio) failCheck()
      })
    } catch {
      failCheck()
    }
  }

  return { checking, checkLevel, checkError, listenTo, toggleCheck, stopCheck }
}
