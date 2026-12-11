import { useEffect, useMemo, useState } from 'react';
import { BarChart3, Check, ChevronLeft, ChevronRight, Dumbbell, Minus, NotebookPen, Plus, Timer, X } from 'lucide-react';
import { addDays, parseDateKey, startOfWeek, toDateKey } from '../../dateUtils';
import { isSetFilled } from '../../insights';
import { PreviewBar } from '../shared/PreviewBar';
import { draftFor, formatClock, formatDay, formatSet, targetLabel, usePreview, useThumbs } from '../shared/usePreview';
import type { Preview, PreviewExercise } from '../shared/usePreview';
import './diary.css';

type Tab = 'diary' | 'progress';

export default function DiaryApp() {
  const preview = usePreview();
  const thumbs = useThumbs(preview.items);
  const [tab, setTab] = useState<Tab>('diary');
  const [openId, setOpenId] = useState<string | null>(null);
  const openItem = preview.items.find((item) => item.exercise.id === openId) ?? null;

  const nextUp = preview.items.find((item) => !item.skipped && item.filledCount < item.sets.length);

  return (
    <div className="v2">
      <PreviewBar current="v2" hasEdits={preview.hasPreviewEdits} onReset={preview.resetPreview} />
      {tab === 'diary' ? (
        <DiaryScreen preview={preview} thumbs={thumbs} onOpen={setOpenId} />
      ) : (
        <ProgressScreen preview={preview} />
      )}

      {preview.rest && !openItem && (
        <div className="v2-rest" role="timer">
          <Timer aria-hidden="true" />
          <span>Rest</span>
          <strong>{formatClock(preview.restRemaining)}</strong>
          <button type="button" onClick={preview.stopRest}>Done</button>
        </div>
      )}

      <nav className="v2-tabs" aria-label="Sections">
        <button type="button" className={tab === 'diary' ? 'on' : ''} onClick={() => setTab('diary')}>
          <NotebookPen aria-hidden="true" />
          <span>Diary</span>
        </button>
        <button
          type="button"
          className="v2-fab"
          aria-label={nextUp ? `Log next set: ${nextUp.exercise.name}` : 'Everything is logged'}
          disabled={!nextUp}
          onClick={() => {
            setTab('diary');
            if (nextUp) setOpenId(nextUp.exercise.id);
          }}
        >
          <Plus aria-hidden="true" />
        </button>
        <button type="button" className={tab === 'progress' ? 'on' : ''} onClick={() => setTab('progress')}>
          <BarChart3 aria-hidden="true" />
          <span>Progress</span>
        </button>
      </nav>

      {openItem && <LogSheet key={openItem.exercise.id} item={openItem} preview={preview} thumb={thumbs.get(openItem.exercise.name)} onClose={() => setOpenId(null)} />}
    </div>
  );
}

function WeekStrip({ preview }: { preview: Preview }) {
  const loggedDays = useMemo(() => new Set(preview.history.map((day) => day.dateKey)), [preview.history]);
  const start = startOfWeek(parseDateKey(preview.selectedDate));
  const days = Array.from({ length: 7 }, (_, index) => toDateKey(addDays(start, index)));
  return (
    <div className="v2-week">
      <button type="button" aria-label="Previous week" onClick={() => preview.shiftDate(-7)}>
        <ChevronLeft aria-hidden="true" />
      </button>
      <div className="v2-week-days">
        {days.map((dateKey) => {
          const date = parseDateKey(dateKey);
          return (
            <button
              type="button"
              key={dateKey}
              className={`${dateKey === preview.selectedDate ? 'on' : ''} ${dateKey === preview.todayKey ? 'today' : ''}`}
              aria-label={formatDay(dateKey, preview.todayKey)}
              aria-pressed={dateKey === preview.selectedDate}
              onClick={() => preview.setSelectedDate(dateKey)}
            >
              <small>{date.toLocaleDateString('en-US', { weekday: 'narrow' })}</small>
              <b>{date.getDate()}</b>
              <i className={loggedDays.has(dateKey) ? 'dot' : ''} aria-hidden="true" />
            </button>
          );
        })}
      </div>
      <button type="button" aria-label="Next week" onClick={() => preview.shiftDate(7)}>
        <ChevronRight aria-hidden="true" />
      </button>
    </div>
  );
}

