import { useState } from 'react';
import { Check, ChevronLeft, ChevronRight, Clock3, Dumbbell, History, MoreHorizontal, Plus, Timer } from 'lucide-react';
import { isSetFilled } from '../../insights';
import { PreviewBar } from '../shared/PreviewBar';
import { formatClock, formatDay, formatSet, targetLabel, usePreview, useThumbs } from '../shared/usePreview';
import type { Preview, PreviewExercise } from '../shared/usePreview';
import './sets.css';

type Tab = 'workout' | 'history';

export default function SetsApp() {
  const preview = usePreview();
  const [tab, setTab] = useState<Tab>('workout');
  return (
    <div className="v1">
      <PreviewBar current="v1" hasEdits={preview.hasPreviewEdits} onReset={preview.resetPreview} />
      {tab === 'workout' ? <WorkoutScreen preview={preview} /> : <HistoryScreen preview={preview} onOpen={() => setTab('workout')} />}
      <RestBar preview={preview} />
      <nav className="v1-tabs" aria-label="Sections">
        <button type="button" className={tab === 'workout' ? 'on' : ''} onClick={() => setTab('workout')}>
          <Dumbbell aria-hidden="true" />
          <span>Workout</span>
        </button>
        <button type="button" className={tab === 'history' ? 'on' : ''} onClick={() => setTab('history')}>
          <History aria-hidden="true" />
          <span>History</span>
        </button>
      </nav>
    </div>
  );
}

function WorkoutScreen({ preview }: { preview: Preview }) {
  const thumbs = useThumbs(preview.items);
  const { log, stats } = preview;
  const finished = Boolean(log.finishedAt);
  return (
    <main className="v1-main">
      <header className="v1-head">
        <div className="v1-date">
          <button type="button" aria-label="Previous day" onClick={() => preview.shiftDate(-1)}>
            <ChevronLeft aria-hidden="true" />
          </button>
          <span>{formatDay(preview.selectedDate, preview.todayKey)}</span>
          <button type="button" aria-label="Next day" onClick={() => preview.shiftDate(1)}>
            <ChevronRight aria-hidden="true" />
          </button>
        </div>
        <div className="v1-title-row">
          <h1>{preview.session}</h1>
          {log.startedAt && !finished ? (
            <button type="button" className="v1-finish" onClick={preview.finish}>
              Finish
            </button>
          ) : null}
        </div>
        <div className="v1-meta">
          {log.startedAt && !finished && (
            <span className="v1-chip live">
              <Clock3 aria-hidden="true" /> {formatClock(preview.elapsedSeconds)}
            </span>
          )}
          <span className="v1-chip">{stats.done}/{stats.planned} sets</span>
          <span className="v1-chip">{stats.volume.toLocaleString()} lb</span>
        </div>
      </header>

      {finished && (
        <section className="v1-done-card" aria-label="Workout summary">
          <strong>Workout complete</strong>
          <div>
            <span><b>{stats.done}</b> sets</span>
            <span><b>{stats.volume.toLocaleString()}</b> lb</span>
            <span><b>{stats.exercisesDone}</b> exercises</span>
          </div>
        </section>
      )}

      {preview.sections.map((section) => (
        <section key={section.key} className="v1-section">
          <h2>{section.label}</h2>
          {section.items.map((item) => (
            <ExerciseCard key={item.exercise.id} item={item} preview={preview} thumb={thumbs.get(item.exercise.name)} />
          ))}
        </section>
      ))}

      {!log.startedAt && preview.items.length > 0 && (
        <p className="v1-hint">Tick a set to start. It fills in last time's numbers if you haven't typed any.</p>
      )}
    </main>
  );
}

