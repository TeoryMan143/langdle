/** Short tunes synthesized with Web Audio: no audio files to ship. */
const TUNES = {
  win: {
    wave: 'triangle',
    step: 0.11,
    notes: [523.25, 659.25, 783.99, 1046.5],
  },
  lose: { wave: 'sine', step: 0.22, notes: [392, 349.23, 311.13, 261.63] },
} as const;

let context: AudioContext | undefined;

/**
 * Creates (or wakes) the audio context. iOS Safari only lets it start inside a
 * user gesture, so call this synchronously from the click, before any await.
 */
export function primeAudio() {
  try {
    context ??= new AudioContext();
    void context.resume();
  } catch {
    // No Web Audio: the game goes on silently.
  }
}

export function playTune(name: keyof typeof TUNES) {
  primeAudio();

  const ctx = context;

  if (!ctx) {
    return;
  }

  const { wave, step, notes } = TUNES[name];
  const start = ctx.currentTime;

  notes.forEach((frequency, i) => {
    const at = start + i * step;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = wave;
    osc.frequency.value = frequency;
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(0.2, at + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + step * 2);
    osc.connect(gain).connect(ctx.destination);
    osc.start(at);
    osc.stop(at + step * 2);
  });
}
