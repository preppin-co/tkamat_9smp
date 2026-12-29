/**
 * Sound Engine Prosedural Berbasis Web Audio API Murni (Zero External MP3 Assets)
 * - 0 ms latensi, bekerja 100% offline & di semua browser modern
 * - Preferensi mute/unmute tersimpan di localStorage (`tka_sound_enabled`, default `true`)
 */

export const SOUND_ENABLED_STORAGE_KEY = 'tka_sound_enabled';

let sharedAudioContext: AudioContext | null = null;
let noiseBufferCache: AudioBuffer | null = null;
let fallbackSoundEnabled = true;

function getAudioContextConstructor(): typeof AudioContext | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    AudioContext?: typeof AudioContext;
    webkitAudioContext?: typeof AudioContext;
  };
  return win.AudioContext ?? win.webkitAudioContext ?? null;
}

function getOrCreateAudioContext(): AudioContext | null {
  const Ctor = getAudioContextConstructor();
  if (!Ctor) return null;

  if (!sharedAudioContext || sharedAudioContext.state === 'closed') {
    try {
      sharedAudioContext = new Ctor();
      noiseBufferCache = null;
    } catch {
      return null;
    }
  }
  return sharedAudioContext;
}

function getWhiteNoiseBuffer(ctx: AudioContext): AudioBuffer {
  if (noiseBufferCache && noiseBufferCache.sampleRate === ctx.sampleRate) {
    return noiseBufferCache;
  }
  const durationSec = 0.6;
  const frameCount = Math.floor(ctx.sampleRate * durationSec);
  const buffer = ctx.createBuffer(1, frameCount, ctx.sampleRate);
  const channel = buffer.getChannelData(0);
  for (let i = 0; i < frameCount; i += 1) {
    channel[i] = Math.random() * 2 - 1;
  }
  noiseBufferCache = buffer;
  return buffer;
}

/**
 * Membaca preferensi suara siswa dari localStorage (`tka_sound_enabled`, default `true`).
 */
export function isSoundEnabled(): boolean {
  if (typeof window === 'undefined' || typeof window.localStorage === 'undefined') {
    return fallbackSoundEnabled;
  }
  try {
    const raw = window.localStorage.getItem(SOUND_ENABLED_STORAGE_KEY);
    if (raw === null) return true;
    return raw !== 'false';
  } catch {
    return fallbackSoundEnabled;
  }
}

/**
 * Menyimpan preferensi suara siswa ke localStorage (`tka_sound_enabled`).
 */
export function setSoundEnabled(enabled: boolean): void {
  fallbackSoundEnabled = Boolean(enabled);
  if (typeof window === 'undefined' || typeof window.localStorage === 'undefined') {
    return;
  }
  try {
    window.localStorage.setItem(SOUND_ENABLED_STORAGE_KEY, enabled ? 'true' : 'false');
  } catch {
    // Abaikan kuota/private mode error
  }
}

/**
 * Membuka kunci Web Audio API pada interaksi klik/sentuh pertama siswa
 * agar kebijakan autoplay browser modern tidak memblokir suara selebrasi.
 */
export function unlockAudio(): void {
  const ctx = getOrCreateAudioContext();
  if (!ctx) return;

  if (ctx.state === 'suspended') {
    void ctx.resume().catch(() => {});
  }

  // Mainkan 1 sample sunyi agar iOS Safari/Chrome mobile mengaktifkan pipeline audio
  try {
    const buffer = ctx.createBuffer(1, 1, ctx.sampleRate);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.connect(ctx.destination);
    source.start(0);
  } catch {
    // Abaikan jika browser menunda inisialisasi
  }
}

function getReadyContextForPlayback(): AudioContext | null {
  if (!isSoundEnabled()) return null;
  const ctx = getOrCreateAudioContext();
  if (!ctx) return null;
  if (ctx.state === 'suspended') {
    void ctx.resume().catch(() => {});
  }
  return ctx;
}

function scheduleTone(
  ctx: AudioContext,
  options: {
    frequency: number;
    endFrequency?: number;
    type?: OscillatorType;
    startOffsetSec: number;
    durationSec: number;
    peakGain: number;
  },
): void {
  const now = ctx.currentTime;
  const startTime = now + Math.max(0, options.startOffsetSec);
  const endTime = startTime + Math.max(0.02, options.durationSec);

  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = options.type ?? 'sine';
  osc.frequency.setValueAtTime(options.frequency, startTime);
  if (options.endFrequency !== undefined) {
    osc.frequency.exponentialRampToValueAtTime(
      Math.max(20, options.endFrequency),
      endTime,
    );
  }

  gain.gain.setValueAtTime(0.0001, startTime);
  gain.gain.linearRampToValueAtTime(options.peakGain, startTime + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, endTime);

  osc.connect(gain);
  gain.connect(ctx.destination);

  osc.start(startTime);
  osc.stop(endTime + 0.01);
}

function scheduleFireworkPop(
  ctx: AudioContext,
  startOffsetSec: number,
  options?: { centerFreq?: number; gain?: number; durationSec?: number },
): void {
  const now = ctx.currentTime;
  const startTime = now + Math.max(0, startOffsetSec);
  const durationSec = options?.durationSec ?? 0.28;
  const peakGain = options?.gain ?? 0.14;
  const centerFreq = options?.centerFreq ?? 1400;

  // 1) Letupan lembut (filtered white-noise pop/crackle)
  const noise = ctx.createBufferSource();
  noise.buffer = getWhiteNoiseBuffer(ctx);

  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(centerFreq, startTime);
  filter.frequency.exponentialRampToValueAtTime(Math.max(300, centerFreq * 0.45), startTime + durationSec);
  filter.Q.setValueAtTime(1.1, startTime);

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, startTime);
  gain.gain.linearRampToValueAtTime(peakGain, startTime + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, startTime + durationSec);

  noise.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);

  noise.start(startTime);
  noise.stop(startTime + durationSec + 0.02);

  // 2) Percikan sparkle halus di belakang pop
  scheduleTone(ctx, {
    frequency: centerFreq * 1.15,
    endFrequency: centerFreq * 0.7,
    type: 'sine',
    startOffsetSec: startOffsetSec + 0.03,
    durationSec: 0.12,
    peakGain: peakGain * 0.35,
  });
}

