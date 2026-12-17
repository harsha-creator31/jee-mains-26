let sharedCtx: AudioContext | null = null;

function getCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  try {
    const AudioCtor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtor) return null;
    if (!sharedCtx) sharedCtx = new AudioCtor();
    if (sharedCtx.state === 'suspended') {
      sharedCtx.resume().catch(() => undefined);
    }
    return sharedCtx;
  } catch {
    return null;
  }
}

function playTone(
  freq: number,
  durationMs: number,
  type: OscillatorType = 'sine',
  gainPeak = 0.08,
  delaySec = 0
) {
  const ctx = getCtx();
  if (!ctx) return;
  try {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const start = ctx.currentTime + delaySec;
    const end = start + durationMs / 1000;
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    gain.gain.setValueAtTime(0.001, start);
    gain.gain.exponentialRampToValueAtTime(gainPeak, start + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, end);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(start);
    osc.stop(end + 0.01);
  } catch {
    // ignore audio failures
  }
}

export function playSfx(
  kind: 'correct' | 'wrong' | 'shoot' | 'hit' | 'victory' | 'flip',
  muted = false
) {
  if (muted) return;
  if (kind === 'correct') {
    playTone(587.33, 90, 'triangle', 0.08, 0);
    playTone(880, 140, 'triangle', 0.09, 0.07);
  } else if (kind === 'wrong') {
    playTone(220, 140, 'sawtooth', 0.06, 0);
    playTone(174.61, 180, 'sawtooth', 0.05, 0.09);
  } else if (kind === 'shoot') {
    playTone(320, 110, 'square', 0.05, 0);
  } else if (kind === 'hit') {
    playTone(659.25, 110, 'sine', 0.09, 0);
    playTone(987.77, 160, 'sine', 0.09, 0.08);
  } else if (kind === 'flip') {
    playTone(440, 60, 'sine', 0.04, 0);
  } else if (kind === 'victory') {
    playTone(523.25, 120, 'triangle', 0.08, 0);
    playTone(659.25, 120, 'triangle', 0.08, 0.1);
    playTone(783.99, 140, 'triangle', 0.09, 0.2);
    playTone(1046.5, 260, 'triangle', 0.1, 0.32);
  }
}
