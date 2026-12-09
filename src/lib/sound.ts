/** Tiny Web Audio sound effects. Every call is a no-op when sound is off or unsupported. */
let ctx: AudioContext | null = null;

function audio(): AudioContext | null {
  if (ctx) return ctx;
  const w = window as unknown as { AudioContext?: typeof AudioContext; webkitAudioContext?: typeof AudioContext };
  const Ctor = w.AudioContext ?? w.webkitAudioContext;
  if (!Ctor) return null;
  try { ctx = new Ctor(); } catch { return null; }
  return ctx;
}

function tone(on: boolean, freq: number, ms: number, gain: number, type: OscillatorType = "sine", delayMs = 0) {
  if (!on) return;
  const a = audio();
  if (!a) return;
  try {
    if (a.state === "suspended") void a.resume();
    const t0 = a.currentTime + delayMs / 1000, o = a.createOscillator(), g = a.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t0);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(gain, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + ms / 1000);
    o.connect(g).connect(a.destination);
    o.start(t0); o.stop(t0 + ms / 1000 + 0.03);
  } catch { /* audio is optional */ }
}

export const sfx = {
  tick: (on: boolean) => tone(on, 540, 45, 0.035, "triangle"),
  chosen: (on: boolean) => { tone(on, 392, 220, 0.07, "sine"); tone(on, 523, 260, 0.07, "sine", 110); tone(on, 659, 420, 0.06, "sine", 230); },
  shuffle: (on: boolean) => { for (let i = 0; i < 6; i++) tone(on, 180 + i * 25, 55, 0.03, "sawtooth", i * 55); },
  flip: (on: boolean) => { tone(on, 300, 120, 0.05, "triangle"); tone(on, 460, 160, 0.04, "triangle", 70); },
  confirm: (on: boolean) => { tone(on, 520, 110, 0.05, "sine"); tone(on, 780, 160, 0.05, "sine", 90); },
};