function DiaryScreen({ preview, thumbs, onOpen }: { preview: Preview; thumbs: Map<string, string>; onOpen: (id: string) => void }) {
  const { stats, log } = preview;
  const pct = stats.planned ? Math.round((stats.done / stats.planned) * 100) : 0;
  return (
    <main className="v2-main">
      <header className="v2-head">
        <h1>Diary</h1>
        <span>{formatDay(preview.selectedDate, preview.todayKey)} · {preview.session}</span>
      </header>
      <WeekStrip preview={preview} />

      <section className="v2-summary" aria-label="Sets remaining">
        <h2>Sets remaining</h2>
        <div className="v2-equation">
          <div><b>{stats.planned}</b><span>Planned</span></div>
          <i>−</i>
          <div><b>{stats.done}</b><span>Logged</span></div>
          <i>=</i>
          <div className="left"><b>{stats.left}</b><span>Left</span></div>
        </div>
        <div className="v2-bar" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="Sets logged">
          <span style={{ width: `${pct}%` }} />
        </div>
        <div className="v2-macros">
          <div><b>{stats.volume.toLocaleString()}</b><span>lb lifted</span></div>
          <div><b>{stats.exercisesDone}/{stats.exercises}</b><span>exercises</span></div>
          <div><b>{log.startedAt && !log.finishedAt ? formatClock(preview.elapsedSeconds) : '—'}</b><span>time</span></div>
        </div>
      </section>

      {preview.sections.map((section) => {
        const done = section.items.reduce((total, item) => total + item.filledCount, 0);
        const planned = section.items.reduce((total, item) => total + (item.skipped ? 0 : item.sets.length), 0);
        const next = section.items.find((item) => !item.skipped && item.filledCount < item.sets.length);
        return (
          <section key={section.key} className="v2-meal">
            <header>
              <h2>{section.label}</h2>
              <span>{done}/{planned}</span>
            </header>
            <ul>
              {section.items.map((item) => (
                <DiaryRow key={item.exercise.id} item={item} thumb={thumbs.get(item.exercise.name)} onOpen={() => onOpen(item.exercise.id)} />
              ))}
            </ul>
            <footer>
              <button type="button" disabled={!next} onClick={() => next && onOpen(next.exercise.id)}>
                {next ? `Log ${next.exercise.name}` : 'All logged'}
              </button>
            </footer>
          </section>
        );
      })}

      {log.finishedAt ? (
        <section className="v2-complete">
          <Check aria-hidden="true" />
          <div>
            <strong>Diary complete</strong>
            <span>You logged {stats.done} sets and moved {stats.volume.toLocaleString()} lb.</span>
          </div>
        </section>
      ) : (
        <button type="button" className="v2-complete-button" disabled={stats.done === 0} onClick={preview.finish}>
          Complete this entry
        </button>
      )}
    </main>
  );
}

function DiaryRow({ item, thumb, onOpen }: { item: PreviewExercise; thumb?: string; onOpen: () => void }) {
  const complete = item.filledCount >= item.sets.length;
  const lastTime = item.previous.length > 0 ? `Last: ${formatSet(item.previous[0], item.isStretch)}` : 'New';
  return (
    <li>
      <button type="button" className={`v2-row ${item.skipped ? 'skipped' : ''}`} onClick={onOpen}>
        {thumb ? <img src={thumb} alt="" loading="lazy" /> : <span className="v2-thumb"><Dumbbell aria-hidden="true" /></span>}
        <span className="v2-row-text">
          <b>{item.exercise.name}</b>
          <small>{targetLabel(item.exercise, item.isStretch)} · {lastTime}</small>
        </span>
        <span className={`v2-count ${complete ? 'done' : item.filledCount ? 'part' : ''}`}>
          {complete ? <Check aria-hidden="true" /> : item.skipped ? 'Skip' : `${item.filledCount}/${item.sets.length}`}
        </span>
      </button>
    </li>
  );
}

