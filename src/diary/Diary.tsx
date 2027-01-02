import { useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  ChevronLeft,
  ChevronRight,
  Disc,
  Dumbbell,
  History,
  Info,
  Minus,
  Moon,
  Plus,
  Scale,
  Timer,
  Trash2,
  Trophy,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { addDays, parseDateKey, startOfWeek, toDateKey } from '../dateUtils';
import { useSheetHistory } from '../board';
import type { FreeExerciseRecord } from '../exerciseLibrary';
import { collectExerciseSessions, estimateOneRepMax, isSetFilled, sparklinePoints } from '../insights';
import { MobilityCard } from '../home/MobilityRoutine';
import { swapOptions, sessionDisplayLabel } from '../program';
import type { Exercise, ExerciseKind, LogsByDate, Preferences, WorkoutLog } from '../types';
import { bodyWeightHistory, draftNextSet, formatLoggedSet } from './bodyweight';
import { BAR_WEIGHTS, calculatePlates, formatPlateBreakdown, type BarWeight } from './plates';
import { buildHistory, formatClock, formatDay, targetLabel, useDiary } from './useDiary';
import type { DiaryItem, DiaryState } from './useDiary';
import './diary.css';

export interface DiaryProps {
  logs: LogsByDate;
  preferences: Preferences;
  setPreferences: (update: (current: Preferences) => Preferences) => void;
  todayKey: string;
  selectedDate: string;
  setSelectedDate: (dateKey: string) => void;
  getExercises: (dateKey: string) => Exercise[];
  updateLog: (dateKey: string, updater: (log: WorkoutLog) => WorkoutLog) => void;
  updateExerciseOrder: (dateKey: string, exerciseIds: string[]) => void;
  clearLog: (dateKey: string) => void;
  library: FreeExerciseRecord[];
  onShowGuide: (exercise: Exercise) => void;
  onSwap: (dateKey: string, exercise: Exercise, alternative: Exercise) => void;
}

export function Diary(props: DiaryProps) {
  const diary = useDiary(props);
  const [openId, setOpenId] = useState<string | null>(null);
  const openItem = diary.items.find((item) => item.exercise.id === openId) ?? null;
  const nextUp = diary.log.daySkipped
    ? undefined
    : diary.items.find((item) => !item.skipped && !item.done && item.filledCount < item.sets.length);
  const suggestions = useMemo(() => {
    const names = new Set<string>();
    for (const log of Object.values(props.logs)) {
      log.exerciseSnapshot?.forEach((exercise) => names.add(exercise.name));
      Object.values(log.details).forEach((detail) => {
        if (detail.exerciseName?.trim()) names.add(detail.exerciseName.trim());
      });
    }
    diary.items.forEach((item) => names.add(item.exercise.name));
    return [...names].sort((a, b) => a.localeCompare(b));
  }, [props.logs, diary.items]);

  return (
    <div className="dy">
      <div className="dy-top">
        <header className="dy-head">
          <h1>{formatDay(diary.selectedDate, diary.todayKey)}</h1>
          <span>{sessionDisplayLabel(diary.session)}</span>
        </header>
        <WeekStrip diary={diary} />
      </div>

      <div className="dy-grid">
        <div className="dy-rail">
          {diary.log.daySkipped ? (
            <section className="dy-card dy-restday">
              <Moon aria-hidden="true" />
              <div>
                <strong>Day skipped</strong>
                <span>Nothing to log for this day.</span>
              </div>
              <button type="button" onClick={() => diary.setRestDay(false)}>Undo</button>
            </section>
          ) : (
            <Summary diary={diary} />
          )}

          <BodyWeightCard diary={diary} />

          <MobilityCard dateKey={diary.selectedDate} />
        </div>

        <div className="dy-main">
          {!diary.log.daySkipped && diary.sections.map((section) => {
            const done = section.items.reduce((total, item) => total + (item.skipped ? 0 : item.filledCount), 0);
            const planned = section.items.reduce((total, item) => total + (item.skipped ? 0 : item.sets.length), 0);
            const next = section.items.find((item) => !item.skipped && !item.done && item.filledCount < item.sets.length);
            return (
              <section key={section.key} className="dy-card dy-meal">
                <header>
                  <h2>{section.label}</h2>
                  <span>{done}/{planned}</span>
                </header>
                <ul>
                  {section.items.map((item) => (
                    <DiaryRow key={item.exercise.id} item={item} onOpen={() => setOpenId(item.exercise.id)} onSwap={(alternative) => props.onSwap(diary.selectedDate, item.exercise, alternative)} />
                  ))}
                </ul>
                <footer>
                  <button type="button" disabled={!next} onClick={() => next && setOpenId(next.exercise.id)}>
                    {next ? `Log ${next.exercise.name}` : 'All logged'}
                  </button>
                </footer>
              </section>
            );
          })}

          {!diary.log.daySkipped && diary.items.length === 0 && (
            <section className="dy-card dy-empty">{diary.session === 'Rest / Walk / Badminton' ? 'Rest day. Nothing to log.' : 'Nothing is planned for this day.'}</section>
          )}

          {!diary.log.daySkipped && (
            <AddExerciseCard diary={diary} suggestions={suggestions} />
          )}

          <NotesCard key={diary.selectedDate} diary={diary} />

          {!diary.log.daySkipped && (diary.log.finishedAt ? (
            <section className="dy-card dy-complete">
              <Check aria-hidden="true" />
              <div>
                <strong>Workout complete</strong>
                <span>
                  {diary.stats.done} sets, {diary.stats.volume.toLocaleString()} lb moved
                  {diary.durationSeconds > 0 ? `, ${Math.round(diary.durationSeconds / 60)} min` : ''}
                </span>
              </div>
              <button type="button" onClick={diary.reopen}>Reopen</button>
            </section>
          ) : (
            <button type="button" className="dy-complete-button" disabled={diary.stats.done === 0} onClick={diary.finish}>
              Finish workout
            </button>
          ))}

          <div className="dy-day-actions">
            {!diary.log.daySkipped && (
              <button type="button" onClick={() => diary.setRestDay(true)}>
                <Moon aria-hidden="true" /> Skip this day
              </button>
            )}
            {props.logs[diary.selectedDate] && (
              <button type="button" className="danger" onClick={() => props.clearLog(diary.selectedDate)}>
                <Trash2 aria-hidden="true" /> Clear this day
              </button>
            )}
          </div>
        </div>
      </div>

      {!openItem && (diary.rest || diary.restDone || nextUp) && (
        <div className="dy-dock">
          {diary.rest && (
            <div className="dy-rest" role="timer" aria-label="Rest timer">
              <Timer aria-hidden="true" />
              <span>Rest</span>
              <strong>{formatClock(diary.restRemaining)}</strong>
              <button
                type="button"
                className="dy-sound"
                aria-label={diary.restSound ? 'Mute rest chime' : 'Unmute rest chime'}
                aria-pressed={diary.restSound}
                onClick={diary.toggleRestSound}
              >
                {diary.restSound ? <Volume2 aria-hidden="true" /> : <VolumeX aria-hidden="true" />}
              </button>
              <button type="button" onClick={() => diary.addRest(30)}>+30s</button>
              <button type="button" onClick={diary.stopRest}>Skip</button>
            </div>
          )}
          {!diary.rest && diary.restDone && (
            <div className="dy-rest dy-rest-done" role="status" aria-live="polite">
              <Check aria-hidden="true" />
              <span>Rest done — ready for your next set.</span>
              <button type="button" onClick={diary.dismissRestDone}>Dismiss</button>
            </div>
          )}
          {nextUp && (
            <button type="button" className="dy-fab" onClick={() => setOpenId(nextUp.exercise.id)}>
              <Plus aria-hidden="true" />
              <span>Log {nextUp.exercise.name}</span>
            </button>
          )}
        </div>
      )}

      {openItem && (
        <LogSheet
          key={openItem.exercise.id}
          item={openItem}
          diary={diary}
          isFirst={diary.items[0]?.exercise.id === openItem.exercise.id}
          isLast={diary.items[diary.items.length - 1]?.exercise.id === openItem.exercise.id}
          onShowGuide={() => props.onShowGuide(openItem.exercise)}
          onClose={() => setOpenId(null)}
        />
      )}
    </div>
  );
}

function WeekStrip({ diary }: { diary: DiaryState }) {
  const loggedDays = useMemo(() => new Set(diary.history.map((day) => day.dateKey)), [diary.history]);
  const start = startOfWeek(parseDateKey(diary.selectedDate));
  const days = Array.from({ length: 7 }, (_, index) => toDateKey(addDays(start, index)));
  return (
    <div className="dy-week">
      <button type="button" aria-label="Previous week" onClick={() => diary.shiftDate(-7)}>
        <ChevronLeft aria-hidden="true" />
      </button>
      <div className="dy-week-days">
        {days.map((dateKey) => {
          const date = parseDateKey(dateKey);
          return (
            <button
              type="button"
              key={dateKey}
              className={`${dateKey === diary.selectedDate ? 'on' : ''} ${dateKey === diary.todayKey ? 'today' : ''}`}
              aria-label={formatDay(dateKey, diary.todayKey)}
              aria-pressed={dateKey === diary.selectedDate}
              onClick={() => diary.setSelectedDate(dateKey)}
            >
              <small>{date.toLocaleDateString('en-US', { weekday: 'narrow' })}</small>
              <b>{date.getDate()}</b>
              <i className={loggedDays.has(dateKey) ? 'dot' : ''} aria-hidden="true" />
            </button>
          );
        })}
      </div>
      <button type="button" aria-label="Next week" onClick={() => diary.shiftDate(7)}>
        <ChevronRight aria-hidden="true" />
      </button>
    </div>
  );
}

function Summary({ diary }: { diary: DiaryState }) {
  const { stats } = diary;
  const pct = stats.planned ? Math.round((stats.done / stats.planned) * 100) : 0;
  const time = diary.elapsedSeconds > 0
    ? formatClock(diary.elapsedSeconds)
    : diary.durationSeconds > 0 ? `${Math.round(diary.durationSeconds / 60)}m` : '—';
  return (
    <section className="dy-card dy-summary" aria-label="Sets remaining">
      <h2>Sets remaining{diary.items.some((item) => item.exercise.target.setStructure) ? <small>Warm-up sets aren’t counted</small> : null}</h2>
      <div className="dy-equation">
        <div><b>{stats.planned}</b><span>Planned</span></div>
        <i>−</i>
        <div><b>{stats.done}</b><span>Logged</span></div>
        <i>=</i>
        <div className="left"><b>{stats.left}</b><span>Left</span></div>
      </div>
      <div className="dy-bar" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="Sets logged">
        <span style={{ width: `${pct}%` }} />
      </div>
      <div className="dy-macros">
        <div><b>{stats.volume.toLocaleString()}</b><span>lb moved</span></div>
        <div><b>{stats.exercisesDone}/{stats.exercises}</b><span>exercises</span></div>
        <div><b>{time}</b><span>time</span></div>
      </div>
    </section>
  );
}

function BodyWeightCard({ diary }: { diary: DiaryState }) {
  const todays = diary.log.bodyWeight ?? '';
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(todays);
  const [error, setError] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    setValue(todays);
    setEditing(false);
    setError('');
  }, [todays, diary.selectedDate]);
  useEffect(() => {
    if (editing) inputRef.current?.focus();
  }, [editing]);

  const monthAgo = toDateKey(addDays(parseDateKey(diary.selectedDate), -30));
  const points = bodyWeightHistory(diary.logs, monthAgo).filter((point) => point.dateKey <= diary.selectedDate);
  const latest = diary.bodyWeight;
  const first = points[0];
  const change = latest && first && first.dateKey !== latest.dateKey ? Math.round((latest.pounds - first.pounds) * 10) / 10 : null;

  const save = () => {
    if (!diary.setBodyWeight(value)) {
      setError('Enter a weight between 50 and 700 lb, or leave blank to clear.');
      return;
    }
    setError('');
    setEditing(false);
  };

  return (
    <section className="dy-card dy-bw" aria-label="Body weight">
      <Scale aria-hidden="true" className="dy-bw-icon" />
      <div className="dy-bw-text">
        <span>Body weight</span>
        {editing ? (
          <>
            <form
              className="dy-bw-form"
              onSubmit={(event) => {
                event.preventDefault();
                save();
              }}
            >
              <input
                ref={inputRef}
                type="number"
                inputMode="decimal"
                step="0.1"
                min="50"
                max="700"
                aria-label="Body weight in pounds"
                aria-invalid={error ? true : undefined}
                placeholder={latest ? String(latest.pounds) : 'lb'}
                value={value}
                onChange={(event) => {
                  setValue(event.target.value);
                  if (error) setError('');
                }}
              />
              <span>lb</span>
              <button type="submit">Save</button>
              <button type="button" className="ghost" onClick={() => { setEditing(false); setError(''); setValue(todays); }}>Cancel</button>
            </form>
            {error && <small className="dy-error" role="alert">{error}</small>}
          </>
        ) : (
          <b>
            {latest ? `${latest.pounds} lb` : 'Not logged yet'}
            {latest && latest.dateKey !== diary.selectedDate && <small> · {formatDay(latest.dateKey, diary.todayKey)}</small>}
          </b>
        )}
        {!editing && (
          <small>
            {change !== null
              ? `${change > 0 ? '+' : ''}${change} lb over 30 days. Counts toward body weight sets.`
              : 'Used for dips, pull-ups and other body weight sets.'}
          </small>
        )}
      </div>
      {!editing && points.length > 1 && <Sparkline values={points.map((point) => point.pounds)} />}
      {!editing && (
        <button type="button" className="dy-bw-edit" onClick={() => setEditing(true)}>
          {todays ? 'Edit' : 'Weigh in'}
        </button>
      )}
    </section>
  );
}

