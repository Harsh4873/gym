import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Dumbbell, ListOrdered, Minus, Plus, Timer, Trophy, X } from 'lucide-react';
import { isSetFilled } from '../../insights';
import { PreviewBar } from '../shared/PreviewBar';
import { draftFor, formatClock, formatDay, formatSet, targetLabel, usePreview, useThumbs } from '../shared/usePreview';
import type { Preview, PreviewExercise } from '../shared/usePreview';
import './focus.css';

function isComplete(item: PreviewExercise) {
  return item.skipped || item.done || item.filledCount >= item.sets.length;
}

export default function FocusApp() {
  const preview = usePreview();
  const thumbs = useThumbs(preview.items);
  const [index, setIndex] = useState(() => Math.max(0, preview.items.findIndex((item) => !isComplete(item))));
  const [showList, setShowList] = useState(false);
  const [restOpen, setRestOpen] = useState(false);
  const [summary, setSummary] = useState(false);
  const [reviewing, setReviewing] = useState(false);

  useEffect(() => {
    setIndex(Math.max(0, preview.items.findIndex((item) => !isComplete(item))));
    setSummary(false);
    setReviewing(false);
    // A new day starts at its first open exercise.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [preview.selectedDate]);

  useEffect(() => {
    if (!preview.rest) setRestOpen(false);
  }, [preview.rest]);

  const item = preview.items[Math.min(index, preview.items.length - 1)];
  if (!item) {
    return (
      <div className="v3">
        <PreviewBar current="v3" hasEdits={preview.hasPreviewEdits} onReset={preview.resetPreview} />
        <p className="v3-empty">Nothing planned for this day.</p>
      </div>
    );
  }

  const go = (next: number) => setIndex(Math.max(0, Math.min(preview.items.length - 1, next)));
  const allDone = preview.items.every(isComplete);

  return (
    <div className="v3">
      <PreviewBar current="v3" hasEdits={preview.hasPreviewEdits} onReset={preview.resetPreview} />
      <header className="v3-top">
        <div className="v3-top-row">
          <div className="v3-day">
            <button type="button" aria-label="Previous day" onClick={() => preview.shiftDate(-1)}><ChevronLeft aria-hidden="true" /></button>
            <div>
              <small>{formatDay(preview.selectedDate, preview.todayKey)}</small>
              <strong>{preview.session}</strong>
            </div>
            <button type="button" aria-label="Next day" onClick={() => preview.shiftDate(1)}><ChevronRight aria-hidden="true" /></button>
          </div>
          <div className="v3-top-tools">
            {preview.rest && !restOpen ? (
              <button type="button" className="v3-rest-chip" onClick={() => setRestOpen(true)}>
                <Timer aria-hidden="true" /> {formatClock(preview.restRemaining)}
              </button>
            ) : preview.log.startedAt && !preview.log.finishedAt ? (
              <span className="v3-elapsed">{formatClock(preview.elapsedSeconds)}</span>
            ) : null}
            <button type="button" className="v3-round" aria-label="All exercises" onClick={() => setShowList(true)}>
              <ListOrdered aria-hidden="true" />
            </button>
          </div>
        </div>
        <div className="v3-segments" aria-hidden="true">
          {preview.items.map((entry, entryIndex) => (
            <span
              key={entry.exercise.id}
              className={`${isComplete(entry) ? 'done' : ''} ${entryIndex === index ? 'on' : ''}`}
              style={{ ['--fill' as string]: `${(entry.filledCount / entry.sets.length) * 100}%` }}
            />
          ))}
        </div>
      </header>

      {summary || (preview.log.finishedAt && !reviewing) ? (
        <Summary
          preview={preview}
          onBack={() => {
            setSummary(false);
            setReviewing(true);
            setIndex(0);
          }}
        />
      ) : (
        <ExerciseFocus
          key={item.exercise.id}
          item={item}
          position={index + 1}
          total={preview.items.length}
          thumb={thumbs.get(item.exercise.name)}
          preview={preview}
          onPrev={() => go(index - 1)}
          onNext={() => {
            const nextOpen = preview.items.findIndex((entry, entryIndex) => entryIndex > index && !isComplete(entry));
            if (nextOpen !== -1) go(nextOpen);
            else if (allDone || index === preview.items.length - 1) setSummary(true);
            else go(index + 1);
          }}
          onLogged={() => setRestOpen(true)}
        />
      )}

      {restOpen && preview.rest && <RestOverlay preview={preview} item={item} onHide={() => setRestOpen(false)} />}
      {showList && (
        <ListSheet
          preview={preview}
          current={index}
          thumbs={thumbs}
          onPick={(next) => {
            go(next);
            setSummary(false);
            setReviewing(true);
            setShowList(false);
          }}
          onFinish={() => {
            setSummary(true);
            setShowList(false);
          }}
          onClose={() => setShowList(false)}
        />
      )}
    </div>
  );
}

function BigStepper({ label, unit, value, placeholder, step, onChange }: { label: string; unit: string; value: string; placeholder: string; step: number; onChange: (value: string) => void }) {
  const bump = (direction: number) => {
    const current = Number(value || (placeholder === 'BW' ? 0 : placeholder) || 0);
    const next = Math.max(0, Math.round((current + direction * step) * 10) / 10);
    onChange(next === 0 && unit === 'lb' ? '' : String(next));
  };
  return (
    <div className="v3-stepper">
      <span className="v3-stepper-label">{unit === label.toLowerCase() ? label : `${label} · ${unit}`}</span>
      <label>
        <input
          type="number"
          inputMode="decimal"
          aria-label={label}
          placeholder={placeholder}
          value={value}
          onChange={(event) => onChange(event.target.value)}
        />
      </label>
      <div className="v3-stepper-buttons">
        <button type="button" aria-label={`Less ${label.toLowerCase()}`} onClick={() => bump(-1)}><Minus aria-hidden="true" /></button>
        <button type="button" aria-label={`More ${label.toLowerCase()}`} onClick={() => bump(1)}><Plus aria-hidden="true" /></button>
      </div>
    </div>
  );
}

function ExerciseFocus({
  item,
  position,
  total,
  thumb,
  preview,
  onPrev,
  onNext,
  onLogged,
}: {
  item: PreviewExercise;
  position: number;
  total: number;
  thumb?: string;
  preview: Preview;
  onPrev: () => void;
  onNext: () => void;
  onLogged: () => void;
}) {
  const [draft, setDraft] = useState(() => draftFor(item));
  useEffect(() => {
    setDraft(draftFor(item));
    // Refresh the suggestion after each logged set.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [item.filledCount]);

  const swipe = useRef<{ x: number; y: number } | null>(null);
  const id = item.exercise.id;
  const nextIndex = item.sets.findIndex((set) => !isSetFilled(set));
  const setsDone = nextIndex === -1;
  const canLog = item.isStretch ? Boolean(draft.reps.trim()) : Boolean(draft.reps.trim() || draft.pounds.trim());

  return (
    <main className="v3-main">
      <section
        className="v3-hero"
        onPointerDown={(event) => {
          swipe.current = { x: event.clientX, y: event.clientY };
        }}
        onPointerUp={(event) => {
          const start = swipe.current;
          swipe.current = null;
          if (!start) return;
          const dx = event.clientX - start.x;
          if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(event.clientY - start.y)) {
            if (dx < 0) onNext();
            else onPrev();
          }
        }}
      >
        {thumb ? <img src={thumb} alt="" /> : <span className="v3-hero-blank"><Dumbbell aria-hidden="true" /></span>}
        <div className="v3-hero-text">
          <small>{item.sectionLabel} · {position} of {total}</small>
          <h1>{item.exercise.name}</h1>
          <p>{targetLabel(item.exercise, item.isStretch)}{item.previous.length ? ` · last ${formatSet(item.previous[0], item.isStretch)}` : ''}</p>
        </div>
        <button type="button" className="v3-nav prev" aria-label="Previous exercise" disabled={position === 1} onClick={onPrev}><ChevronLeft aria-hidden="true" /></button>
        <button type="button" className="v3-nav next" aria-label="Next exercise" onClick={onNext}><ChevronRight aria-hidden="true" /></button>
      </section>

      <ol className="v3-sets" aria-label="Sets">
        {item.sets.map((set, setIndex) => {
          const filled = isSetFilled(set);
          return (
            <li key={set.id} className={`${filled ? 'filled' : ''} ${setIndex === nextIndex ? 'current' : ''}`}>
              <button
                type="button"
                aria-label={filled ? `Set ${setIndex + 1}, ${formatSet(set, item.isStretch)}. Tap to undo` : `Set ${setIndex + 1}, not logged`}
                disabled={!filled}
                onClick={() => preview.clearSet(id, setIndex)}
              >
                {filled ? formatSet(set, item.isStretch).replace(' × ', '×') : setIndex + 1}
              </button>
            </li>
          );
        })}
        <li className="add">
          <button type="button" aria-label="Add a set" onClick={() => preview.addSet(id)}><Plus aria-hidden="true" /></button>
        </li>
      </ol>

      {item.skipped ? (
        <div className="v3-actions">
          <p className="v3-note">Skipped today.</p>
          <button type="button" className="v3-primary" onClick={() => preview.setSkipped(id, false)}>Do it after all</button>
          <button type="button" className="v3-secondary" onClick={onNext}>Next exercise</button>
        </div>
      ) : setsDone ? (
        <div className="v3-actions">
          <p className="v3-note">{item.sets.length === 1 ? 'Logged.' : `All ${item.sets.length} sets logged.`} Nice.</p>
          <button type="button" className="v3-primary" onClick={onNext}>Next exercise</button>
          <button type="button" className="v3-secondary" onClick={() => preview.addSet(id)}>One more set</button>
        </div>
      ) : (
        <>
          <div className="v3-steppers">
            {!item.isStretch && (
              <BigStepper label="Weight" unit="lb" step={5} placeholder="BW" value={draft.pounds} onChange={(pounds) => setDraft((current) => ({ ...current, pounds }))} />
            )}
            <BigStepper
              label={item.isStretch ? 'Hold' : 'Reps'}
              unit={item.isStretch ? 'sec' : 'reps'}
              step={item.isStretch ? 5 : 1}
              placeholder="0"
              value={draft.reps}
              onChange={(reps) => setDraft((current) => ({ ...current, reps }))}
            />
          </div>
          <div className="v3-actions">
            <button
              type="button"
              className="v3-primary"
              disabled={!canLog}
              onClick={() => {
                preview.logValues(id, item.isStretch ? { holdSeconds: draft.reps, reps: '' } : { pounds: draft.pounds, reps: draft.reps });
                if (item.restSeconds > 0) onLogged();
              }}
            >
              Log set {nextIndex + 1}
            </button>
            <button type="button" className="v3-secondary" onClick={() => { preview.setSkipped(id, true); onNext(); }}>
              Skip exercise
            </button>
          </div>
        </>
      )}
    </main>
  );
}

function RestOverlay({ preview, item, onHide }: { preview: Preview; item: PreviewExercise; onHide: () => void }) {
  const total = preview.rest?.total ?? 1;
  const fraction = Math.max(0, Math.min(1, preview.restRemaining / total));
  const radius = 120;
  const circumference = 2 * Math.PI * radius;
  const nextIndex = item.sets.findIndex((set) => !isSetFilled(set));
  const draft = draftFor(item);
  return (
    <div className="v3-rest" role="dialog" aria-label="Rest">
      <button type="button" className="v3-rest-hide" onClick={onHide} aria-label="Hide rest timer"><X aria-hidden="true" /></button>
      <svg viewBox="0 0 280 280" aria-hidden="true">
        <circle cx="140" cy="140" r={radius} className="track" />
        <circle
          cx="140"
          cy="140"
          r={radius}
          className="fill"
          strokeDasharray={circumference}
          strokeDashoffset={circumference * (1 - fraction)}
        />
      </svg>
      <div className="v3-rest-center">
        <small>Rest</small>
        <strong>{formatClock(preview.restRemaining)}</strong>
      </div>
      <p className="v3-rest-next">
        {nextIndex === -1
          ? 'That was the last set. Next exercise when you are ready.'
          : `Up next: set ${nextIndex + 1}${draft.reps ? ` · ${item.isStretch ? `${draft.reps}s` : `${draft.pounds || 'BW'} × ${draft.reps}`}` : ''}`}
      </p>
      <div className="v3-rest-buttons">
        <button type="button" onClick={() => preview.addRest(-15)}>−15s</button>
        <button type="button" onClick={() => preview.addRest(15)}>+15s</button>
        <button type="button" className="go" onClick={preview.stopRest}>Skip rest</button>
      </div>
    </div>
  );
}

function ListSheet({
  preview,
  current,
  thumbs,
  onPick,
  onFinish,
  onClose,
}: {
  preview: Preview;
  current: number;
  thumbs: Map<string, string>;
  onPick: (index: number) => void;
  onFinish: () => void;
  onClose: () => void;
}) {
  return (
    <div className="v3-sheet-backdrop" onClick={onClose}>
      <section className="v3-sheet" role="dialog" aria-modal="true" aria-label="All exercises" onClick={(event) => event.stopPropagation()}>
        <header>
          <h2>{preview.session}</h2>
          <button type="button" className="v3-round" aria-label="Close" onClick={onClose}><X aria-hidden="true" /></button>
        </header>
        <ul>
          {preview.items.map((entry, entryIndex) => (
            <li key={entry.exercise.id}>
              <button type="button" className={entryIndex === current ? 'on' : ''} onClick={() => onPick(entryIndex)}>
                {thumbs.get(entry.exercise.name) ? <img src={thumbs.get(entry.exercise.name)} alt="" loading="lazy" /> : <span className="v3-mini-blank" />}
                <span>
                  <b>{entry.exercise.name}</b>
                  <small>{entry.skipped ? 'Skipped' : `${entry.filledCount}/${entry.sets.length} sets`}</small>
                </span>
                <i className={isComplete(entry) ? 'done' : ''} aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
        <button type="button" className="v3-primary" onClick={onFinish}>Finish workout</button>
      </section>
    </div>
  );
}

function Summary({ preview, onBack }: { preview: Preview; onBack: () => void }) {
  const { stats } = preview;
  const finished = Boolean(preview.log.finishedAt);
  return (
    <main className="v3-main v3-summary">
      <Trophy aria-hidden="true" className="v3-trophy" />
      <h1>{finished ? 'Workout done' : 'Ready to finish?'}</h1>
      <div className="v3-summary-grid">
        <div><b>{stats.done}</b><span>sets</span></div>
        <div><b>{stats.volume.toLocaleString()}</b><span>lb</span></div>
        <div><b>{stats.exercisesDone}/{stats.exercises}</b><span>exercises</span></div>
      </div>
      <div className="v3-actions">
        {!finished && (
          <button type="button" className="v3-primary" disabled={stats.done === 0} onClick={preview.finish}>Finish workout</button>
        )}
        <button type="button" className="v3-secondary" onClick={onBack}>{finished ? 'Look over each exercise' : 'Keep going'}</button>
      </div>
    </main>
  );
}
