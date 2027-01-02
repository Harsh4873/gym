import { useEffect, useRef } from 'react';
import { Camera } from 'lucide-react';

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

export function beep(context: AudioContext | null, frequency: number, durationMs: number, volume = 0.18, delaySec = 0) {
  if (!context || context.state === 'closed') return;
  try {
    if (context.state === 'suspended') {
      void context.resume().catch(() => undefined);
    }
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    const start = context.currentTime + Math.max(0, delaySec);
    const duration = Math.max(0.02, durationMs / 1000);
    oscillator.type = 'sine';
    oscillator.frequency.value = frequency;
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(volume, start + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    oscillator.connect(gain).connect(context.destination);
    oscillator.start(start);
    oscillator.stop(start + duration + 0.02);
  } catch {
    // Sound is a nice-to-have.
  }
}

export function closeAudio(context: AudioContext | null) {
  if (!context || context.state === 'closed') return;
  try {
    void context.close().catch(() => undefined);
  } catch {
    // Closing audio is best-effort.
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
    type Sentinel = {
      released?: boolean;
      release: () => Promise<void>;
      addEventListener?: (type: 'release', listener: () => void) => void;
      removeEventListener?: (type: 'release', listener: () => void) => void;
    };
    const wakeLock = (navigator as unknown as { wakeLock?: { request: (type: 'screen') => Promise<Sentinel> } }).wakeLock;
    if (!wakeLock) return undefined;
    let sentinel: Sentinel | null = null;
    let requesting = false;
    let cancelled = false;
    const onRelease = () => {
      sentinel = null;
    };
    const request = () => {
      if (cancelled || requesting || (sentinel && !sentinel.released)) return;
      requesting = true;
      wakeLock.request('screen').then((lock) => {
        requesting = false;
        if (cancelled) {
          void lock.release().catch(() => undefined);
          return;
        }
        sentinel = lock;
        lock.addEventListener?.('release', onRelease);
      }).catch(() => {
        requesting = false;
      });
    };
    const onVisible = () => {
      if (document.visibilityState === 'visible') request();
    };
    request();
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', onVisible);
      const held = sentinel;
      sentinel = null;
      if (held) {
        held.removeEventListener?.('release', onRelease);
        void held.release().catch(() => undefined);
      }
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

/** A move's cue, one sentence to a line, so it can be read at a glance mid-move. */
export function cueLines(cue: string): string[] {
  const lines = cue.match(/[^.!?]+[.!?]+(?=\s|$)|[^.!?]+$/g) ?? [cue];
  return lines.map((line) => line.trim()).filter(Boolean);
}

export function CueSteps({ cue }: { cue: string }) {
  return (
    <ul className="circuit-steps">
      {cueLines(cue).map((line) => <li key={line}>{line}</li>)}
    </ul>
  );
}

export function PhotoNote({ note }: { note: string }) {
  return (
    <p className="circuit-photo-note">
      <Camera aria-hidden="true" />
      <span>{note}</span>
    </p>
  );
}

/** Space pauses or resumes, arrow keys step back and forward, and Escape can back out. */
export function usePlayerKeys(
  active: boolean,
  handlers: { toggle: () => void; next: () => void; previous: () => void; onEscape?: () => void },
) {
  const latest = useRef(handlers);
  latest.current = handlers;
  useEffect(() => {
    if (!active) return undefined;
    const onKey = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      const target = event.target instanceof Element ? event.target : null;
      if (target?.closest('input, textarea, select, [contenteditable="true"]')) return;
      if (event.key === ' ' || event.key === 'Spacebar') {
        event.preventDefault();
        if (!event.repeat) latest.current.toggle();
      } else if (event.key === 'ArrowRight') {
        event.preventDefault();
        latest.current.next();
      } else if (event.key === 'ArrowLeft') {
        event.preventDefault();
        latest.current.previous();
      } else if (event.key === 'Escape' && latest.current.onEscape) {
        event.preventDefault();
        latest.current.onEscape();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [active]);
}

export function KeysHint() {
  return (
    <p className="circuit-keys" aria-hidden="true">
      <kbd>Space</kbd> pause or resume, <kbd>←</kbd> <kbd>→</kbd> previous or next move
    </p>
  );
}
