import confetti from 'canvas-confetti';

/**
 * Menghormati preferensi aksesibilitas OS/browser `prefers-reduced-motion: reduce`.
 */
export function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function safeFire(options: confetti.Options): void {
  if (typeof window === 'undefined' || prefersReducedMotion()) return;
  try {
    void confetti({
      disableForReducedMotion: true,
      zIndex: 70,
      ...options,
    });
  } catch {
    // Abaikan di lingkungan non-canvas (misal unit test Node/jsdom)
  }
}

/**
 * Level 1 — Percikan konfeti ringan (~25 partikel) saat jawaban soal dikunci BENAR.
 */
export function triggerMiniSpark(): void {
  safeFire({
    particleCount: 25,
    spread: 58,
    startVelocity: 28,
    ticks: 90,
    gravity: 1.05,
    scalar: 0.85,
    origin: { x: 0.5, y: 0.72 },
    colors: ['#10B981', '#6366F1', '#F59E0B', '#06B6D4'],
  });
}

/**
 * Level 2 — Kembang api multi-burst (~2,5 detik) bergantian dari kiri-bawah, kanan-bawah,
 * dan tengah-atas saat siswa menuntaskan misi On-Time & Streak Api naik.
 * Mengembalikan fungsi cleanup untuk menghentikan timer bila modal ditutup lebih awal.
 */
export function triggerStreakFireworks(): () => void {
  if (typeof window === 'undefined' || prefersReducedMotion()) {
    return () => {};
  }

  const palette = ['#F59E0B', '#F97316', '#6366F1', '#06B6D4', '#10B981'];
  const bursts: Array<{ delayMs: number; opts: confetti.Options }> = [
    {
      delayMs: 0,
      opts: {
        particleCount: 48,
        angle: 62,
        spread: 60,
        startVelocity: 48,
        origin: { x: 0.12, y: 0.82 },
        colors: palette,
      },
    },
    {
      delayMs: 320,
      opts: {
        particleCount: 48,
        angle: 118,
        spread: 60,
        startVelocity: 48,
        origin: { x: 0.88, y: 0.82 },
        colors: palette,
      },
    },
    {
      delayMs: 700,
      opts: {
        particleCount: 65,
        spread: 95,
        startVelocity: 38,
        origin: { x: 0.5, y: 0.28 },
        colors: palette,
      },
    },
    {
      delayMs: 1220,
      opts: {
        particleCount: 45,
        angle: 68,
        spread: 65,
        startVelocity: 46,
        origin: { x: 0.18, y: 0.78 },
        colors: palette,
      },
    },
    {
      delayMs: 1680,
      opts: {
        particleCount: 45,
        angle: 112,
        spread: 65,
        startVelocity: 46,
        origin: { x: 0.82, y: 0.78 },
        colors: palette,
      },
    },
    {
      delayMs: 2150,
      opts: {
        particleCount: 55,
        spread: 100,
        startVelocity: 34,
        origin: { x: 0.5, y: 0.34 },
        colors: palette,
      },
    },
  ];

  const timers: number[] = bursts.map(({ delayMs, opts }) =>
    window.setTimeout(() => safeFire(opts), delayMs),
  );

  return () => {
    for (const id of timers) {
      window.clearTimeout(id);
    }
  };
}

/**
 * Level 3 — Kembang Api Grand Finale (~4 detik) berwarna emas, cyan, & ungu
 * saat siswa meraih Perfect Score (5/5 & 0 pelanggaran) atau Weekly Perfect Streak!
 * Mengembalikan fungsi cleanup untuk menghentikan timer bila overlay ditutup lebih awal.
 */
export function triggerGrandFinaleFireworks(): () => void {
  if (typeof window === 'undefined' || prefersReducedMotion()) {
    return () => {};
  }

  const goldCyanPurple = ['#F59E0B', '#FBBF24', '#06B6D4', '#22D3EE', '#8B5CF6', '#A855F7', '#10B981'];
  const bursts: Array<{ delayMs: number; opts: confetti.Options }> = [
    {
      delayMs: 0,
      opts: {
        particleCount: 70,
        spread: 110,
        startVelocity: 45,
        origin: { x: 0.5, y: 0.32 },
        colors: goldCyanPurple,
      },
    },
    {
      delayMs: 360,
      opts: {
        particleCount: 55,
        angle: 60,
        spread: 68,
        startVelocity: 54,
        origin: { x: 0.08, y: 0.86 },
        colors: goldCyanPurple,
      },
    },
    {
      delayMs: 680,
      opts: {
        particleCount: 55,
        angle: 120,
        spread: 68,
        startVelocity: 54,
        origin: { x: 0.92, y: 0.86 },
        colors: goldCyanPurple,
      },
    },
    {
      delayMs: 1150,
      opts: {
        particleCount: 65,
        spread: 120,
        startVelocity: 38,
        scalar: 1.1,
        origin: { x: 0.3, y: 0.3 },
        colors: goldCyanPurple,
      },
    },
    {
      delayMs: 1580,
      opts: {
        particleCount: 65,
        spread: 120,
        startVelocity: 38,
        scalar: 1.1,
        origin: { x: 0.7, y: 0.3 },
        colors: goldCyanPurple,
      },
    },
    {
      delayMs: 2150,
      opts: {
        particleCount: 55,
        angle: 65,
        spread: 70,
        startVelocity: 52,
        origin: { x: 0.14, y: 0.82 },
        colors: goldCyanPurple,
      },
    },
    {
      delayMs: 2550,
      opts: {
        particleCount: 55,
        angle: 115,
        spread: 70,
        startVelocity: 52,
        origin: { x: 0.86, y: 0.82 },
        colors: goldCyanPurple,
      },
    },
    {
      delayMs: 3150,
      opts: {
        particleCount: 95,
        spread: 140,
        startVelocity: 44,
        scalar: 1.15,
        origin: { x: 0.5, y: 0.28 },
        colors: goldCyanPurple,
      },
    },
  ];

  const timers: number[] = bursts.map(({ delayMs, opts }) =>
    window.setTimeout(() => safeFire(opts), delayMs),
  );

  return () => {
    for (const id of timers) {
      window.clearTimeout(id);
    }
  };
}
