import { Rnnoise, type DenoiseState } from '@shiguredo/rnnoise-wasm'

declare class AudioWorkletProcessor {
  readonly port: MessagePort
}
declare function registerProcessor(name: string, processor: typeof AudioWorkletProcessor): void

// The embedded Emscripten loader checks for a window or worker before loading
// its inline WASM. AudioWorklet has neither. Scope the marker to that check.
function loadModel() {
  const scope = globalThis as { WorkerGlobalScope?: unknown }
  if ('WorkerGlobalScope' in scope) return Rnnoise.load()
  scope.WorkerGlobalScope = AudioWorkletProcessor
  try {
    return Rnnoise.load()
  } finally {
    delete scope.WorkerGlobalScope
  }
}

class RnnoiseProcessor extends AudioWorkletProcessor {
  private state?: DenoiseState
  private frame = new Float32Array(0)
  private cursor = 0

  constructor() {
    super()
    loadModel().then(model => {
      this.frame = new Float32Array(model.frameSize)
      this.state = model.createDenoiseState()
      this.port.postMessage('ready')
    }).catch(error => this.port.postMessage(String(error)))
    this.port.onmessage = () => {
      this.state?.destroy()
      this.state = undefined
      this.port.close()
    }
  }

  process(inputs: Float32Array[][], outputs: Float32Array[][]) {
    const input = inputs[0]?.[0]
    const output = outputs[0]?.[0]
    if (!input || !output || !this.state) return true

    // Reuse the processed 10 ms frame while collecting the next one.
    // Web Audio uses normalized floats, RNNoise expects 16-bit PCM levels.
    for (let i = 0; i < input.length; i++) {
      output[i] = this.frame[this.cursor]! / 32768
      this.frame[this.cursor++] = input[i]! * 32768
      if (this.cursor === this.frame.length) {
        this.state.processFrame(this.frame)
        this.cursor = 0
      }
    }
    return true
  }
}

registerProcessor('rnnoise-v2', RnnoiseProcessor)
