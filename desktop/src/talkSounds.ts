// Short, dry cues. Each preset has a higher press and a lower release.
export const talkSounds = {
  drop: { wave: 'sine', duration: 0.058, peak: 0.023, press: [490, 870], release: [640, 350] },
  click: { wave: 'triangle', duration: 0.032, peak: 0.028, press: [1600, 980], release: [1050, 550] },
  pulse: { wave: 'sine', duration: 0.078, peak: 0.016, press: [940, 940], release: [580, 580] },
} as const

export type TalkSound = keyof typeof talkSounds | 'off'
export type MicSound = TalkSound | 'classic'

// Users who disabled mic cues before the two modes were separated stay silent.
export function initialTalkSounds(previous: { unmuteSound?: boolean, muteSound?: boolean, soundVolume?: number } = {}) {
  return {
    talkPressSound: previous.unmuteSound === false ? 'off' : 'drop',
    talkReleaseSound: previous.muteSound === false ? 'off' : 'drop',
    talkSoundVolume: Math.min(previous.soundVolume ?? 100, 70),
  } as const
}
