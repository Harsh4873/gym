import { ArrowDown, ArrowUp, Ban, Check, Eye, EyeOff, GripVertical, History, Pencil, RotateCcw, Trophy, X } from 'lucide-react';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { formatShortDate } from './dateUtils';
import { collectExerciseSessions, sparklinePoints } from './insights';
import { LOGBOOK_BLOCKS, moveBlock, toggleBlockHidden, type BlockId, type BoardLayout } from './layout';
import type { Exercise, ExerciseSet, LogsByDate } from './types';
import { useSortable } from './useSortable';

const BLOCK_LABELS = new Map(LOGBOOK_BLOCKS.map((block) => [block.id, block]));

/** A ring that fills as the day's exercises get done. */
export function ProgressRing({
  percent,
  size = 88,
  stroke = 9,
  tone = 'progress',
  label,
  children,
}: {
  percent: number;
  size?: number;
  stroke?: number;
  tone?: 'progress' | 'rest';
  label: string;
  children?: ReactNode;
}) {
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.max(0, Math.min(100, percent));
  return (
    <div className={`progress-ring ${tone}`} style={{ width: size, height: size }} role="img" aria-label={label}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
        <circle className="ring-track" cx={size / 2} cy={size / 2} r={radius} strokeWidth={stroke} fill="none" />
        <circle
          className="ring-fill"
          cx={size / 2}
          cy={size / 2}
          r={radius}
          strokeWidth={stroke}
          fill="none"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={circumference * (1 - clamped / 100)}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </svg>
      <div className="progress-ring-center">{children}</div>
    </div>
  );
}

export function MiniRing({ percent }: { percent: number }) {
  const size = 26;
  const stroke = 4;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.max(0, Math.min(100, percent));
  return (
    <svg className={`mini-ring ${clamped >= 100 ? 'full' : ''}`} width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
      <circle className="ring-track" cx={size / 2} cy={size / 2} r={radius} strokeWidth={stroke} fill="none" />
      {clamped > 0 && (
        <circle
          className="ring-fill"
          cx={size / 2}
          cy={size / 2}
          r={radius}
          strokeWidth={stroke}
          fill="none"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={circumference * (1 - clamped / 100)}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      )}
    </svg>
  );
}

export function Sparkline({ values, label }: { values: number[]; label: string }) {
  if (values.length < 2) {
    return null;
  }
  const width = 160;
  const height = 40;
  const points = sparklinePoints(values).map((value, index, all) => {
    const x = (index / (all.length - 1)) * (width - 6) + 3;
    const y = height - 4 - value * (height - 8);
    return [x, y] as const;
  });
  const path = points.map(([x, y], index) => `${index === 0 ? 'M' : 'L'}${x.toFixed(1)} ${y.toFixed(1)}`).join(' ');
  const last = points[points.length - 1];
  return (
    <svg className="sparkline" viewBox={`0 0 ${width} ${height}`} role="img" aria-label={label}>
      <path d={`${path} L${last[0].toFixed(1)} ${height} L3 ${height} Z`} className="sparkline-area" />
      <path d={path} className="sparkline-line" fill="none" />
      <circle cx={last[0]} cy={last[1]} r={3.5} className="sparkline-dot" />
    </svg>
  );
}

/**
 * Lets the phone's back button close a sheet instead of leaving the page.
 * Opening pushes one history entry; closing pops it.
 */
export function useSheetHistory(open: boolean, onClose: () => void) {
  const pushed = useRef(false);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    if (!open || typeof window === 'undefined') {
      return undefined;
    }
    window.history.pushState({ ...(window.history.state ?? {}), gymSheet: true }, '');
    pushed.current = true;
    const onPop = () => {
      pushed.current = false;
      closeRef.current();
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, [open]);

  const close = useCallback(() => {
    if (pushed.current) {
      pushed.current = false;
      window.history.back();
      return;
    }
    closeRef.current();
  }, []);

  return { close };
}

