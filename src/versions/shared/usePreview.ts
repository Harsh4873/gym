import { useCallback, useEffect, useMemo, useState } from 'react';
import { addDays, getTodayDateKey, parseDateKey, toDateKey } from '../../dateUtils';
import { loadFreeExerciseLibrary, resolvePersonalExerciseGuide } from '../../exerciseLibrary';
import { collectExerciseSessions, getSetReps, getSetVolume, isSetFilled, quickSetValues } from '../../insights';
import { getSessionForDate, getWorkoutSectionKey, moveStretchToMorning } from '../../program';
import { loadLogs, loadPreferences, loadProgram, normalizeLog } from '../../storage';
import type { Exercise, ExerciseSet, LogsByDate, SessionId, WorkoutLog } from '../../types';

/**
 * The design previews read the real log book but never write to it. Anything
 * logged in a preview lives under its own key, layered over the real logs.
 */
export const PREVIEW_LOGS_KEY = 'harsh-gym-preview-logs-v1';
export const PREVIEW_REST_KEY = 'harsh-gym-preview-rest-v1';

export interface RestState {
  endsAt: number;
  total: number;
}

export interface PreviewExercise {
  exercise: Exercise;
  sets: ExerciseSet[];
  done: boolean;
  skipped: boolean;
  isStretch: boolean;
  previous: ExerciseSet[];
  previousDate?: string;
  sectionKey: string;
  sectionLabel: string;
  restSeconds: number;
  filledCount: number;
}

export interface PreviewSection {
  key: string;
  label: string;
  items: PreviewExercise[];
}

export interface DaySummary {
  dateKey: string;
  session: string;
  sets: number;
  volume: number;
  reps: number;
  exercises: Array<{ name: string; sets: number; best: string }>;
  durationMinutes?: number;
}