function Sparkline({ values }: { values: number[] }) {
  const max = Math.max(...values);
  const min = Math.min(...values);
  const span = max - min || 1;
  const points = values
    .map((value, index) => `${(index / Math.max(1, values.length - 1)) * 60},${22 - ((value - min) / span) * 20}`)
    .join(' ');
  return (
    <svg className="dy-spark" viewBox="0 0 60 24" aria-hidden="true">
      <polyline points={points} fill="none" />
    </svg>
  );
}

function setRole(exercise: Exercise, index: number): string {
  if (exercise.target.setStructure === 'upper-drop') return ['Warm-up', 'Main', 'Heavy', 'Drop'][index] ?? `Set ${index + 1}`;
  if (exercise.target.setStructure === 'legs') return ['Warm-up', 'Main', 'Heavy'][index] ?? `Set ${index + 1}`;
  return `Set ${index + 1}`;
}

function DiaryRow({ item, onOpen, onSwap }: { item: DiaryItem; onOpen: () => void; onSwap: (alternative: Exercise) => void }) {
  const complete = item.done || item.filledCount >= item.sets.length;
  const firstPrevious = item.previous[0];
  const lastTime = firstPrevious ? `Last time ${formatLoggedSet(firstPrevious, item.loadType, item.isStretch)}` : '';
  return (
    <li>
      <button type="button" className={`dy-row ${item.skipped ? 'skipped' : ''}`} onClick={onOpen}>
        {item.thumb ? <img src={item.thumb} alt="" loading="lazy" /> : <span className="dy-thumb"><Dumbbell aria-hidden="true" /></span>}
        <span className="dy-row-text">
          <span className="dy-row-name">
            <b>{item.exercise.name}</b>
            {item.exercise.extra && <span className="dy-chip">Added</span>}
            {item.isNewBest && (
              <span className="dy-chip pr" aria-label="New best">
                <Trophy aria-hidden="true" /> New best
              </span>
            )}
          </span>
          <small>
            {targetLabel(item.exercise, item.isStretch)}
            {!item.isStretch && item.loadType === 'bodyweight' ? ', body weight' : ''}{lastTime ? `. ${lastTime}` : ''}
          </small>
        </span>
        <span className={`dy-count ${complete ? 'done' : item.filledCount ? 'part' : ''}`}>
          {item.skipped ? 'Skip' : complete ? <Check aria-label="Done" /> : `${item.filledCount}/${item.sets.length}`}
        </span>
      </button>
      {swapOptions(item.exercise).length > 1 && item.filledCount === 0 && !item.done && (
        <label className="dy-swap">Swap
          <select aria-label={`Swap ${item.exercise.name}`} value={item.exercise.id} onChange={(event) => {
            const alternative = swapOptions(item.exercise).find((option) => option.id === event.target.value);
            if (alternative) onSwap(alternative);
          }}>
            {swapOptions(item.exercise).map((option) => <option key={option.id} value={option.id}>{option.name}</option>)}
          </select>
        </label>
      )}
    </li>
  );
}

