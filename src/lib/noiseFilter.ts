import workletUrl from '@sapphi-red/web-noise-suppressor/rnnoiseWorklet.js?url'
import url from '@sapphi-red/web-noise-suppressor/rnnoise.wasm?url'
import simdUrl from '@sapphi-red/web-noise-suppressor/rnnoise_simd.wasm?url'
import gtcrnWorkletUrl from '@sapphi-red/web-noise-suppressor/gtcrnWorklet.js?url'
import gtcrnUrl from '@sapphi-red/web-noise-suppressor/gtcrn.wasm?url'
import updatedWorkletUrl from './rnnoiseV2.worklet.ts?worker&url'

export type FilterMode = 'enhanced' | 'rnnoise-v2' | 'gtcrn'

async function createProcessor(context: AudioContext, mode: FilterMode, signal: AbortSignal) {
  if (mode === 'rnnoise-v2') {
    await context.audioWorklet.addModule(updatedWorkletUrl)
    signal.throwIfAborted()
    const node = new AudioWorkletNode(context, mode, { outputChannelCount: [1] })
    await new Promise<void>((resolve, reject) => {
      node.onprocessorerror = () => reject(new Error('Ошибка запуска RNNoise 0.2'))
      node.port.onmessage = ({ data }) => data === 'ready' ? resolve() : reject(new Error(data))
    })
    node.port.onmessage = null
    return { node, destroy: () => node.port.postMessage('destroy') }
  }

  const library = await import('@sapphi-red/web-noise-suppressor')
  const gtcrn = mode === 'gtcrn'
  const [wasmBinary] = await Promise.all([
    gtcrn ? library.loadGtcrn({ url: gtcrnUrl }, { signal }) : library.loadRnnoise({ url, simdUrl }, { signal }),
    context.audioWorklet.addModule(gtcrn ? gtcrnWorkletUrl : workletUrl),
  ])
  signal.throwIfAborted()
  if (!WebAssembly.validate(wasmBinary)) throw new Error('Браузер не смог загрузить модель WebAssembly.')
  const Worklet = gtcrn ? library.GtcrnWorkletNode : library.RnnoiseWorkletNode
  const node = new Worklet(context, { wasmBinary, maxChannels: 1 })
  return { node, destroy: () => node.destroy() }
}

export async function createNoiseFilter(mode: FilterMode, onError: () => void, session: AbortSignal) {
  const signal = AbortSignal.any([session, AbortSignal.timeout(15000)])
  const context = new AudioContext({ sampleRate: 48000 })
  try {
    signal.throwIfAborted()
    if (context.sampleRate !== 48000) throw new Error('Нужна частота 48 кГц.')
    // Autoplay restrictions can leave resume() pending indefinitely on a direct room link.
    const [{ node, destroy }] = await Promise.race([
      Promise.all([createProcessor(context, mode, signal), context.resume()]),
      new Promise<never>((_, reject) => {
        signal.addEventListener('abort', () => reject(signal.reason), { once: true })
      }),
    ])
    let source: MediaStreamAudioSourceNode | undefined
    const destination = context.createMediaStreamDestination()
    destination.channelCount = 1
    node.channelCount = 1
    node.channelCountMode = 'explicit'
    node.onprocessorerror = onError
    node.connect(destination)
    const track = destination.stream.getAudioTracks()[0]!
    return {
      track,
      connect(input: MediaStreamTrack) {
        source = context.createMediaStreamSource(new MediaStream([input]))
        source.connect(node)
      },
      close() {
        node.onprocessorerror = null
        source?.disconnect()
        node.disconnect()
        destroy()
        track.stop()
        return context.close().catch(error => console.warn('[Microphone] Failed to close audio context', error))
      },
    }
  } catch (error) {
    void context.close()
    throw error
  }
}