/** Bottom sheet of actions. Tapping outside, Escape or the back button closes it. */
export function ActionSheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const sheet = useSheetHistory(true, onClose);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const dialog = ref.current;
    dialog?.querySelector<HTMLButtonElement>('button:not([disabled])')?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        sheet.close();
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
    return () => {
      window.removeEventListener('keydown', onKey);
      previousFocus?.focus();
    };
  }, []);

  return (
    <div
      className="action-sheet-backdrop"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) {
          sheet.close();
        }
      }}
    >
      <div
        ref={ref}
        className="action-sheet"
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClick={(event) => {
          // An item was chosen: drop the history entry the sheet pushed.
          if ((event.target as HTMLElement).closest('.action-sheet-item')) {
            sheet.close();
          }
        }}
      >
        <div className="action-sheet-grabber" aria-hidden="true" />
        <p className="action-sheet-title">{title}</p>
        <div className="action-sheet-list">{children}</div>
      </div>
    </div>
  );
}

/** The logbook as a stack of blocks. In edit mode each block gets a grip, arrows and a hide toggle. */
export function BlockBoard({
  layout,
  editing,
  onChange,
  blocks,
}: {
  layout: BoardLayout;
  editing: boolean;
  onChange?: (layout: BoardLayout) => void;
  blocks: Partial<Record<BlockId, ReactNode>>;
}) {
  const ids = layout.order.filter((id) => blocks[id] !== undefined && (editing || !layout.hidden.includes(id)));
  const sortable = useSortable(ids, (id, toIndex) => {
    if (!onChange) return;
    const target = ids[toIndex];
    onChange(moveBlock(layout, id, layout.order.indexOf(target)));
  });

  const nudge = (id: BlockId, direction: -1 | 1) => {
    const index = ids.indexOf(id);
    const target = ids[index + direction];
    if (!target || !onChange) return;
    onChange(moveBlock(layout, id, layout.order.indexOf(target)));
  };

  return (
    <div className={`block-board ${editing ? 'editing' : ''}`}>
      {ids.map((id, index) => {
        const definition = BLOCK_LABELS.get(id);
        const hidden = layout.hidden.includes(id);
        return (
          <section
            key={id}
            ref={sortable.register(id)}
            style={sortable.itemStyle(id)}
            className={`board-block block-${id} ${hidden ? 'is-hidden' : ''} ${sortable.draggingId === id ? 'dragging' : ''}`}
            aria-label={definition?.label}
          >
            {editing && (
              <div className="board-block-bar">
                <button
                  type="button"
                  className="board-grip"
                  aria-label={`Drag ${definition?.label ?? id} block`}
                  {...sortable.handleProps(id)}
                >
                  <GripVertical aria-hidden="true" />
                </button>
                <strong>{definition?.label}</strong>
                <div className="board-block-tools">
                  <button type="button" aria-label={`Move ${definition?.label} up`} onClick={() => nudge(id, -1)} disabled={index === 0}>
                    <ArrowUp aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    aria-label={`Move ${definition?.label} down`}
                    onClick={() => nudge(id, 1)}
                    disabled={index === ids.length - 1}
                  >
                    <ArrowDown aria-hidden="true" />
                  </button>
                  {!definition?.required && (
                    <button
                      type="button"
                      aria-label={`${hidden ? 'Show' : 'Hide'} ${definition?.label}`}
                      onClick={() => onChange?.(toggleBlockHidden(layout, id))}
                    >
                      {hidden ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
                    </button>
                  )}
                </div>
              </div>
            )}
            <div className="board-block-body" aria-hidden={editing ? true : undefined}>
              {blocks[id]}
            </div>
          </section>
        );
      })}
    </div>
  );
}

function describeSet(set: ExerciseSet): string {
  if (set.holdSeconds && !set.reps) {
    return `${set.holdSeconds}s`;
  }
  const weight = set.weightMode === 'pounds' && set.pounds ? `${set.pounds}` : 'BW';
  return `${weight}×${set.reps || '–'}`;
}

/** Top of the exercise sheet: quick actions, rename, and this exercise's own history. */
export function ExerciseSheetLead({
  exercise,
  dateKey,
  logs,
  getExercises,
  completed,
  skipped,
  canRenameTemplate,
  onToggleComplete,
  onToggleSkip,
  onRename,
  onSelectDate,
}: {
  exercise: Exercise;
  dateKey: string;
  logs: LogsByDate;
  getExercises: (dateKey: string) => Exercise[];
  completed: boolean;
  skipped: boolean;
  canRenameTemplate: boolean;
  onToggleComplete: () => void;
  onToggleSkip: () => void;
  onRename: (name: string, scope: 'date' | 'template') => void;
  onSelectDate?: (dateKey: string) => void;
}) {
  const [renaming, setRenaming] = useState(false);
  const [draft, setDraft] = useState(exercise.name);
  const sessions = collectExerciseSessions(exercise.name, logs, getExercises);
  const best = sessions.reduce<(typeof sessions)[number]['topSet']>(
    (current, session) => (session.topSet && (!current || session.topSet.volume > current.volume) ? session.topSet : current),
    null,
  );
  const heaviest = Math.max(0, ...sessions.map((session) => session.heaviest));
  const trend = sessions.slice(0, 12).reverse().map((session) => session.volume || session.reps);

  const save = (scope: 'date' | 'template') => {
    const name = draft.trim();
    if (!name) return;
    onRename(name, scope);
    setRenaming(false);
  };

  return (
    <div className="exercise-sheet-lead">
      <div className="sheet-actions">
        <button type="button" className={`sheet-action ${completed ? 'on' : ''}`} onClick={onToggleComplete} aria-pressed={completed}>
          <Check aria-hidden="true" />
          <span>{completed ? 'Done' : 'Mark done'}</span>
        </button>
        <button type="button" className={`sheet-action ${skipped ? 'on' : ''}`} onClick={onToggleSkip} aria-pressed={skipped}>
          {skipped ? <RotateCcw aria-hidden="true" /> : <Ban aria-hidden="true" />}
          <span>{skipped ? 'Unskip' : 'Skip'}</span>
        </button>
        <button type="button" className={`sheet-action ${renaming ? 'on' : ''}`} onClick={() => setRenaming((value) => !value)}>
          <Pencil aria-hidden="true" />
          <span>Rename</span>
        </button>
      </div>

      {renaming && (
        <form
          className="sheet-rename"
          onSubmit={(event) => {
            event.preventDefault();
            save('date');
          }}
        >
          <input
            value={draft}
            aria-label={`New name for ${exercise.name}`}
            onChange={(event) => setDraft(event.target.value)}
            autoFocus
          />
          <div>
            <button type="submit" className="icon-text-button compact primary" disabled={!draft.trim()}>
              <span>This day</span>
            </button>
            {canRenameTemplate && (
              <button type="button" className="icon-text-button compact" onClick={() => save('template')} disabled={!draft.trim()}>
                <span>Every week</span>
              </button>
            )}
            <button type="button" className="icon-only-button small" aria-label="Cancel rename" onClick={() => setRenaming(false)}>
              <X aria-hidden="true" />
            </button>
          </div>
        </form>
      )}

      <section className="sheet-history" aria-label="Your history">
        <h3>
          <History aria-hidden="true" /> Your history
        </h3>
        {sessions.length === 0 ? (
          <p className="empty-note">Log it once and your trend shows up here.</p>
        ) : (
          <>
            <div className="sheet-stats">
              <span>
                <b>{sessions.length}</b> {sessions.length === 1 ? 'day' : 'days'}
              </span>
              {best && (
                <span>
                  <Trophy aria-hidden="true" /> <b>{best.pounds}×{best.reps}</b> best
                </span>
              )}
              {heaviest > 0 && (
                <span>
                  <b>{heaviest}</b> lb top
                </span>
              )}
            </div>
            <Sparkline values={trend} label={`Trend over your last ${trend.length} sessions`} />
            <ul className="sheet-session-list">
              {sessions.slice(0, 6).map((session) => (
                <li key={session.dateKey}>
                  <button
                    type="button"
                    disabled={!onSelectDate || session.dateKey === dateKey}
                    onClick={() => onSelectDate?.(session.dateKey)}
                  >
                    <strong>{formatShortDate(session.dateKey)}</strong>
                    <span>{session.sets.map(describeSet).join(', ')}</span>
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}
      </section>
    </div>
  );
}
