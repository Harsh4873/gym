import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Minus, Pause, Play, Plus, SkipForward, X } from 'lucide-react';
import { MoveVisual } from './MoveVisual';
import {
  HOME_PLAN,
  HOME_ROUND_CHOICES,
  appendHomeLog,
  buildCircuit,
  circuitSeconds,
  formatMinutes,
  lastRepsFor,
  loadHomeLog,
  loadHomeRounds,
  saveHomeRounds,
  totalReps,
  weekdayIndex,
  withHomeRounds,
  type HomeDay,
  type HomeLogEntry,
  type HomeRoundCount,
} from './homePlan';
import './home.css';

const WEEKDAY_NAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

type RepsByMove = Record<string, Array<number | null>>;

/* ------------------------------------------------------------- sounds */

type AudioContextCtor = typeof AudioContext;

function createAudio(): AudioContext | null {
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

function beep(context: AudioContext | null, frequency: number, durationMs: number, volume = 0.18) {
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

function buzz(pattern: number | number[]) {
  try {
    navigator.vibrate?.(pattern);
  } catch {
    // Not every browser allows vibration.
  }
}

function useWakeLock(active: boolean) {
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

/* ------------------------------------------------------------- pieces */

function CountdownRing({ remainingMs, totalMs, tone }: { remainingMs: number; totalMs: number; tone: string }) {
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

function RepStepper({
  value,
  placeholder,
  onChange,
  label,
}: {
  value: number | null;
  placeholder: number | null;
  onChange: (value: number | null) => void;
  label: string;
}) {
  const base = value ?? placeholder ?? 0;
  return (
    <div className="rep-stepper">
      <button type="button" aria-label={`Fewer ${label}`} onClick={() => onChange(Math.max(0, (value ?? base) - 1))}>
        <Minus aria-hidden="true" />
      </button>
      <input
        type="number"
        inputMode="numeric"
        min={0}
        max={999}
        aria-label={label}
        value={value ?? ''}
        placeholder={placeholder === null ? '–' : String(placeholder)}
        onChange={(event) => {
          const raw = event.target.value;
          if (raw === '') {
            onChange(null);
            return;
          }
          const next = Math.max(0, Math.min(999, Math.round(Number(raw))));
          onChange(Number.isFinite(next) ? next : null);
        }}
      />
      <button type="button" aria-label={`More ${label}`} onClick={() => onChange(value === null ? base + (placeholder === null ? 1 : 0) : value + 1)}>
        <Plus aria-hidden="true" />
      </button>
    </div>
  );
}

/* ------------------------------------------------------------- player */

function CircuitPlayer({
  day,
  dateKey,
  log,
  audio,
  onExit,
  onSaved,
}: {
  day: HomeDay;
  dateKey: string;
  log: HomeLogEntry[];
  audio: AudioContext | null;
  onExit: () => void;
  onSaved: (log: HomeLogEntry[]) => void;
}) {
  const steps = useMemo(() => buildCircuit(day), [day]);
  const totalMs = useMemo(() => steps.reduce((sum, step) => sum + step.seconds * 1000, 0), [steps]);
  const [index, setIndex] = useState(0);
  const [remainingMs, setRemainingMs] = useState(steps[0].seconds * 1000);
  const [paused, setPaused] = useState(false);
  const [finished, setFinished] = useState(false);
  const [confirmingExit, setConfirmingExit] = useState(false);
  const [reps, setReps] = useState<RepsByMove>({});
  const endsAt = useRef(Date.now() + steps[0].seconds * 1000);
  const lastCountdownBeep = useRef<number | null>(null);
  const sessionId = useRef(`${dateKey}-${Date.now().toString(36)}`);

  useWakeLock(!finished);

  const step = steps[index];
  const move = day.moves[step.moveIndex];

  const goTo = useCallback((next: number) => {
    lastCountdownBeep.current = null;
    if (next >= steps.length) {
      setFinished(true);
      setRemainingMs(0);
      beep(audio, 880, 220);
      window.setTimeout(() => beep(audio, 1320, 420), 240);
      buzz([180, 80, 180, 80, 320]);
      return;
    }
    const target = steps[Math.max(0, next)];
    setIndex(Math.max(0, next));
    endsAt.current = Date.now() + target.seconds * 1000;
    setRemainingMs(target.seconds * 1000);
    if (target.kind === 'work') {
      beep(audio, 1046, 320, 0.22);
      buzz(220);
    } else {
      beep(audio, 523, 260);
      buzz([90, 60, 90]);
    }
  }, [audio, steps]);

  useEffect(() => {
    if (paused || finished || confirmingExit) return undefined;
    const timer = window.setInterval(() => {
      const left = endsAt.current - Date.now();
      if (left <= 0) {
        goTo(index + 1);
        return;
      }
      const secondsLeft = Math.ceil(left / 1000);
      if (secondsLeft <= 3 && lastCountdownBeep.current !== secondsLeft) {
        lastCountdownBeep.current = secondsLeft;
        beep(audio, 660, 110, 0.14);
      }
      setRemainingMs(left);
    }, 100);
    return () => window.clearInterval(timer);
  }, [audio, confirmingExit, finished, goTo, index, paused]);

  const pause = () => {
    setPaused(true);
    setRemainingMs(Math.max(0, endsAt.current - Date.now()));
  };
  const resume = () => {
    endsAt.current = Date.now() + remainingMs;
    setPaused(false);
  };
  const openExit = () => {
    if (!paused) setRemainingMs(Math.max(0, endsAt.current - Date.now()));
    setConfirmingExit(true);
  };
  const closeExit = () => {
    endsAt.current = Date.now() + remainingMs;
    setConfirmingExit(false);
  };

  const setRep = (moveId: string, round: number, value: number | null) => {
    setReps((current) => {
      const rounds = [...(current[moveId] ?? Array<number | null>(day.rounds).fill(null))];
      rounds[round - 1] = value;
      return { ...current, [moveId]: rounds };
    });
  };

  const placeholderFor = (moveId: string, round: number) => lastRepsFor(log, moveId)?.[round - 1] ?? null;

  const save = (completed: boolean) => {
    const entry: HomeLogEntry = {
      id: sessionId.current,
      dateKey,
      weekday: day.weekday,
      title: day.title,
      finishedAt: new Date().toISOString(),
      completed,
      reps,
    };
    onSaved(appendHomeLog(entry));
    onExit();
  };

  const elapsedMs = steps.slice(0, index).reduce((sum, item) => sum + item.seconds * 1000, 0)
    + (step.seconds * 1000 - remainingMs);
  const progress = finished ? 1 : Math.min(1, elapsedMs / totalMs);

  if (finished) {
    const countable = day.moves.filter((item) => !item.hold);
    return (
      <div className="circuit-player is-done" role="dialog" aria-modal="true" aria-label="Workout finished">
        <div className="circuit-progress"><span style={{ width: '100%' }} /></div>
        <header className="circuit-top">
          <span />
          <strong>Done in {formatMinutes(totalMs / 1000)}</strong>
          <button type="button" className="circuit-icon" aria-label="Close" onClick={() => save(true)}>
            <X aria-hidden="true" />
          </button>
        </header>
        <div className="circuit-done-body">
          <h2>Nice work.</h2>
          {countable.length > 0 && <p className="circuit-muted">Fill in any reps you missed, then save.</p>}
          <ul className="circuit-summary">
            {day.moves.map((item) => (
              <li key={item.id}>
                <MoveVisual visual={item.visual} name={item.name} playing={false} className="summary-thumb" />
                <div className="summary-text">
                  <strong>{item.name}</strong>
                  {item.hold ? (
                    <span className="circuit-muted">{day.workSec}s hold{day.rounds > 1 ? ` × ${day.rounds}` : ''}</span>
                  ) : (
                    <div className="summary-rounds">
                      {Array.from({ length: day.rounds }, (_, roundIndex) => (
                        <RepStepper
                          key={roundIndex}
                          label={`${item.name} reps, round ${roundIndex + 1}`}
                          value={reps[item.id]?.[roundIndex] ?? null}
                          placeholder={placeholderFor(item.id, roundIndex + 1)}
                          onChange={(value) => setRep(item.id, roundIndex + 1, value)}
                        />
                      ))}
                    </div>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </div>
        <footer className="circuit-done-actions">
          <button type="button" className="circuit-primary" onClick={() => save(true)}>Save workout</button>
          <button type="button" className="circuit-secondary" onClick={onExit}>Don't save</button>
        </footer>
      </div>
    );
  }

  const previousStep = step.kind === 'rest' ? steps[index - 1] : undefined;
  const previousMove = step.previousMoveIndex !== undefined ? day.moves[step.previousMoveIndex] : undefined;
  const stageLabel = step.kind === 'work' ? (move.hold ? 'Hold' : 'As many reps as you can') : step.kind === 'rest' ? 'Rest' : 'Get ready';
  const tone = step.kind === 'work' ? 'work' : step.kind === 'rest' ? 'rest' : 'ready';

  return (
    <div className={`circuit-player tone-${tone}`} role="dialog" aria-modal="true" aria-label={`${day.short} home circuit`}>
      <div className="circuit-progress"><span style={{ width: `${(progress * 100).toFixed(1)}%` }} /></div>
      <header className="circuit-top">
        <button type="button" className="circuit-icon" aria-label="End workout" onClick={openExit}>
          <X aria-hidden="true" />
        </button>
        <strong>
          {day.rounds > 1 ? `Round ${step.round} of ${day.rounds}, m` : 'M'}ove {step.moveIndex + 1} of {day.moves.length}
        </strong>
        <span className="circuit-top-spacer" />
      </header>

      <div className="circuit-stage">
        <span className={`circuit-pill tone-${tone}`}>{stageLabel}</span>
        {step.kind !== 'work' && <span className="circuit-upnext">{step.kind === 'rest' ? 'Up next' : 'First up'}</span>}
        <MoveVisual key={move.id} visual={move.visual} name={move.name} playing={!paused} className="circuit-visual" />
        <h2 className="circuit-move">{move.name}</h2>
        <p className="circuit-cue">{move.cue}</p>
      </div>

      <div className="circuit-bottom">
        {step.kind === 'rest' && previousMove && previousStep && (
          previousMove.hold ? (
            <p className="circuit-muted rep-line">{previousMove.name} done</p>
          ) : (
            <div className="rep-line">
              <span>{previousMove.name} reps</span>
              <RepStepper
                label={`${previousMove.name} reps`}
                value={reps[previousMove.id]?.[previousStep.round - 1] ?? null}
                placeholder={placeholderFor(previousMove.id, previousStep.round)}
                onChange={(value) => setRep(previousMove.id, previousStep.round, value)}
              />
            </div>
          )
        )}
        <div className="circuit-controls">
          <button type="button" className="circuit-icon" aria-label="Previous" onClick={() => goTo(Math.max(0, index - 1))} disabled={index === 0}>
            <ChevronLeft aria-hidden="true" />
          </button>
          <button
            type="button"
            className="circuit-ring-button"
            onClick={paused ? resume : pause}
            aria-label={paused ? 'Resume' : 'Pause'}
          >
            <CountdownRing remainingMs={remainingMs} totalMs={step.seconds * 1000} tone={tone} />
            <span className="circuit-ring-state">{paused ? <Play aria-hidden="true" /> : <Pause aria-hidden="true" />}</span>
          </button>
          <button type="button" className="circuit-icon" aria-label="Skip" onClick={() => goTo(index + 1)}>
            <SkipForward aria-hidden="true" />
          </button>
        </div>
      </div>

      {confirmingExit && (
        <div className="circuit-confirm" role="alertdialog" aria-label="End workout">
          <div className="circuit-confirm-card">
            <strong>End this workout?</strong>
            <button type="button" className="circuit-primary" onClick={closeExit}>Keep going</button>
            <button type="button" className="circuit-secondary" onClick={() => save(false)}>Save what I did</button>
            <button type="button" className="circuit-secondary danger" onClick={onExit}>Discard</button>
          </div>
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------- day view */

export default function HomeView({ todayKey }: { todayKey: string }) {
  const todayIndex = weekdayIndex(todayKey);
  const [dayIndex, setDayIndex] = useState(todayIndex);
  const [log, setLog] = useState<HomeLogEntry[]>(() => loadHomeLog());
  const [rounds, setRounds] = useState<HomeRoundCount>(() => loadHomeRounds());
  const [playing, setPlaying] = useState(false);
  const audio = useRef<AudioContext | null>(null);
  const planDay = HOME_PLAN[dayIndex];
  const day = useMemo(() => withHomeRounds(planDay, rounds), [planDay, rounds]);
  const seconds = circuitSeconds(day);
  const showRoundPicker = planDay.rounds > 1;

  const chooseRounds = (count: HomeRoundCount) => {
    setRounds(count);
    saveHomeRounds(count);
  };

  useEffect(() => setDayIndex(todayIndex), [todayIndex]);

  useEffect(() => {
    if (!playing) return undefined;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previous;
    };
  }, [playing]);

  const start = () => {
    if (!audio.current) audio.current = createAudio();
    else void audio.current.resume();
    beep(audio.current, 784, 120, 0.12);
    setPlaying(true);
  };

  const recent = log.slice(0, 5);

  return (
    <section className="home-view" aria-labelledby="home-title">
      <div className="home-days" role="tablist" aria-label="Home days">
        {HOME_PLAN.map((item) => (
          <button
            key={item.short}
            type="button"
            role="tab"
            aria-selected={item.weekday === dayIndex}
            className={`home-day-chip ${item.weekday === dayIndex ? 'active' : ''} ${item.weekday === todayIndex ? 'today' : ''}`}
            onClick={() => setDayIndex(item.weekday)}
          >
            {item.short}
          </button>
        ))}
      </div>

      <div className="home-hero">
        <div className="home-hero-nav">
          <button type="button" className="home-icon" aria-label="Previous day" onClick={() => setDayIndex((dayIndex + 6) % 7)}>
            <ChevronLeft aria-hidden="true" />
          </button>
          <div className="home-hero-text">
            <span className="home-kicker">
              {WEEKDAY_NAMES[dayIndex]}{dayIndex === todayIndex ? ', today' : ''}
            </span>
            <h1 id="home-title">{day.title}</h1>
          </div>
          <button type="button" className="home-icon" aria-label="Next day" onClick={() => setDayIndex((dayIndex + 1) % 7)}>
            <ChevronRight aria-hidden="true" />
          </button>
        </div>
        <p className="home-meta">
          {formatMinutes(seconds)}, {day.moves.length} moves{day.rounds > 1 ? `, ${day.rounds} rounds` : ''}, {day.workSec}s on and {day.restSec}s rest
        </p>
        {showRoundPicker && (
          <div className="home-rounds">
            <span className="home-kicker" id="home-rounds-label">Rounds</span>
            <div className="home-rounds-switch" role="group" aria-labelledby="home-rounds-label">
              {HOME_ROUND_CHOICES.map((count) => (
                <button
                  key={count}
                  type="button"
                  aria-label={`${count} rounds`}
                  aria-pressed={rounds === count}
                  onClick={() => chooseRounds(count)}
                >
                  {count}
                </button>
              ))}
            </div>
          </div>
        )}
        <button type="button" className="home-start" onClick={start}>
          <Play aria-hidden="true" /> Start
        </button>
        <p className="home-note">
          {day.note ?? `Same muscles as the gym plan for ${WEEKDAY_NAMES[day.weekday]}, so do whichever suits you.`}
        </p>
      </div>

      <ol className="home-moves">
        {day.moves.map((item, index) => {
          const last = lastRepsFor(log, item.id);
          return (
            <li key={item.id} className="home-move">
              <MoveVisual visual={item.visual} name={item.name} className="home-move-visual" />
              <div className="home-move-text">
                <span className="home-move-index">{index + 1}</span>
                <strong>{item.name}</strong>
                <p>{item.cue}</p>
                {!item.hold && last && (
                  <span className="home-move-last">Last: {last.map((value) => value ?? '–').join(', ')}</span>
                )}
              </div>
            </li>
          );
        })}
      </ol>

      {recent.length > 0 && (
        <div className="home-recent">
          <h2>Recent at home</h2>
          <ul>
            {recent.map((entry) => (
              <li key={entry.id}>
                <span>{HOME_PLAN[entry.weekday]?.short ?? ''} {entry.dateKey.slice(5).replace('-', '/')}</span>
                <span>{entry.title}</span>
                <strong>
                  {Object.values(entry.reps).reduce((sum, values) => sum + totalReps(values), 0)} reps{entry.completed ? '' : ', stopped early'}
                </strong>
              </li>
            ))}
          </ul>
        </div>
      )}

      {playing && (
        <CircuitPlayer
          day={day}
          dateKey={todayKey}
          log={log}
          audio={audio.current}
          onExit={() => setPlaying(false)}
          onSaved={setLog}
        />
      )}
    </section>
  );
}