function newSetId(): string {
  return `set-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export function formatSet(set: ExerciseSet, isStretch = false): string {
  if (isStretch || (set.holdSeconds ?? '').trim()) {
    const hold = (set.holdSeconds ?? '').trim() || set.reps.trim();
    return hold ? `${hold}s` : '';
  }
  const reps = set.reps.trim();
  if (set.weightMode === 'pounds' && set.pounds.trim()) {
    return reps ? `${set.pounds} × ${reps}` : `${set.pounds} lb`;
  }
  return reps ? `BW × ${reps}` : '';
}

export function targetLabel(exercise: Exercise, isStretch: boolean): string {
  const { sets, repMin, repMax } = exercise.target;
  if (isStretch) return sets && sets > 1 ? `${sets} rounds` : '1 round';
  const reps = repMin && repMax && repMin !== repMax ? `${repMin}–${repMax}` : String(repMax ?? repMin ?? '');
  return [sets ? `${sets} sets` : '', reps ? `${reps} reps` : ''].filter(Boolean).join(' · ');
}

function sectionLabelFor(exercise: Exercise, session: string): string {
  const label = exercise.workoutLabel ?? '';
  if (/stretch/i.test(label)) return 'Warm-up stretch';
  if (!label || label === session) return session;
  return label;
}

export function usePreview() {
  const todayKey = getTodayDateKey();
  const [program] = useState(loadProgram);
  const [preferences] = useState(loadPreferences);
  const [realLogs] = useState<LogsByDate>(loadLogs);
  const [previewLogs, setPreviewLogs] = useState<LogsByDate>(() => readJson(PREVIEW_LOGS_KEY, {}));
  const [selectedDate, setSelectedDate] = useState(todayKey);
  const [rest, setRest] = useState<RestState | null>(() => {
    const stored = readJson<RestState | null>(PREVIEW_REST_KEY, null);
    return stored && stored.endsAt > Date.now() ? stored : null;
  });
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    window.localStorage.setItem(PREVIEW_LOGS_KEY, JSON.stringify(previewLogs));
  }, [previewLogs]);

  useEffect(() => {
    if (rest) window.localStorage.setItem(PREVIEW_REST_KEY, JSON.stringify(rest));
    else window.localStorage.removeItem(PREVIEW_REST_KEY);
  }, [rest]);

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    if (rest && rest.endsAt <= now) {
      setRest(null);
      navigator.vibrate?.([80, 60, 80]);
    }
  }, [now, rest]);

  const logs = useMemo<LogsByDate>(() => ({ ...realLogs, ...previewLogs }), [realLogs, previewLogs]);

  const getExercises = useCallback(
    (dateKey: string): Exercise[] => {
      const snapshot = logs[dateKey]?.exerciseSnapshot;
      const exercises = snapshot ?? program[getSessionForDate(dateKey)] ?? [];
      return dateKey >= todayKey ? moveStretchToMorning(exercises) : exercises;
    },
    [logs, program, todayKey],
  );

  const session: SessionId = getSessionForDate(selectedDate);
  const log: WorkoutLog = useMemo(() => normalizeLog(selectedDate, logs[selectedDate]), [logs, selectedDate]);
  const exercises = useMemo(() => getExercises(selectedDate), [getExercises, selectedDate]);

  const earlierLogs = useMemo(() => {
    const result: LogsByDate = {};
    for (const [dateKey, value] of Object.entries(logs)) {
      if (dateKey < selectedDate) result[dateKey] = value;
    }
    return result;
  }, [logs, selectedDate]);

  const items: PreviewExercise[] = useMemo(() => {
    return exercises.map((exercise) => {
      const isStretch = exercise.kind === 'stretch';
      const stored = log.details[exercise.id]?.sets ?? [];
      const targetSets = Math.max(1, exercise.target.sets ?? 1);
      const sets = [...stored];
      while (sets.length < targetSets) {
        sets.push({ id: `pad-${exercise.id}-${sets.length}`, weightMode: 'bodyweight', pounds: '', reps: '' });
      }
      const last = collectExerciseSessions(exercise.name, earlierLogs, getExercises)[0];
      return {
        exercise,
        sets,
        done: log.completed.includes(exercise.id),
        skipped: log.skipped.includes(exercise.id),
        isStretch,
        previous: last?.sets ?? [],
        previousDate: last?.dateKey,
        sectionKey: getWorkoutSectionKey(exercise),
        sectionLabel: sectionLabelFor(exercise, session),
        restSeconds: exercise.target.restSeconds ?? preferences.defaultRestSeconds,
        filledCount: sets.filter(isSetFilled).length,
      };
    });
  }, [exercises, log, earlierLogs, getExercises, session, preferences.defaultRestSeconds]);

  const sections: PreviewSection[] = useMemo(() => {
    const result: PreviewSection[] = [];
    for (const item of items) {
      const current = result[result.length - 1];
      if (current && current.key === item.sectionKey) current.items.push(item);
      else result.push({ key: item.sectionKey, label: item.sectionLabel, items: [item] });
    }
    return result;
  }, [items]);

  const writeLog = useCallback(
    (update: (current: WorkoutLog) => WorkoutLog) => {
      setPreviewLogs((current) => {
        const merged = { ...realLogs, ...current };
        const base = normalizeLog(selectedDate, merged[selectedDate]);
        const next = update({ ...base, exerciseSnapshot: base.exerciseSnapshot ?? exercises });
        return { ...current, [selectedDate]: { ...next, updatedAt: new Date().toISOString() } };
      });
    },
    [realLogs, selectedDate, exercises],
  );

  const writeSets = useCallback(
    (exerciseId: string, update: (sets: ExerciseSet[]) => ExerciseSet[]) => {
      const item = items.find((candidate) => candidate.exercise.id === exerciseId);
      if (!item) return;
      writeLog((current) => {
        const materialized = item.sets.map((set) => (set.id.startsWith('pad-') ? { ...set, id: newSetId() } : set));
        const existing = current.details[exerciseId]?.sets;
        const base = existing && existing.length >= item.sets.length ? existing : materialized;
        return {
          ...current,
          startedAt: current.startedAt ?? new Date().toISOString(),
          details: {
            ...current.details,
            [exerciseId]: { exerciseName: item.exercise.name, sets: update(base) },
          },
        };
      });
    },
    [items, writeLog],
  );

  const updateSet = useCallback(
    (exerciseId: string, index: number, patch: Partial<ExerciseSet>) => {
      writeSets(exerciseId, (sets) =>
        sets.map((set, setIndex) => {
          if (setIndex !== index) return set;
          const next = { ...set, ...patch };
          if (patch.pounds !== undefined) next.weightMode = patch.pounds.trim() ? 'pounds' : 'bodyweight';
          if (next.weightMode === 'bodyweight') next.pounds = '';
          return next;
        }),
      );
    },
    [writeSets],
  );

  const startRest = useCallback((seconds: number) => {
    if (seconds > 0) setRest({ endsAt: Date.now() + seconds * 1000, total: seconds });
  }, []);

  /** Fill an empty set like last time (or the target) and start rest. Returns false when nothing could be filled. */
  const logSet = useCallback(
    (exerciseId: string, index: number): boolean => {
      const item = items.find((candidate) => candidate.exercise.id === exerciseId);
      const set = item?.sets[index];
      if (!item || !set) return false;
      if (!isSetFilled(set)) {
        const values = quickSetValues(
          item.sets,
          index,
          item.previous,
          item.exercise.target.repMax ?? item.exercise.target.repMin,
          item.isStretch,
        ) ?? (item.isStretch ? { holdSeconds: '30', reps: '' } : null);
        if (!values) return false;
        updateSet(exerciseId, index, values);
      }
      startRest(item.restSeconds);
      navigator.vibrate?.(12);
      return true;
    },
    [items, updateSet, startRest],
  );

  /** Log one set with the given numbers: fills the first empty set, or adds a new one. */
  const logValues = useCallback(
    (exerciseId: string, values: Partial<ExerciseSet>) => {
      const item = items.find((candidate) => candidate.exercise.id === exerciseId);
      if (!item) return;
      const index = item.sets.findIndex((set) => !isSetFilled(set));
      if (index === -1) {
        const weightMode = values.pounds?.trim() ? 'pounds' : 'bodyweight';
        writeSets(exerciseId, (sets) => [
          ...sets,
          { id: newSetId(), weightMode, pounds: '', reps: '', ...values, ...(weightMode === 'bodyweight' ? { pounds: '' } : {}) },
        ]);
      } else {
        updateSet(exerciseId, index, values);
      }
      startRest(item.restSeconds);
      navigator.vibrate?.(12);
    },
    [items, writeSets, updateSet, startRest],
  );

  const clearSet = useCallback(
    (exerciseId: string, index: number) => {
      updateSet(exerciseId, index, { reps: '', pounds: '', holdSeconds: '', weightMode: 'bodyweight' });
    },
    [updateSet],
  );

  const addSet = useCallback(
    (exerciseId: string) => {
      writeSets(exerciseId, (sets) => [...sets, { id: newSetId(), weightMode: 'bodyweight', pounds: '', reps: '' }]);
    },
    [writeSets],
  );

  const removeSet = useCallback(
    (exerciseId: string, index: number) => {
      writeSets(exerciseId, (sets) => (sets.length > 1 ? sets.filter((_, setIndex) => setIndex !== index) : sets));
    },
    [writeSets],
  );

  const setDone = useCallback(
    (exerciseId: string, done: boolean) => {
      writeLog((current) => ({
        ...current,
        startedAt: current.startedAt ?? new Date().toISOString(),
        completed: done
          ? [...current.completed.filter((id) => id !== exerciseId), exerciseId]
          : current.completed.filter((id) => id !== exerciseId),
        skipped: current.skipped.filter((id) => id !== exerciseId),
      }));
    },
    [writeLog],
  );

  const setSkipped = useCallback(
    (exerciseId: string, skipped: boolean) => {
      writeLog((current) => ({
        ...current,
        skipped: skipped
          ? [...current.skipped.filter((id) => id !== exerciseId), exerciseId]
          : current.skipped.filter((id) => id !== exerciseId),
        completed: current.completed.filter((id) => id !== exerciseId),
      }));
    },
    [writeLog],
  );

  const finish = useCallback(() => {
    writeLog((current) => ({ ...current, finishedAt: new Date().toISOString() }));
    setRest(null);
  }, [writeLog]);

  const resetPreview = useCallback(() => {
    setPreviewLogs({});
    setRest(null);
  }, []);

  const shiftDate = useCallback((days: number) => {
    setSelectedDate((current) => toDateKey(addDays(parseDateKey(current), days)));
  }, []);

  const stats = useMemo(() => {
    let planned = 0;
    let done = 0;
    let volume = 0;
    let exercisesDone = 0;
    for (const item of items) {
      if (item.skipped) continue;
      planned += item.sets.length;
      done += item.filledCount;
      volume += item.sets.reduce((total, set) => total + getSetVolume(set), 0);
      if (item.done || (item.filledCount > 0 && item.filledCount >= item.sets.length)) exercisesDone += 1;
    }
    return { planned, done, left: Math.max(0, planned - done), volume, exercisesDone, exercises: items.length };
  }, [items]);

  const history: DaySummary[] = useMemo(() => {
    return Object.keys(logs)
      .filter((dateKey) => dateKey <= todayKey)
      .sort((a, b) => b.localeCompare(a))
      .map((dateKey) => {
        const dayLog = normalizeLog(dateKey, logs[dateKey]);
        const dayExercises = dayLog.exerciseSnapshot ?? getExercises(dateKey);
        const nameById = new Map(dayExercises.map((exercise) => [exercise.id, exercise.name]));
        const rows: DaySummary['exercises'] = [];
        let sets = 0;
        let volume = 0;
        let reps = 0;
        for (const [exerciseId, detail] of Object.entries(dayLog.details)) {
          const filled = detail.sets.filter(isSetFilled);
          if (filled.length === 0) continue;
          sets += filled.length;
          volume += filled.reduce((total, set) => total + getSetVolume(set), 0);
          reps += filled.reduce((total, set) => total + getSetReps(set), 0);
          const best = [...filled].sort((a, b) => getSetVolume(b) - getSetVolume(a))[0];
          rows.push({ name: detail.exerciseName || nameById.get(exerciseId) || 'Exercise', sets: filled.length, best: formatSet(best) });
        }
        const started = dayLog.startedAt ? Date.parse(dayLog.startedAt) : NaN;
        const finished = dayLog.finishedAt ? Date.parse(dayLog.finishedAt) : NaN;
        const durationMinutes = Number.isFinite(started) && Number.isFinite(finished) && finished > started
          ? Math.round((finished - started) / 60000)
          : undefined;
        return { dateKey, session: getSessionForDate(dateKey), sets, volume, reps, exercises: rows, durationMinutes };
      })
      .filter((day) => day.sets > 0);
  }, [logs, getExercises, todayKey]);

  const restRemaining = rest ? Math.max(0, Math.ceil((rest.endsAt - now) / 1000)) : 0;
  const elapsedSeconds = log.startedAt && !log.finishedAt ? Math.max(0, Math.floor((now - Date.parse(log.startedAt)) / 1000)) : 0;

  return {
    todayKey,
    selectedDate,
    setSelectedDate,
    shiftDate,
    session,
    log,
    items,
    sections,
    stats,
    history,
    rest,
    restRemaining,
    elapsedSeconds,
    now,
    hasPreviewEdits: Object.keys(previewLogs).length > 0,
    updateSet,
    logSet,
    logValues,
    clearSet,
    addSet,
    removeSet,
    setDone,
    setSkipped,
    finish,
    startRest,
    stopRest: () => setRest(null),
    addRest: (seconds: number) => setRest((current) => (current ? { ...current, endsAt: current.endsAt + seconds * 1000, total: Math.max(1, current.total + seconds) } : current)),
    resetPreview,
    logs,
  };
}

export type Preview = ReturnType<typeof usePreview>;

/** Exercise photos keyed by exercise name, loaded once from the same library the app uses. */
export function useThumbs(items: PreviewExercise[]): Map<string, string> {
  const [library, setLibrary] = useState<Awaited<ReturnType<typeof loadFreeExerciseLibrary>>>([]);
  useEffect(() => {
    let alive = true;
    loadFreeExerciseLibrary().then((records) => alive && setLibrary(records)).catch(() => undefined);
    return () => {
      alive = false;
    };
  }, []);
  return useMemo(() => {
    const map = new Map<string, string>();
    for (const item of items) {
      const guide = resolvePersonalExerciseGuide(item.exercise.name, library, item.isStretch ? 'stretch' : 'strength');
      if (guide.images[0]) map.set(item.exercise.name, guide.images[0]);
    }
    return map;
  }, [items, library]);
}

/** The numbers to suggest for this exercise's next set: last time's matching set, the set above, or the target. */
export function draftFor(item: PreviewExercise): { pounds: string; reps: string } {
  const index = item.sets.findIndex((set) => !isSetFilled(set));
  const slot = index === -1 ? item.sets.length : index;
  const padded = index === -1 ? [...item.sets, { id: 'next', weightMode: 'bodyweight' as const, pounds: '', reps: '' }] : item.sets;
  const values = quickSetValues(padded, slot, item.previous, item.exercise.target.repMax ?? item.exercise.target.repMin, item.isStretch);
  if (item.isStretch) return { pounds: '', reps: values?.holdSeconds ?? '30' };
  return { pounds: values?.weightMode === 'pounds' ? values.pounds ?? '' : '', reps: values?.reps ?? '' };
}

export function formatClock(totalSeconds: number): string {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  if (minutes >= 60) {
    return `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
  }
  return `${minutes}:${String(seconds).padStart(2, '0')}`;
}

export function formatDay(dateKey: string, todayKey: string): string {
  if (dateKey === todayKey) return 'Today';
  const yesterday = toDateKey(addDays(parseDateKey(todayKey), -1));
  if (dateKey === yesterday) return 'Yesterday';
  return parseDateKey(dateKey).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
}

export const VERSIONS = [
  { id: 'v1', name: 'Sets', like: 'Strong and Hevy', blurb: 'A set table with last time beside each set. Tick to log.' },
  { id: 'v2', name: 'Diary', like: 'MyFitnessPal and Lose It', blurb: 'A daily diary with sets left, like calories left.' },
  { id: 'v3', name: 'Focus', like: 'Fitbod and Apple Workout', blurb: 'One exercise at a time with big buttons.' },
] as const;
