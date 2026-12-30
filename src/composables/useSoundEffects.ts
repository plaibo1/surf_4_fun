import { ref } from 'vue';

export function useSoundEffects() {
  const audioContext = ref<AudioContext | null>(null);

  function initAudioContext() {
    if (!audioContext.value) {
      audioContext.value = new (window.AudioContext || (window as any).webkitAudioContext)();
    }
    
    if (audioContext.value.state === 'suspended') {
      audioContext.value.resume().catch(err => {
        console.warn('AudioContext resume failed:', err);
      });
    }
    return audioContext.value;
  }

  /**
   * Создает мягкий синтезированный звук
   */
  function createChime(freqs: number[], startTime: number, duration: number, isLeaving = false, volume = 1) {
    const ctx = initAudioContext();
    const mainGain = ctx.createGain();
    const filter = ctx.createBiquadFilter();

    // Настройка мягкого фильтра (Low-pass)
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(isLeaving ? 1000 : 2000, startTime);
    filter.frequency.exponentialRampToValueAtTime(200, startTime + duration);

    mainGain.gain.setValueAtTime(0, startTime);
    mainGain.gain.linearRampToValueAtTime(0.15 * volume, startTime + 0.02);
    mainGain.gain.exponentialRampToValueAtTime(0.001 * volume, startTime + duration);

    freqs.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const oscGain = ctx.createGain();
      
      // Смешиваем triangle (мягкий) и sine (чистый)
      osc.type = i === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, startTime);
      
      // Небольшая расстройка для "живого" звука
      if (i > 0) osc.frequency.setValueAtTime(freq + (i * 2), startTime);

      oscGain.gain.setValueAtTime(0.1, startTime);
      
      osc.connect(oscGain);
      oscGain.connect(filter);
      
      osc.start(startTime);
      osc.stop(startTime + duration);
      
      osc.onended = () => {
        osc.disconnect();
        oscGain.disconnect();
      };
    });

    filter.connect(mainGain);
    mainGain.connect(ctx.destination);

    // Добавляем микро-эхо (Feedback Delay)
    const delay = ctx.createDelay();
    const delayGain = ctx.createGain();
    delay.delayTime.value = 0.15;
    delayGain.gain.value = 0.2;

    mainGain.connect(delay);
    delay.connect(delayGain);
    delayGain.connect(ctx.destination);
  }

  function playJoinSound() {
    const ctx = initAudioContext();
    const now = ctx.currentTime;
    // Мажорный интервал: G5 (783.99), C6 (1046.50)
    createChime([783.99, 1046.50], now, 0.6);
  }

  function playLeaveSound() {
    const ctx = initAudioContext();
    const now = ctx.currentTime;
    // Нисходящий "пустой" интервал: C5 (523.25), G4 (392.00)
    createChime([523.25, 392.00], now, 0.5, true);
  }

  function playMuteSound(ctx: AudioContext, volume: number) {
    const now = ctx.currentTime;
    // Два сухих щелчка без эха. Второй звучит ниже и сильнее, как закрытие защёлки.
    const clicks = [
      { offset: 0, from: 740, to: 700, peak: 0.012, duration: 0.078 },
      { offset: 0.1, from: 512, to: 330, peak: 0.019, duration: 0.13 },
    ];

    for (const { offset, from, to, peak, duration } of clicks) {
      const start = now + offset;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(from, start);
      osc.frequency.exponentialRampToValueAtTime(to, start + 0.014);
      gain.gain.setValueAtTime(0, start);
      gain.gain.linearRampToValueAtTime(peak * volume, start + 0.004);
      gain.gain.exponentialRampToValueAtTime(peak * volume * 0.55, start + duration * 0.3);
      gain.gain.exponentialRampToValueAtTime(0.00001, start + duration);

      osc.connect(gain).connect(ctx.destination);
      osc.start(start);
      osc.stop(start + duration);
    }
  }

  function playMicSound(muted: boolean, volume = 1) {
    if (volume <= 0) return;
    const ctx = initAudioContext();
    if (muted) return playMuteSound(ctx, volume);

    const now = ctx.currentTime;
    createChime([520], now, 0.1, false, volume);
    createChime([820], now + 0.08, 0.12, false, volume);
  }

  return {
    playJoinSound,
    playLeaveSound,
    playMicSound,
    initAudioContext
  };
}