function Stepper({
  label,
  value,
  step,
  onChange,
  placeholder,
  unit,
  allowEmpty,
}: {
  label: string;
  value: string;
  step: number;
  onChange: (value: string) => void;
  placeholder: string;
  unit?: string;
  allowEmpty?: boolean;
}) {
  const bump = (direction: number) => {
    const current = Number(value || 0);
    const next = Math.max(0, Math.round((current + direction * step) * 10) / 10);
    onChange(next === 0 && allowEmpty ? '' : String(next));
  };
  return (
    <div className="dy-stepper">
      <span>{label}</span>
      <div>
        <button type="button" aria-label={`Less ${label.toLowerCase()}`} onClick={() => bump(-1)}><Minus aria-hidden="true" /></button>
        <label>
          <input
            inputMode="decimal"
            type="number"
            min="0"
            aria-label={label}
            placeholder={placeholder}
            value={value}
            onChange={(event) => {
              const raw = event.target.value;
              if (raw === '') {
                onChange('');
                return;
              }
              const parsed = Number(raw);
              if (Number.isFinite(parsed) && parsed < 0) {
                onChange('0');
                return;
              }
              onChange(raw);
            }}
          />
          {unit && <em>{unit}</em>}
        </label>
        <button type="button" aria-label={`More ${label.toLowerCase()}`} onClick={() => bump(1)}><Plus aria-hidden="true" /></button>
      </div>
    </div>
  );
}

