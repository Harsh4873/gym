import { useEffect } from 'react';

/** Sound, vibration, screen wake and the countdown ring shared by the guided players. */

/* ------------------------------------------------------------- sounds */

type AudioContextCtor = typeof AudioContext;

export function createAudio(): AudioContext | null {
  const Ctor = (window.AudioContext ?? (window as unknown as { webkitAudioContext?: AudioContextCtor }).webkitAudioContext);
  if (!Ctor) return null;
  try {
    const context = new Ctor();
    void context.resume();
    return context;
  } catch {
    return null;
  }
}

export function beep(context: AudioContext | null, frequency: number, durationMs: number, volume = 0.18) {
  if (!context) return;
  try {
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    const now = context.currentTime;
    oscillator.type = 'sine';
    oscillator.frequency.value = frequency;
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(volume, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + durationMs / 1000);
    oscillator.connect(gain).connect(context.destination);
    oscillator.start(now);
    oscillator.stop(now + durationMs / 1000 + 0.02);
  } catch {
    // Sound is a nice-to-have.
  }
}

export function buzz(pattern: number | number[]) {
  try {
    navigator.vibrate?.(pattern);
  } catch {
    // Not every browser allows vibration.
  }
}

export function useWakeLock(active: boolean) {
  useEffect(() => {
    if (!active) return undefined;
    type Sentinel = { release: () => Promise<void> };
    const wakeLock = (navigator as unknown as { wakeLock?: { request: (type: 'screen') => Promise<Sentinel> } }).wakeLock;
    if (!wakeLock) return undefined;
    let sentinel: Sentinel | null = null;
    let cancelled = false;
    const request = () => {
      wakeLock.request('screen').then((lock) => {
        if (cancelled) void lock.release();
        else sentinel = lock;
      }).catch(() => undefined);
    };
    const onVisible = () => {
      if (document.visibilityState === 'visible') request();
    };
    request();
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', onVisible);
      void sentinel?.release().catch(() => undefined);
    };
  }, [active]);
}

export function CountdownRing({ remainingMs, totalMs, tone }: { remainingMs: number; totalMs: number; tone: string }) {
  const radius = 54;
  const circumference = 2 * Math.PI * radius;
  const fraction = totalMs > 0 ? Math.max(0, Math.min(1, remainingMs / totalMs)) : 0;
  const seconds = Math.max(0, Math.ceil(remainingMs / 1000));
  return (
    <div className={`circuit-ring tone-${tone}`} aria-live="off">
      <svg viewBox="0 0 128 128" aria-hidden="true">
        <circle className="circuit-ring-track" cx="64" cy="64" r={radius} />
        <circle
          className="circuit-ring-fill"
          cx="64"
          cy="64"
          r={radius}
          strokeDasharray={circumference}
          strokeDashoffset={circumference * (1 - fraction)}
        />
      </svg>
      <span className="circuit-ring-seconds">{seconds}</span>
    </div>
  );
}

export type PlayerPhase = 'work' | 'rest' | 'ready';

export interface PhaseText {
  title: string;
  detail: string;
}

/** What the big band at the top of a player says, so rest and go time read from across the room. */
export function phaseText(phase: PlayerPhase, move: { name: string; hold?: boolean }, workDetail?: string): PhaseText {
  if (phase === 'rest') return { title: 'Rest', detail: `Next: ${move.name}` };
  if (phase === 'ready') return { title: 'Get ready', detail: `First up: ${move.name}` };
  return { title: 'Go', detail: workDetail ?? (move.hold ? 'Hold it' : 'As many reps as you can') };
}

export function PhaseBanner({ phase, text, alert = false }: { phase: PlayerPhase; text: PhaseText; alert?: boolean }) {
  return (
    <div className={`circuit-phase tone-${phase}${alert ? ' is-alert' : ''}`} role="status" aria-live="polite">
      <strong>{text.title}</strong>
      <span>{text.detail}</span>
    </div>
  );
}