/**
 * Nada naik cerah (arpeggio singkat C5 -> E5 -> G5) saat jawaban BENAR.
 */
export function playCorrectChime(): void {
  const ctx = getReadyContextForPlayback();
  if (!ctx) return;

  const notes = [523.25, 659.25, 783.99]; // C5, E5, G5
  notes.forEach((freq, idx) => {
    scheduleTone(ctx, {
      frequency: freq,
      type: 'triangle',
      startOffsetSec: idx * 0.075,
      durationSec: 0.22,
      peakGain: 0.14,
    });
  });
}

/**
 * Nada rendah singkat yang ramah (tidak mengagetkan) saat jawaban BELUM TEPAT.
 */
export function playWrongSoftTone(): void {
  const ctx = getReadyContextForPlayback();
  if (!ctx) return;

  scheduleTone(ctx, {
    frequency: 311.13, // Eb4
    endFrequency: 277.18,
    type: 'triangle',
    startOffsetSec: 0,
    durationSec: 0.18,
    peakGain: 0.11,
  });
  scheduleTone(ctx, {
    frequency: 246.94, // B3
    endFrequency: 220.0,
    type: 'sine',
    startOffsetSec: 0.14,
    durationSec: 0.24,
    peakGain: 0.1,
  });
}

/**
 * Bunyi naik progresif saat sistem adaptif menaikkan level soal (L1 -> L2 / L2 -> L3).
 */
export function playLevelUpFanfare(): void {
  const ctx = getReadyContextForPlayback();
  if (!ctx) return;

  const melody = [
    { freq: 523.25, offset: 0.0, dur: 0.14 }, // C5
    { freq: 659.25, offset: 0.09, dur: 0.14 }, // E5
    { freq: 783.99, offset: 0.18, dur: 0.16 }, // G5
    { freq: 1046.5, offset: 0.28, dur: 0.34 }, // C6
    { freq: 1318.5, offset: 0.38, dur: 0.38 }, // E6 shimmer
  ];

  for (const n of melody) {
    scheduleTone(ctx, {
      frequency: n.freq,
      type: 'triangle',
      startOffsetSec: n.offset,
      durationSec: n.dur,
      peakGain: 0.14,
    });
  }
}

/**
 * Kombinasi suara letupan kembang api sintetis (filtered white-noise pop/crackle lembut)
 * dipadukan dengan fanfare kemenangan ceria saat Streak naik / Grand Finale.
 */
export function playStreakFireworksSound(): void {
  const ctx = getReadyContextForPlayback();
  if (!ctx) return;

  // Fanfare kemenangan ceria (C5 -> E5 -> G5 -> C6 chord + sparkle)
  const arpeggio = [
    { freq: 523.25, offset: 0.0, dur: 0.18, gain: 0.12 }, // C5
    { freq: 659.25, offset: 0.1, dur: 0.18, gain: 0.12 }, // E5
    { freq: 783.99, offset: 0.2, dur: 0.22, gain: 0.13 }, // G5
    { freq: 1046.5, offset: 0.32, dur: 0.55, gain: 0.15 }, // C6
  ];
  for (const n of arpeggio) {
    scheduleTone(ctx, {
      frequency: n.freq,
      type: 'triangle',
      startOffsetSec: n.offset,
      durationSec: n.dur,
      peakGain: n.gain,
    });
  }

  // Chord kemenangan hangat di klimaks
  const chordFreqs = [523.25, 659.25, 783.99, 1046.5];
  for (const freq of chordFreqs) {
    scheduleTone(ctx, {
      frequency: freq,
      type: 'sine',
      startOffsetSec: 0.34,
      durationSec: 0.65,
      peakGain: 0.06,
    });
  }

  // Letupan kembang api bertahap (sinkron dengan tembakan canvas-confetti)
  scheduleFireworkPop(ctx, 0.06, { centerFreq: 1350, gain: 0.13, durationSec: 0.24 });
  scheduleFireworkPop(ctx, 0.38, { centerFreq: 1750, gain: 0.15, durationSec: 0.3 });
  scheduleFireworkPop(ctx, 0.72, { centerFreq: 1200, gain: 0.14, durationSec: 0.28 });
  scheduleFireworkPop(ctx, 1.08, { centerFreq: 1950, gain: 0.13, durationSec: 0.26 });
  scheduleFireworkPop(ctx, 1.48, { centerFreq: 1500, gain: 0.12, durationSec: 0.32 });
}

/**
 * Bunyi peringatan tegas & singkat saat modal pelanggaran proctoring muncul.
 */
export function playProctoringAlert(): void {
  const ctx = getReadyContextForPlayback();
  if (!ctx) return;

  scheduleTone(ctx, {
    frequency: 660,
    type: 'sine',
    startOffsetSec: 0,
    durationSec: 0.14,
    peakGain: 0.13,
  });
  scheduleTone(ctx, {
    frequency: 520,
    type: 'sine',
    startOffsetSec: 0.16,
    durationSec: 0.2,
    peakGain: 0.14,
  });
}