function PlateCalculator({ weight }: { weight: number }) {
  const [bar, setBar] = useState<BarWeight>(45);
  const breakdown = calculatePlates(weight, bar);

  return (
    <div className="dy-plates" aria-label="Plate calculator">
      <div className="dy-plates-head">
        <span>{formatPlateBreakdown(breakdown)}</span>
        <div className="dy-bar-switch" role="group" aria-label="Bar weight">
          {BAR_WEIGHTS.map((option) => (
            <button
              key={option}
              type="button"
              aria-pressed={bar === option}
              onClick={() => setBar(option)}
            >
              {option} lb bar
            </button>
          ))}
        </div>
      </div>
      {!breakdown.tooLight && breakdown.perSide.length > 0 && (
        <div className="dy-plate-visual" aria-hidden="true">
          <span className="dy-plate-shaft" />
          {breakdown.perSide.flatMap((load) =>
            Array.from({ length: load.count }, (_, index) => (
              <span
                key={`${load.weight}-${index}`}
                className={`dy-plate p-${String(load.weight).replace('.', '-')}`}
              >
                {load.weight}
              </span>
            )),
          )}
        </div>
      )}
      {breakdown.remainder !== 0 && !breakdown.tooLight && (
        <small className="dy-plates-note">
          Closest load is {breakdown.total} lb ({breakdown.remainder > 0 ? `${breakdown.remainder}` : `+${Math.abs(breakdown.remainder)}`} lb off).
        </small>
      )}
    </div>
  );
}