function Stepper({ label, value, step, onChange, placeholder }: { label: string; value: string; step: number; onChange: (value: string) => void; placeholder: string }) {
  const bump = (direction: number) => {
    const current = Number(value || placeholder || 0);
    const next = Math.max(0, Math.round((current + direction * step) * 10) / 10);
    onChange(next === 0 && label === 'Weight' ? '' : String(next));
  };
  return (
    <div className="v2-stepper">
      <span>{label}</span>
      <div>
        <button type="button" aria-label={`Less ${label.toLowerCase()}`} onClick={() => bump(-1)}><Minus aria-hidden="true" /></button>
        <input
          inputMode="decimal"
          type="number"
          aria-label={label}
          placeholder={placeholder}
          value={value}
          onChange={(event) => onChange(event.target.value)}
        />
        <button type="button" aria-label={`More ${label.toLowerCase()}`} onClick={() => bump(1)}><Plus aria-hidden="true" /></button>
      </div>
    </div>
  );
}

function LogSheet({ item, preview, thumb, onClose }: { item: PreviewExercise; preview: Preview; thumb?: string; onClose: () => void }) {
  const initial = draftFor(item);
  const [pounds, setPounds] = useState(initial.pounds);
  const [reps, setReps] = useState(initial.reps);
  const id = item.exercise.id;
  const filled = item.sets.filter(isSetFilled);
  const nextNumber = Math.min(item.sets.findIndex((set) => !isSetFilled(set)), item.sets.length) + 1 || item.sets.length + 1;

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => event.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    document.body.classList.add('v2-locked');
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.classList.remove('v2-locked');
    };
  }, [onClose]);

  const canLog = item.isStretch ? Boolean(reps.trim()) : Boolean(reps.trim() || pounds.trim());

  return (
    <div className="v2-sheet-backdrop" onClick={onClose}>
      <section className="v2-sheet" role="dialog" aria-modal="true" aria-label={`Log ${item.exercise.name}`} onClick={(event) => event.stopPropagation()}>
        <div className="v2-grabber" aria-hidden="true" />
        <header className="v2-sheet-head">
          {thumb ? <img src={thumb} alt="" /> : <span className="v2-thumb big"><Dumbbell aria-hidden="true" /></span>}
          <div>
            <h2>{item.exercise.name}</h2>
            <p>{targetLabel(item.exercise, item.isStretch)}{item.restSeconds > 0 ? ` · ${item.restSeconds}s rest` : ''}</p>
          </div>
          <button type="button" className="v2-close" aria-label="Close" onClick={onClose}><X aria-hidden="true" /></button>
        </header>

        {item.previous.length > 0 && (
          <div className="v2-last">
            <span>Last time{item.previousDate ? `, ${formatDay(item.previousDate, preview.todayKey)}` : ''}</span>
            <div>
              {item.previous.slice(0, 6).map((set, index) => (
                <button
                  type="button"
                  key={set.id + index}
                  onClick={() => {
                    if (item.isStretch) setReps(set.holdSeconds || set.reps);
                    else {
                      setPounds(set.weightMode === 'pounds' ? set.pounds : '');
                      setReps(set.reps);
                    }
                  }}
                >
                  {formatSet(set, item.isStretch)}
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="v2-steppers">
          {!item.isStretch && <Stepper label="Weight" value={pounds} step={5} placeholder="BW" onChange={setPounds} />}
          <Stepper label={item.isStretch ? 'Seconds' : 'Reps'} value={reps} step={item.isStretch ? 5 : 1} placeholder="0" onChange={setReps} />
        </div>

        <button
          type="button"
          className="v2-log"
          disabled={!canLog}
          onClick={() => preview.logValues(id, item.isStretch ? { holdSeconds: reps, reps: '' } : { pounds, reps })}
        >
          Log set {nextNumber}
        </button>

        {preview.rest && (
          <div className="v2-sheet-rest" role="timer">
            <Timer aria-hidden="true" /> Rest {formatClock(preview.restRemaining)}
            <button type="button" onClick={preview.stopRest}>Skip</button>
          </div>
        )}

        {filled.length > 0 && (
          <ol className="v2-logged">
            {item.sets.map((set, index) =>
              isSetFilled(set) ? (
                <li key={set.id}>
                  <span>Set {index + 1}</span>
                  <b>{formatSet(set, item.isStretch)}</b>
                  <button type="button" aria-label={`Remove set ${index + 1}`} onClick={() => preview.clearSet(id, index)}>
                    <X aria-hidden="true" />
                  </button>
                </li>
              ) : null,
            )}
          </ol>
        )}

        <div className="v2-sheet-actions">
          <button type="button" onClick={() => preview.setSkipped(id, !item.skipped)}>{item.skipped ? 'Unskip' : 'Skip today'}</button>
          <button type="button" onClick={onClose}>Done</button>
        </div>
      </section>
    </div>
  );
}

function ProgressScreen({ preview }: { preview: Preview }) {
  const days = Array.from({ length: 14 }, (_, index) => toDateKey(addDays(parseDateKey(preview.todayKey), index - 13)));
  const byDate = new Map(preview.history.map((day) => [day.dateKey, day]));
  const maxSets = Math.max(1, ...days.map((dateKey) => byDate.get(dateKey)?.sets ?? 0));
  const weekStart = toDateKey(startOfWeek(parseDateKey(preview.todayKey)));
  const thisWeek = preview.history.filter((day) => day.dateKey >= weekStart);
  const best = new Map<string, string>();
  for (const day of [...preview.history].reverse()) {
    for (const row of day.exercises) if (row.best) best.set(row.name, row.best);
  }

  return (
    <main className="v2-main">
      <header className="v2-head">
        <h1>Progress</h1>
        <span>Last 14 days</span>
      </header>
      <section className="v2-summary">
        <div className="v2-macros">
          <div><b>{thisWeek.length}</b><span>workouts this week</span></div>
          <div><b>{thisWeek.reduce((total, day) => total + day.sets, 0)}</b><span>sets this week</span></div>
          <div><b>{thisWeek.reduce((total, day) => total + day.volume, 0).toLocaleString()}</b><span>lb this week</span></div>
        </div>
        <div className="v2-chart" role="img" aria-label="Sets per day for the last 14 days">
          {days.map((dateKey) => {
            const sets = byDate.get(dateKey)?.sets ?? 0;
            return (
              <div key={dateKey} className={dateKey === preview.todayKey ? 'today' : ''}>
                <span style={{ height: `${(sets / maxSets) * 100}%` }} title={`${sets} sets`} />
                <small>{parseDateKey(dateKey).toLocaleDateString('en-US', { weekday: 'narrow' })}</small>
              </div>
            );
          })}
        </div>
      </section>
      <section className="v2-meal">
        <header><h2>Latest numbers</h2><span>{best.size}</span></header>
        <ul>
          {[...best.entries()].slice(0, 30).map(([name, value]) => (
            <li key={name} className="v2-stat-row">
              <span>{name}</span>
              <b>{value}</b>
            </li>
          ))}
          {best.size === 0 && <li className="v2-stat-row"><span>Log a workout to see your numbers.</span></li>}
        </ul>
      </section>
    </main>
  );
}