function ExerciseCard({ item, preview, thumb }: { item: PreviewExercise; preview: Preview; thumb?: string }) {
  const [menu, setMenu] = useState(false);
  const id = item.exercise.id;
  const allFilled = item.filledCount >= item.sets.length;
  return (
    <article className={`v1-card ${item.skipped ? 'skipped' : ''} ${allFilled ? 'complete' : ''}`}>
      <div className="v1-card-head">
        {thumb ? <img src={thumb} alt="" loading="lazy" /> : <span className="v1-thumb-blank"><Dumbbell aria-hidden="true" /></span>}
        <div>
          <h3>{item.exercise.name}</h3>
          <p>{targetLabel(item.exercise, item.isStretch)}{item.restSeconds > 0 ? ` · ${item.restSeconds}s rest` : ''}</p>
        </div>
        <button type="button" className="v1-icon" aria-label={`More for ${item.exercise.name}`} onClick={() => setMenu((value) => !value)}>
          <MoreHorizontal aria-hidden="true" />
        </button>
      </div>
      {menu && (
        <div className="v1-menu">
          <button type="button" onClick={() => { preview.setSkipped(id, !item.skipped); setMenu(false); }}>
            {item.skipped ? 'Unskip' : 'Skip today'}
          </button>
          <button type="button" disabled={item.sets.length < 2} onClick={() => { preview.removeSet(id, item.sets.length - 1); setMenu(false); }}>
            Remove last set
          </button>
          {item.restSeconds > 0 && (
            <button type="button" onClick={() => { preview.startRest(item.restSeconds); setMenu(false); }}>
              Start {item.restSeconds}s rest
            </button>
          )}
        </div>
      )}
      {!item.skipped && (
        <>
          <div className={`v1-table ${item.isStretch ? 'stretch' : ''}`} role="table" aria-label={`${item.exercise.name} sets`}>
            <div className="v1-row v1-row-head" role="row">
              <span role="columnheader">Set</span>
              <span role="columnheader">Previous</span>
              {!item.isStretch && <span role="columnheader">lb</span>}
              <span role="columnheader">{item.isStretch ? 'Sec' : 'Reps'}</span>
              <span role="columnheader" aria-label="Done"><Check aria-hidden="true" /></span>
            </div>
            {item.sets.map((set, index) => {
              const filled = isSetFilled(set);
              const previous = item.previous[index];
              const previousText = previous ? formatSet(previous, item.isStretch) : '';
              return (
                <div key={set.id} className={`v1-row ${filled ? 'filled' : ''}`} role="row">
                  <span className="v1-set-no" role="cell">{index + 1}</span>
                  <button
                    type="button"
                    role="cell"
                    className="v1-prev"
                    disabled={!previous}
                    aria-label={previous ? `Copy last time, ${previousText}` : 'No previous set'}
                    onClick={() => previous && preview.updateSet(id, index, item.isStretch
                      ? { holdSeconds: previous.holdSeconds || previous.reps, reps: '' }
                      : { pounds: previous.weightMode === 'pounds' ? previous.pounds : '', reps: previous.reps })}
                  >
                    {previousText || '—'}
                  </button>
                  {!item.isStretch && (
                    <input
                      role="cell"
                      inputMode="decimal"
                      type="number"
                      placeholder={previous?.weightMode === 'pounds' ? previous.pounds : 'BW'}
                      aria-label={`Set ${index + 1} pounds`}
                      value={set.weightMode === 'pounds' ? set.pounds : ''}
                      onChange={(event) => preview.updateSet(id, index, { pounds: event.target.value })}
                    />
                  )}
                  <input
                    role="cell"
                    inputMode="numeric"
                    type="number"
                    placeholder={item.isStretch ? (previous?.holdSeconds || '30') : (previous?.reps || String(item.exercise.target.repMax ?? ''))}
                    aria-label={`Set ${index + 1} ${item.isStretch ? 'seconds' : 'reps'}`}
                    value={item.isStretch ? (set.holdSeconds ?? set.reps) : set.reps}
                    onChange={(event) => preview.updateSet(id, index, item.isStretch ? { holdSeconds: event.target.value, reps: '' } : { reps: event.target.value })}
                  />
                  <button
                    type="button"
                    role="cell"
                    className="v1-tick"
                    aria-pressed={filled}
                    aria-label={filled ? `Undo set ${index + 1}` : `Log set ${index + 1}`}
                    onClick={() => (filled ? preview.clearSet(id, index) : preview.logSet(id, index))}
                  >
                    <Check aria-hidden="true" />
                  </button>
                </div>
              );
            })}
          </div>
          <button type="button" className="v1-add" onClick={() => preview.addSet(id)}>
            <Plus aria-hidden="true" /> Add set
          </button>
        </>
      )}
    </article>
  );
}

function RestBar({ preview }: { preview: Preview }) {
  if (!preview.rest) return null;
  const progress = preview.rest.total > 0 ? preview.restRemaining / preview.rest.total : 0;
  return (
    <div className="v1-rest" role="timer" aria-live="off">
      <div className="v1-rest-fill" style={{ transform: `scaleX(${progress})` }} />
      <Timer aria-hidden="true" />
      <strong>{formatClock(preview.restRemaining)}</strong>
      <button type="button" onClick={() => preview.addRest(-15)}>−15</button>
      <button type="button" onClick={() => preview.addRest(15)}>+15</button>
      <button type="button" className="skip" onClick={preview.stopRest}>Skip</button>
    </div>
  );
}

function HistoryScreen({ preview, onOpen }: { preview: Preview; onOpen: () => void }) {
  return (
    <main className="v1-main">
      <header className="v1-head">
        <h1>History</h1>
        <div className="v1-meta">
          <span className="v1-chip">{preview.history.length} workouts</span>
        </div>
      </header>
      {preview.history.length === 0 && <p className="v1-hint">Finished workouts show up here.</p>}
      {preview.history.slice(0, 40).map((day) => (
        <button
          type="button"
          key={day.dateKey}
          className="v1-card v1-history"
          onClick={() => {
            preview.setSelectedDate(day.dateKey);
            onOpen();
            window.scrollTo({ top: 0 });
          }}
        >
          <div className="v1-history-head">
            <h3>{day.session}</h3>
            <span>{formatDay(day.dateKey, preview.todayKey)}</span>
          </div>
          <div className="v1-meta">
            {day.durationMinutes ? <span className="v1-chip"><Clock3 aria-hidden="true" /> {day.durationMinutes}m</span> : null}
            <span className="v1-chip">{day.volume.toLocaleString()} lb</span>
            <span className="v1-chip">{day.sets} sets</span>
          </div>
          <ul>
            {day.exercises.slice(0, 6).map((row) => (
              <li key={row.name}>
                <span>{row.sets} × {row.name}</span>
                <b>{row.best}</b>
              </li>
            ))}
          </ul>
        </button>
      ))}
    </main>
  );
}