function AddExerciseCard({ diary, suggestions }: { diary: DiaryState; suggestions: string[] }) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [kind, setKind] = useState<ExerciseKind>('strength');
  const inputRef = useRef<HTMLInputElement>(null);
  const listId = useId();

  useEffect(() => {
    if (open) inputRef.current?.focus();
  }, [open]);

  if (!open) {
    return (
      <button type="button" className="dy-add-trigger" onClick={() => setOpen(true)}>
        <Plus aria-hidden="true" />
        <span>Add exercise for today</span>
      </button>
    );
  }

  const submit = () => {
    if (!diary.addExercise(name, kind)) return;
    setName('');
    setKind('strength');
    setOpen(false);
  };

  return (
    <form
      className="dy-card dy-add-form"
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
    >
      <label>
        <span>Add one exercise just for today</span>
        <input
          ref={inputRef}
          list={listId}
          value={name}
          placeholder="Calf raises, face pulls…"
          onChange={(event) => setName(event.target.value)}
        />
        <datalist id={listId}>
          {suggestions.map((suggestion) => (
            <option key={suggestion} value={suggestion} />
          ))}
        </datalist>
      </label>
      <div className="dy-add-row">
        <select aria-label="Exercise type" value={kind} onChange={(event) => setKind(event.target.value as ExerciseKind)}>
          <option value="strength">Strength</option>
          <option value="stretch">Stretch</option>
        </select>
        <button type="submit" className="primary" disabled={!name.trim()}>Add</button>
        <button type="button" className="ghost" onClick={() => { setOpen(false); setName(''); }}>Cancel</button>
      </div>
    </form>
  );
}

