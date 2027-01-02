import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown, ChevronLeft, Flame, Pause, Play, SkipForward, X } from 'lucide-react';
import { MoveVisual } from './MoveVisual';
import { formatMinutes } from './homePlan';
import {
  MOBILITY_MOVES,
  MOBILITY_REST_SEC,
  MOBILITY_ROUNDS,
  buildMobilitySteps,
  loadMobilityDays,
  markMobilityDone,
  mobilityStreak,
  mobilityTotalSeconds,
  mobilityWeekDots,
  mobilityWorkSeconds,
} from './mobility';
import { CountdownRing, CueSteps, KeysHint, PhaseBanner, PhotoNote, beep, buzz, closeAudio, createAudio, phaseText, usePlayerKeys, useWakeLock } from './playerKit';
import type { PlayerPhase } from './playerKit';
import './home.css';

/** Seconds before the end of a move when the next one is named. */
const NEXT_UP_MS = 5000;

function MobilityPlayer({
  audio,
  onFinish,
  onExit,
}: {
  audio: AudioContext | null;
  onFinish: () => void;
  onExit: () => void;
}) {
  const moves = MOBILITY_MOVES;
  const steps = useMemo(() => buildMobilitySteps(moves), [moves]);
  const totalMs = useMemo(() => steps.reduce((sum, step) => sum + step.seconds * 1000, 0), [steps]);
  const [index, setIndex] = useState(0);
  const [remainingMs, setRemainingMs] = useState(steps[0].seconds * 1000);
  const [paused, setPaused] = useState(false);
  const [finished, setFinished] = useState(false);
  const [confirmingExit, setConfirmingExit] = useState(false);
  const endsAt = useRef(Date.now() + steps[0].seconds * 1000);
  const remainingMsRef = useRef(steps[0].seconds * 1000);
  const lastCountdownBeep = useRef<number | null>(null);
  const switchCalled = useRef(false);

  useWakeLock(!finished);

  const step = steps[index];
  const move = moves[step.moveIndex];
  const nextWorkStep = step.kind === 'work' ? steps.slice(index + 1).find((item) => item.kind === 'work') : undefined;
  const nextMove = nextWorkStep ? moves[nextWorkStep.moveIndex] : undefined;
  const upcomingStep = steps.slice(index + 1).find((item) => item.kind === 'work');
  const upcomingMove = upcomingStep ? moves[upcomingStep.moveIndex] : undefined;

  // Fetch the next move's photos ahead of time, so its picture is there the moment it starts.
  useEffect(() => {
    if (!upcomingMove) return;
    for (const src of upcomingMove.visual.frames) {
      const image = new Image();
      image.src = `${import.meta.env.BASE_URL}${src}`;
    }
  }, [upcomingMove]);
  const switchSides = step.kind === 'work' && move.switchHalfway === true && remainingMs <= (step.seconds * 1000) / 2;

  const goTo = useCallback((next: number) => {
    lastCountdownBeep.current = null;
    switchCalled.current = false;
    if (next >= steps.length) {
      setFinished(true);
      remainingMsRef.current = 0;
      setRemainingMs(0);
      beep(audio, 880, 220);
      beep(audio, 1320, 420, 0.18, 0.24);
      buzz([180, 80, 180, 80, 320]);
      return;
    }
    const target = steps[Math.max(0, next)];
    const durationMs = target.seconds * 1000;
    setIndex(Math.max(0, next));
    endsAt.current = Date.now() + durationMs;
    remainingMsRef.current = durationMs;
    setRemainingMs(durationMs);
    beep(audio, 1046, 320, 0.22);
    buzz(220);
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
      const current = steps[index];
      if (current.kind === 'work' && moves[current.moveIndex].switchHalfway && !switchCalled.current
        && left <= (current.seconds * 1000) / 2) {
        switchCalled.current = true;
        beep(audio, 880, 160, 0.16);
        beep(audio, 880, 160, 0.16, 0.2);
        buzz([90, 60, 90]);
      }
      if (secondsLeft <= 3 && lastCountdownBeep.current !== secondsLeft) {
        lastCountdownBeep.current = secondsLeft;
        beep(audio, 660, 110, 0.14);
      }
      remainingMsRef.current = left;
      setRemainingMs(left);
    }, 100);
    return () => window.clearInterval(timer);
  }, [audio, confirmingExit, finished, goTo, index, moves, paused, steps]);

  const pause = () => {
    const left = Math.max(0, endsAt.current - Date.now());
    remainingMsRef.current = left;
    setRemainingMs(left);
    setPaused(true);
  };
  const resume = () => {
    endsAt.current = Date.now() + remainingMsRef.current;
    setPaused(false);
  };
  const openExit = () => {
    if (!paused) {
      const left = Math.max(0, endsAt.current - Date.now());
      remainingMsRef.current = left;
      setRemainingMs(left);
    }
    setConfirmingExit(true);
  };
  const closeExit = () => {
    endsAt.current = Date.now() + remainingMsRef.current;
    setConfirmingExit(false);
  };
  useEffect(() => {
    if (!confirmingExit) return undefined;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        closeExit();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [confirmingExit]);
  useEffect(() => {
    if (!finished) return undefined;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onFinish();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [finished, onFinish]);
  usePlayerKeys(!finished && !confirmingExit, {
    toggle: () => (paused ? resume() : pause()),
    next: () => goTo(index + 1),
    previous: () => goTo(Math.max(0, index - 1)),
    onEscape: openExit,
  });

  const elapsedMs = steps.slice(0, index).reduce((sum, item) => sum + item.seconds * 1000, 0)
    + (step.seconds * 1000 - remainingMs);
  const progress = finished ? 1 : Math.min(1, elapsedMs / totalMs);

  if (finished) {
    return (
      <div className="circuit-player is-done" role="dialog" aria-modal="true" aria-label="Mobility and stretch finished">
        <div className="circuit-progress"><span style={{ width: '100%' }} /></div>
        <header className="circuit-top">
          <span />
          <strong>Done in {formatMinutes(mobilityTotalSeconds(moves))}</strong>
          <button type="button" className="circuit-icon" aria-label="Close" onClick={onFinish}>
            <X aria-hidden="true" />
          </button>
        </header>
        <div className="circuit-done-body">
          <h2>Nice work.</h2>
          <p className="circuit-muted">That's your mobility and stretch for today.</p>
          <ul className="circuit-summary">
            {moves.map((item) => (
              <li key={item.id}>
                <MoveVisual visual={item.visual} name={item.name} playing={false} className="summary-thumb" />
                <div className="summary-text">
                  <strong>{item.name}</strong>
                  <span className="circuit-muted">{MOBILITY_ROUNDS > 1 ? `${MOBILITY_ROUNDS} × ` : ''}{item.seconds}s · {item.target}</span>
                </div>
              </li>
            ))}
          </ul>
        </div>
        <footer className="circuit-done-actions">
          <button type="button" className="circuit-primary" onClick={onFinish}>Done</button>
        </footer>
      </div>
    );
  }

  const tone: PlayerPhase = step.kind === 'work' ? 'work' : step.kind === 'rest' ? 'rest' : 'ready';
  const banner = switchSides
    ? { title: 'Switch sides', detail: 'Other side now' }
    : phaseText(tone, move, step.kind === 'work' ? `${step.seconds}s · ${move.target}` : undefined);
  const showNext = !paused && nextMove !== undefined && remainingMs <= NEXT_UP_MS;

  return (
    <div className={`circuit-player tone-${tone}`} role="dialog" aria-modal="true" aria-label="Mobility and stretch">
      <div className="circuit-progress"><span style={{ width: `${(progress * 100).toFixed(1)}%` }} /></div>
      <header className="circuit-top">
        <button type="button" className="circuit-icon" aria-label="End mobility" onClick={openExit}>
          <X aria-hidden="true" />
        </button>
        <strong>
          {MOBILITY_ROUNDS > 1 ? `Round ${step.round} of ${MOBILITY_ROUNDS}, m` : 'M'}ove {step.moveIndex + 1} of {moves.length}
        </strong>
        <span className="circuit-top-spacer" />
      </header>

      <PhaseBanner phase={tone} text={banner} alert={switchSides} />

      <div className="circuit-stage">
        <MoveVisual key={move.id} visual={move.visual} name={move.name} playing={!paused} className="circuit-visual" />
        <div className="circuit-text">
          <h2 className="circuit-move">{move.name}</h2>
          <p className="circuit-muted rep-line">{move.target}</p>
          <CueSteps cue={move.cue} />
          {move.photoNote && <PhotoNote note={move.photoNote} />}
        </div>
      </div>

      <div className="circuit-bottom">
        <p className={`circuit-muted rep-line mobility-next ${showNext ? 'is-shown' : ''}`} aria-live="polite">
          {showNext && nextMove && nextWorkStep
            ? `Next: ${nextMove.name}${nextWorkStep.round !== step.round ? `, round ${nextWorkStep.round}` : ''}`
            : '\u00a0'}
        </p>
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
        <KeysHint />
      </div>

      {confirmingExit && (
        <div className="circuit-confirm" role="alertdialog" aria-label="End mobility">
          <div className="circuit-confirm-card">
            <strong>End mobility and stretch?</strong>
            <button type="button" className="circuit-primary" onClick={closeExit}>Keep going</button>
            <button type="button" className="circuit-secondary danger" onClick={onExit}>End</button>
          </div>
        </div>
      )}
    </div>
  );
}

/** The daily mobility and stretch routine: a card with every move, streak, and guided player. */
export function MobilityCard({ dateKey }: { dateKey: string }) {
  const [savedDays, setSavedDays] = useState<string[]>(() => loadMobilityDays());
  const [showMoves, setShowMoves] = useState(false);
  const [playing, setPlaying] = useState(false);
  const audio = useRef<AudioContext | null>(null);
  const titleId = useId();
  const done = savedDays.includes(dateKey);
  const streak = useMemo(() => mobilityStreak(savedDays, dateKey), [savedDays, dateKey]);
  const weekDots = useMemo(() => mobilityWeekDots(savedDays, dateKey), [savedDays, dateKey]);

  useEffect(() => setSavedDays(loadMobilityDays()), [dateKey]);

  useEffect(() => () => {
    closeAudio(audio.current);
    audio.current = null;
  }, []);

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

  const finish = () => {
    setSavedDays(markMobilityDone(dateKey));
    setPlaying(false);
  };

  const minSec = Math.min(...MOBILITY_MOVES.map((item) => item.seconds));
  const maxSec = Math.max(...MOBILITY_MOVES.map((item) => item.seconds));
  const durationLabel = `${formatMinutes(mobilityTotalSeconds())}, ${MOBILITY_MOVES.length} moves, ${minSec}–${maxSec}s${MOBILITY_REST_SEC > 0 ? ` + ${MOBILITY_REST_SEC}s rest` : ''}${MOBILITY_ROUNDS > 1 ? `, ${MOBILITY_ROUNDS} times through` : ''}`;

  return (
    <section className={`mobility-card ${done ? 'is-done' : ''}`} aria-labelledby={titleId}>
      <header className="mobility-head">
        <div>
          <span className="home-kicker">Every day, before the workout</span>
          <h2 id={titleId}>Mobility and stretch</h2>
          <p className="mobility-meta" title={`${Math.round(mobilityWorkSeconds() / 60)} min moving plus short transitions`}>
            {durationLabel}
          </p>
        </div>
        <div className="mobility-badges">
          {streak > 0 && (
            <span className="mobility-streak" aria-label={`${streak} day mobility streak`}>
              <Flame aria-hidden="true" /> {streak}d
            </span>
          )}
          {done && (
            <span className="mobility-done">
              <Check aria-hidden="true" /> Done
            </span>
          )}
        </div>
      </header>

      <ol className="mobility-week" aria-label="Mobility this week">
        {weekDots.map((dot) => (
          <li
            key={dot.dateKey}
            className={`${dot.done ? 'is-done' : ''} ${dot.isSelected ? 'is-today' : ''}`}
            aria-label={`${dot.dateKey}: ${dot.done ? 'done' : 'not done'}`}
          >
            <i aria-hidden="true">{dot.done ? <Check /> : null}</i>
            <span>{dot.label}</span>
          </li>
        ))}
      </ol>

      <ol className="mobility-strip" aria-label="Mobility and stretch moves">
        {MOBILITY_MOVES.map((move, index) => (
          <li key={move.id}>
            <MoveVisual visual={move.visual} name={move.name} playing={false} className="mobility-thumb" />
            <span><b>{index + 1}</b> {move.name}</span>
          </li>
        ))}
      </ol>

      <div className="mobility-actions">
        <button type="button" className="home-start mobility-start" onClick={start}>
          <Play aria-hidden="true" /> {done ? 'Go again' : 'Start'}
        </button>
        <button
          type="button"
          className="mobility-toggle"
          aria-expanded={showMoves}
          onClick={() => setShowMoves((current) => !current)}
        >
          How to do each <ChevronDown aria-hidden="true" />
        </button>
      </div>

      {showMoves && (
        <ol className="home-moves mobility-list">
          {MOBILITY_MOVES.map((move, index) => (
            <li key={move.id} className="home-move">
              <MoveVisual visual={move.visual} name={move.name} className="home-move-visual" />
              <div className="home-move-text">
                <span className="home-move-index">{index + 1} · {move.seconds}s · {move.target}</span>
                <strong>{move.name}</strong>
                <p>{move.cue}</p>
                {move.photoNote && <p className="mobility-photo-note">{move.photoNote}</p>}
              </div>
            </li>
          ))}
        </ol>
      )}

      {/* The player covers the screen, so it sits outside the page's own styles. */}
      {playing && createPortal(
        <MobilityPlayer audio={audio.current} onFinish={finish} onExit={() => setPlaying(false)} />,
        document.body,
      )}
    </section>
  );
}