function LogSheet({
  item,
  diary,
  isFirst,
  isLast,
  onShowGuide,
  onClose,
}: {
  item: DiaryItem;
  diary: DiaryState;
  isFirst: boolean;
  isLast: boolean;
  onShowGuide: () => void;
  onClose: () => void;
}) {
  const sheetHistory = useSheetHistory(true, onClose);
  const dialogRef = useRef<HTMLElement>(null);
  const draft = () =>
    draftNextSet({
      sets: item.sets,
      previous: item.previous,
      loadType: item.loadType,
      isStretch: item.isStretch,
      targetReps: item.exercise.target.repMax ?? item.exercise.target.repMin,
    });
  const [pounds, setPounds] = useState(() => draft().pounds);
  const [reps, setReps] = useState(() => draft().reps);
  const [showPlates, setShowPlates] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const draftPending = useRef(false);
  const filledKey = item.sets.map((set) => (isSetFilled(set) ? '1' : '0')).join('');

  // After a logged set (not after removing one), line up the next set.
  useEffect(() => {
    if (!draftPending.current) return;
    draftPending.current = false;
    const next = draft();
    setPounds((current) => next.pounds || current);
    setReps((current) => next.reps || current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filledKey]);

  useEffect(() => {
    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const dialog = dialogRef.current;
    dialog?.querySelector<HTMLButtonElement>('button.dy-log:not([disabled]), button:not([disabled])')?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        sheetHistory.close();
        return;
      }
      if (event.key !== 'Tab' || !dialog) return;
      const focusable = Array.from(
        dialog.querySelectorAll<HTMLElement>('button, a[href], input, select, textarea, [tabindex="0"]'),
      ).filter((element) => !element.hasAttribute('disabled') && element.getClientRects().length > 0);
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (!first || !last) {
        event.preventDefault();
        return;
      }
      const active = document.activeElement;
      if (!dialog.contains(active) || (event.shiftKey && active === first)) {
        event.preventDefault();
        (event.shiftKey ? last : first).focus();
      } else if (!event.shiftKey && active === last) {
        event.preventDefault();
        first.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    document.body.classList.add('dy-locked');
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.classList.remove('dy-locked');
      previousFocus?.focus();
    };
  }, []);

  const id = item.exercise.id;
  const weighted = !item.isStretch && item.loadType === 'weighted';
  const firstEmpty = item.sets.findIndex((set) => !isSetFilled(set));
  const nextNumber = (firstEmpty === -1 ? item.sets.length : firstEmpty) + 1;
  const parsedWeight = Number(pounds);
  const needsWeight = weighted && !(parsedWeight > 0);
  const canLog = Number(reps) > 0 && !needsWeight;
  const bw = diary.bodyWeight?.pounds;
  const sessions = useMemo(
    () => (showHistory ? collectExerciseSessions(item.exercise.name, diary.logs, diary.getExercises) : []),
    [showHistory, item.exercise.name, diary.logs, diary.getExercises],
  );
  const historyBest = useMemo(() => {
    let best: { pounds: number; reps: number; volume: number } | null = null;
    for (const session of sessions) {
      if (session.topSet && (!best || session.topSet.volume > best.volume)) best = session.topSet;
    }
    return best;
  }, [sessions]);
  const history1rm = useMemo(() => {
    let best: number | null = null;
    for (const session of sessions) {
      for (const set of session.sets) {
        const load = set.weightMode === 'pounds' ? Number(set.pounds) : 0;
        const estimate = estimateOneRepMax(load, Number(set.reps));
        if (estimate !== null && (best === null || estimate > best)) best = estimate;
      }
    }
    return best;
  }, [sessions]);
  const historyTrend = useMemo(() => {
    const raw = sessions.slice(0, 12).reverse().map((session) => session.volume || session.reps);
    return sparklinePoints(raw);
  }, [sessions]);

  const switchLoad = (next: 'weighted' | 'bodyweight') => {
    if (next === item.loadType) return;
    diary.setLoadType(item.exercise, next);
    if (next === 'bodyweight') {
      setPounds('');
      setShowPlates(false);
    }
  };

  let hint = '';
  if (item.isStretch) hint = 'Hold for the time shown.';
  else if (weighted) hint = needsWeight ? 'Type the weight you used.' : '';
  else if (parsedWeight > 0) hint = bw ? `Counts as ${Math.round((bw + parsedWeight) * 10) / 10} lb with your body weight.` : 'Extra load on top of your body weight.';
  else hint = bw ? `Body weight only, ${bw} lb.` : 'Body weight only. Add a weigh-in to count it in lb moved.';

  return (
    <div className="dy-sheet-backdrop" onClick={sheetHistory.close}>
      <section ref={dialogRef} className="dy-sheet" role="dialog" aria-modal="true" aria-label={`Log ${item.exercise.name}`} onClick={(event) => event.stopPropagation()}>
        <div className="dy-grabber" aria-hidden="true" />
        <header className="dy-sheet-head">
          {item.thumb ? <img src={item.thumb} alt="" /> : <span className="dy-thumb big"><Dumbbell aria-hidden="true" /></span>}
          <div>
            <h2>{item.exercise.name}</h2>
            <p>{targetLabel(item.exercise, item.isStretch, true)}{item.restSeconds > 0 ? `. Rest ${item.restSeconds}s` : ''}</p>
          </div>
          <button type="button" className="dy-icon" aria-label="How to do it" onClick={onShowGuide}><Info aria-hidden="true" /></button>
          <button type="button" className="dy-icon" aria-label="Close" onClick={sheetHistory.close}><X aria-hidden="true" /></button>
        </header>

        {(item.isNewBest || item.estimated1rm !== null) && (
          <div className="dy-badges">
            {item.isNewBest && (
              <span className="dy-chip pr"><Trophy aria-hidden="true" /> New best</span>
            )}
            {item.estimated1rm !== null && (
              <span className="dy-chip">Est. 1RM {item.estimated1rm} lb</span>
            )}
          </div>
        )}

        {!item.isStretch && (
          <div className="dy-load" role="radiogroup" aria-label="How this exercise is loaded">
            <button type="button" role="radio" aria-checked={weighted} className={weighted ? 'on' : ''} onClick={() => switchLoad('weighted')}>
              Weights
            </button>
            <button type="button" role="radio" aria-checked={!weighted} className={!weighted ? 'on' : ''} onClick={() => switchLoad('bodyweight')}>
              Body weight
            </button>
          </div>
        )}

        {item.previous.length > 0 && (
          <div className="dy-last">
            <span>Last time{item.previousDate ? `, ${formatDay(item.previousDate, diary.todayKey)}` : ''}</span>
            <div>
              {item.previous.slice(0, 6).map((set, index) => (
                <button
                  type="button"
                  key={set.id + index}
                  onClick={() => {
                    if (item.isStretch) setReps((set.holdSeconds ?? '') || set.reps);
                    else {
                      setPounds(set.weightMode === 'pounds' ? set.pounds : '');
                      setReps(set.reps);
                    }
                  }}
                >
                  {formatLoggedSet(set, item.loadType, item.isStretch)}
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="dy-steppers">
          {!item.isStretch && (
            <Stepper
              label={weighted ? 'Weight' : 'Added weight'}
              unit="lb"
              value={pounds}
              step={weighted ? 5 : 2.5}
              placeholder={weighted ? '0' : 'BW'}
              allowEmpty
              onChange={setPounds}
            />
          )}
          <Stepper
            label={item.isStretch ? 'Hold' : 'Reps'}
            unit={item.isStretch ? 'sec' : undefined}
            value={reps}
            step={item.isStretch ? 5 : 1}
            placeholder="0"
            onChange={setReps}
          />
        </div>
        {hint && <p className={`dy-hint ${needsWeight ? 'warn' : ''}`}>{hint}</p>}

        {weighted && (
          <div className="dy-tool-toggles">
            <button
              type="button"
              className={`dy-tool-toggle ${showPlates ? 'on' : ''}`}
              aria-expanded={showPlates}
              onClick={() => setShowPlates((current) => !current)}
            >
              <Disc aria-hidden="true" /> Plates
            </button>
            <button
              type="button"
              className={`dy-tool-toggle ${showHistory ? 'on' : ''}`}
              aria-expanded={showHistory}
              onClick={() => setShowHistory((current) => !current)}
            >
              <History aria-hidden="true" /> History
            </button>
          </div>
        )}

        {!weighted && (
          <div className="dy-tool-toggles">
            <button
              type="button"
              className={`dy-tool-toggle ${showHistory ? 'on' : ''}`}
              aria-expanded={showHistory}
              onClick={() => setShowHistory((current) => !current)}
            >
              <History aria-hidden="true" /> History
            </button>
          </div>
        )}

        {weighted && showPlates && <PlateCalculator weight={parsedWeight} />}

        {showHistory && (
          <section className="dy-history" aria-label={`${item.exercise.name} history`}>
            {sessions.length === 0 ? (
              <p className="dy-hint">Log it once and your trend shows up here.</p>
            ) : (
              <>
                <div className="dy-history-stats">
                  <span><b>{sessions.length}</b> {sessions.length === 1 ? 'day' : 'days'}</span>
                  {historyBest && <span><b>{historyBest.pounds}×{historyBest.reps}</b> best</span>}
                  {history1rm !== null && <span><b>{history1rm} lb</b> est. 1RM</span>}
                </div>
                {historyTrend.length >= 2 && (
                  <svg className="dy-history-spark" viewBox="0 0 160 36" role="img" aria-label={`Trend across last ${historyTrend.length} sessions`}>
                    <polyline
                      fill="none"
                      points={historyTrend
                        .map((value, index) => `${(index / (historyTrend.length - 1)) * 154 + 3},${32 - value * 28}`)
                        .join(' ')}
                    />
                  </svg>
                )}
                <ul>
                  {sessions.slice(0, 6).map((session) => (
                    <li key={session.dateKey}>
                      <button
                        type="button"
                        disabled={session.dateKey === diary.selectedDate}
                        onClick={() => {
                          sheetHistory.close();
                          diary.setSelectedDate(session.dateKey);
                        }}
                      >
                        <strong>{formatDay(session.dateKey, diary.todayKey)}</strong>
                        <span>{session.sets.map((set) => formatLoggedSet(set, item.loadType, item.isStretch)).join(', ')}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </section>
        )}

        <button
          type="button"
          className="dy-log"
          disabled={!canLog}
          onClick={() => {
            draftPending.current = true;
            diary.logSet(item, { pounds: item.isStretch ? '' : pounds, reps });
          }}
        >
          {item.isStretch ? `Log round ${nextNumber}` : `Log ${setRole(item.exercise, nextNumber - 1)}`}
        </button>

        {diary.rest && (
          <div className="dy-sheet-rest" role="timer">
            <Timer aria-hidden="true" /> Rest {formatClock(diary.restRemaining)}
            <button
              type="button"
              className="dy-sound"
              aria-label={diary.restSound ? 'Mute rest chime' : 'Unmute rest chime'}
              aria-pressed={diary.restSound}
              onClick={diary.toggleRestSound}
            >
              {diary.restSound ? <Volume2 aria-hidden="true" /> : <VolumeX aria-hidden="true" />}
            </button>
            <button type="button" onClick={() => diary.addRest(30)}>+30s</button>
            <button type="button" onClick={diary.stopRest}>Skip</button>
          </div>
        )}
        {!diary.rest && diary.restDone && (
          <div className="dy-sheet-rest dy-rest-done" role="status" aria-live="polite">
            <Check aria-hidden="true" /> Rest done
            <button type="button" onClick={diary.dismissRestDone}>Dismiss</button>
          </div>
        )}

        {item.filledCount > 0 && (
          <ol className="dy-logged">
            {item.sets.map((set, index) =>
              isSetFilled(set) ? (
                <li key={set.id}>
                  <span>{item.isStretch ? `Round ${index + 1}` : setRole(item.exercise, index)}</span>
                  <b>{formatLoggedSet(set, item.loadType, item.isStretch)}</b>
                  <button type="button" aria-label={`Remove set ${index + 1}`} onClick={() => diary.removeSet(item, index)}>
                    <X aria-hidden="true" />
                  </button>
                </li>
              ) : null,
            )}
          </ol>
        )}

        <div className={`dy-sheet-actions ${item.exercise.extra ? 'has-extra' : ''}`}>
          <button type="button" aria-label="Move up" disabled={isFirst} onClick={() => diary.move(id, -1)}><ArrowUp aria-hidden="true" /></button>
          <button type="button" aria-label="Move down" disabled={isLast} onClick={() => diary.move(id, 1)}><ArrowDown aria-hidden="true" /></button>
          {item.exercise.extra && (
            <button
              type="button"
              className="danger"
              aria-label={`Remove ${item.exercise.name}`}
              onClick={() => {
                if (item.filledCount > 0 && !window.confirm(`Remove ${item.exercise.name} and its logged sets from this day?`)) {
                  return;
                }
                diary.removeExercise(id);
                sheetHistory.close();
              }}
            >
              <Trash2 aria-hidden="true" />
            </button>
          )}
          <button type="button" onClick={() => diary.setSkipped(id, !item.skipped)}>{item.skipped ? 'Unskip' : 'Skip today'}</button>
          <button type="button" className="primary" onClick={sheetHistory.close}>Done</button>
        </div>
      </section>
    </div>
  );
}

function NotesCard({ diary }: { diary: DiaryState }) {
  const [value, setValue] = useState(diary.log.notes);
  const latestValueRef = useRef(value);
  const savedRef = useRef(diary.log.notes);
  const setNotesRef = useRef(diary.setNotes);
  latestValueRef.current = value;
  savedRef.current = diary.log.notes;
  setNotesRef.current = diary.setNotes;

  useEffect(() => {
    setValue(diary.log.notes);
  }, [diary.log.notes]);

  useEffect(() => {
    if (value === diary.log.notes) return undefined;
    const timer = window.setTimeout(() => {
      setNotesRef.current(value);
    }, 400);
    return () => window.clearTimeout(timer);
  }, [value, diary.log.notes]);

  useEffect(() => () => {
    if (latestValueRef.current !== savedRef.current) {
      setNotesRef.current(latestValueRef.current);
    }
  }, []);

  return (
    <section className="dy-card dy-notes">
      <label>
        <span>Notes</span>
        <textarea
          rows={2}
          placeholder="How did it feel? Anything to change next time?"
          value={value}
          onChange={(event) => setValue(event.target.value)}
          onBlur={() => {
            if (value !== diary.log.notes) diary.setNotes(value);
          }}
        />
      </label>
    </section>
  );
}

/** Week totals, a 14 day chart and your latest numbers, shown above the Progress tab. */
export function DiaryProgress({
  logs,
  todayKey,
  getExercises,
  preferences,
}: {
  logs: LogsByDate;
  todayKey: string;
  getExercises: (dateKey: string) => Exercise[];
  preferences: Preferences;
}) {
  const history = useMemo(() => buildHistory(logs, todayKey, getExercises, preferences), [logs, todayKey, getExercises, preferences]);
  const days = Array.from({ length: 14 }, (_, index) => toDateKey(addDays(parseDateKey(todayKey), index - 13)));
  const byDate = new Map(history.map((day) => [day.dateKey, day]));
  const maxSets = Math.max(1, ...days.map((dateKey) => byDate.get(dateKey)?.sets ?? 0));
  const weekStart = toDateKey(startOfWeek(parseDateKey(todayKey)));
  const thisWeek = history.filter((day) => day.dateKey >= weekStart);
  const weights = bodyWeightHistory(logs, toDateKey(addDays(parseDateKey(todayKey), -90))).filter(
    (point) => point.dateKey <= todayKey,
  );
  const latestWeight = weights[weights.length - 1];

  return (
    <div className="dy dy-progress">
      <section className="dy-card dy-summary">
        <h2>This week</h2>
        <div className="dy-macros">
          <div><b>{thisWeek.length}</b><span>workouts</span></div>
          <div><b>{thisWeek.reduce((total, day) => total + day.sets, 0)}</b><span>sets</span></div>
          <div><b>{thisWeek.reduce((total, day) => total + day.volume, 0).toLocaleString()}</b><span>lb moved</span></div>
        </div>
        <div className="dy-chart" role="img" aria-label="Sets per day for the last 14 days">
          {days.map((dateKey) => {
            const sets = byDate.get(dateKey)?.sets ?? 0;
            return (
              <div key={dateKey} className={dateKey === todayKey ? 'today' : ''}>
                <span style={{ height: `${(sets / maxSets) * 100}%` }} title={`${sets} sets`} />
                <small>{parseDateKey(dateKey).toLocaleDateString('en-US', { weekday: 'narrow' })}</small>
              </div>
            );
          })}
        </div>
      </section>
      {weights.length > 0 && (
        <section className="dy-card dy-bw">
          <Scale aria-hidden="true" className="dy-bw-icon" />
          <div className="dy-bw-text">
            <span>Body weight, last 90 days</span>
            <b>{latestWeight.pounds} lb</b>
            <small>
              {weights.length > 1
                ? `${weights[0].pounds} → ${latestWeight.pounds} lb across ${weights.length} weigh-ins`
                : 'One weigh-in so far'}
            </small>
          </div>
          {weights.length > 1 && <Sparkline values={weights.map((point) => point.pounds)} />}
        </section>
      )}
    </div>
  );
}
