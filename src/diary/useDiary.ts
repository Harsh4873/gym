import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { addDays, parseDateKey, toDateKey } from '../dateUtils';
import { resolvePersonalExerciseGuide } from '../exerciseLibrary';
import type { FreeExerciseRecord } from '../exerciseLibrary';
import { beep, closeAudio, createAudio } from '../home/playerKit';
import { collectExerciseSessions, estimateOneRepMax, getSetReps, isSetFilled, workingSets } from '../insights';
import {
  createDefaultExerciseTarget,
  getSessionForDate,
  getWorkoutSectionKey,
  inferExerciseKind,
  isBannedAbExercise,
  NEW_SCHEDULE_START,
  programDaySlug,
  sectionFieldsForAddedExercise,
  sessionDisplayLabel,
  WEEKLY_SCHEDULE_START,
} from '../program';
import { normalizeLog } from '../storage';
import type {
  Exercise,
  ExerciseKind,
  ExerciseLoadType,
  ExerciseSet,
  LogsByDate,
  Preferences,
  WorkoutLog,
} from '../types';
import { bodyWeightOn, formatLoggedSet, getLoadType, loadTypeKey, setLoadVolume } from './bodyweight';

export const DIARY_REST_KEY = 'harsh-gym-diary-rest-v1';
export const DIARY_REST_SOUND_KEY = 'harsh-gym-rest-sound-v1';
const REST_DONE_BANNER_MS = 4000;

export interface RestState {
  endsAt: number;
  total: number;
}

export interface DiaryItem {
  exercise: Exercise;
  /** Saved sets padded with blanks up to the target, so "2/4" reads right. */
  sets: ExerciseSet[];
  done: boolean;
  skipped: boolean;
  isStretch: boolean;
  loadType: ExerciseLoadType;
  previous: ExerciseSet[];
  previousDate?: string;
  /** Best working-set volume from days before the selected date (counting body weight). */
  previousBestVolume: number;
  /** True when one of today's working sets beats the previous best working set. */
  isNewBest: boolean;
  /** Highest Epley estimated 1RM (in lb) across today's 1–12 rep working sets, when applicable. */
  estimated1rm: number | null;
  sectionKey: string;
  sectionLabel: string;
  restSeconds: number;
  filledCount: number;
  thumb?: string;
}

export interface DiarySection {
  key: string;
  label: string;
  items: DiaryItem[];
}

export interface DaySummary {
  dateKey: string;
  session: string;
  sets: number;
  volume: number;
  reps: number;
  exercises: Array<{ name: string; sets: number; best: string }>;
}

export interface UseDiaryOptions {
  logs: LogsByDate;
  preferences: Preferences;
  setPreferences: (update: (current: Preferences) => Preferences) => void;
  todayKey: string;
  selectedDate: string;
  setSelectedDate: (dateKey: string) => void;
  getExercises: (dateKey: string) => Exercise[];
  updateLog: (dateKey: string, updater: (log: WorkoutLog) => WorkoutLog) => void;
  updateExerciseOrder: (dateKey: string, exerciseIds: string[]) => void;
  library: FreeExerciseRecord[];
}

function newSetId(): string {
  return `set-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

function blankSet(id = newSetId()): ExerciseSet {
  return { id, weightMode: 'bodyweight', pounds: '', reps: '' };
}

/** Bumps updatedAt so sync always sees the newest edit as newer. */
export function touch(log: WorkoutLog): WorkoutLog {
  const previous = Date.parse(log.updatedAt);
  const updatedAt = new Date(Math.max(Date.now(), Number.isFinite(previous) ? previous + 1 : 0)).toISOString();
  return { ...log, updatedAt };
}

function readRest(): RestState | null {
  try {
    const raw = window.localStorage.getItem(DIARY_REST_KEY);
    const stored = raw ? (JSON.parse(raw) as RestState) : null;
    return stored && Number(stored.endsAt) > Date.now() && Number(stored.total) > 0 ? stored : null;
  } catch {
    return null;
  }
}

function readRestSound(): boolean {
  try {
    return window.localStorage.getItem(DIARY_REST_SOUND_KEY) !== 'off';
  } catch {
    return true;
  }
}

function holdSecondsOf(set: ExerciseSet): number {
  const value = Number((set.holdSeconds ?? '').trim() || set.reps.trim());
  return Number.isFinite(value) && value > 0 ? value : 0;
}

/** Pick the strongest set index for a summary row: longest hold for stretches, highest volume (then reps) for lifts. */
export function bestSetIndex(
  sets: ExerciseSet[],
  loadType: ExerciseLoadType,
  bodyWeight: number | null,
  isStretch: boolean,
): number {
  if (sets.length === 0) return 0;
  let bestIndex = 0;
  if (isStretch) {
    let bestHold = holdSecondsOf(sets[0]);
    for (let index = 1; index < sets.length; index += 1) {
      const hold = holdSecondsOf(sets[index]);
      if (hold > bestHold) {
        bestHold = hold;
        bestIndex = index;
      }
    }
    return bestIndex;
  }

  let bestVolume = setLoadVolume(sets[0], loadType, bodyWeight);
  let bestReps = getSetReps(sets[0]);
  for (let index = 1; index < sets.length; index += 1) {
    const volume = setLoadVolume(sets[index], loadType, bodyWeight);
    const reps = getSetReps(sets[index]);
    if (volume > bestVolume || (volume === bestVolume && reps > bestReps)) {
      bestVolume = volume;
      bestReps = reps;
      bestIndex = index;
    }
  }
  return bestIndex;
}

export function estimatedOneRepMaxForSet(
  set: ExerciseSet,
  loadType: ExerciseLoadType,
  bodyWeight: number | null,
): number | null {
  if ((set.holdSeconds ?? '').trim()) return null;
  const reps = getSetReps(set);
  if (reps <= 0) return null;
  const typed = set.weightMode === 'pounds' ? Number(set.pounds) : 0;
  const added = Number.isFinite(typed) && typed > 0 ? typed : 0;
  const load = loadType === 'bodyweight' ? (bodyWeight ?? 0) + added : added;
  return estimateOneRepMax(load, reps);
}

export function targetLabel(exercise: Exercise, isStretch: boolean, withNote = false): string {
  const { sets, repMin, repMax } = exercise.target;
  if (isStretch) return sets && sets > 1 ? `${sets} rounds` : '1 round';
  const reps = repMin && repMax && repMin !== repMax ? `${repMin}–${repMax}` : String(repMax ?? repMin ?? '');
  const note = exercise.target.setStructure === 'upper-drop' ? 'warm-up, main, heavy, drop'
    : exercise.target.setStructure === 'legs' ? 'stop 1–2 reps before failure' : '';
  const amount = sets && reps ? `${sets} sets of ${reps}` : sets ? `${sets} sets` : reps ? `${reps} reps` : '';
  return withNote && note ? `${amount}: ${note}` : amount;
}

function sectionLabelFor(exercise: Exercise, session: string): string {
  const label = exercise.workoutLabel ?? '';
  if (/stretch/i.test(label)) return 'Warm-up stretch';
  if (!label || label === session) return sessionDisplayLabel(session);
  return label;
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
  const tomorrow = toDateKey(addDays(parseDateKey(todayKey), 1));
  if (dateKey === tomorrow) return 'Tomorrow';
  return parseDateKey(dateKey).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
}

/** Every logged day up to today, newest first, with body weight counted on body weight moves. */
export function buildHistory(
  logs: LogsByDate,
  todayKey: string,
  getExercises: (dateKey: string) => Exercise[],
  preferences: Pick<Preferences, 'loadTypes'>,
): DaySummary[] {
  const loadTypeByName = new Map<string, ExerciseLoadType>();
  const loadTypeFor = (exercise: Exercise) => {
    const key = loadTypeKey(exercise.name);
    if (!loadTypeByName.has(key)) loadTypeByName.set(key, getLoadType(exercise, preferences));
    return loadTypeByName.get(key)!;
  };
  return Object.keys(logs)
    .filter((dateKey) => dateKey <= todayKey)
    .sort((a, b) => b.localeCompare(a))
    .map((dateKey) => {
      const dayLog = normalizeLog(dateKey, logs[dateKey]);
      const dayExercises = dayLog.exerciseSnapshot ?? getExercises(dateKey);
      const byId = new Map(dayExercises.map((exercise) => [exercise.id, exercise]));
      const weight = bodyWeightOn(dateKey, logs)?.pounds ?? null;
      const session = getSessionForDate(dateKey);
      const rows: DaySummary['exercises'] = [];
      let sets = 0;
      let volume = 0;
      let reps = 0;
      if (!dayLog.daySkipped) {
        for (const [exerciseId, detail] of Object.entries(dayLog.details)) {
          const known = byId.get(exerciseId);
          const filled = workingSets(detail.sets, known?.target.setStructure).filter(isSetFilled);
          if (filled.length === 0) continue;
          const name = detail.exerciseName || known?.name || 'Exercise';
          const isStretch = known?.kind === 'stretch';
          const loadType = loadTypeFor({ ...(known ?? { id: exerciseId, day: session, kind: 'strength', target: {} }), name });
          sets += filled.length;
          const volumes = filled.map((set) => setLoadVolume(set, loadType, weight));
          volume += volumes.reduce((total, value) => total + value, 0);
          reps += filled.reduce((total, set) => total + getSetReps(set), 0);
          const bestIndex = bestSetIndex(filled, loadType, weight, isStretch);
          rows.push({ name, sets: filled.length, best: formatLoggedSet(filled[bestIndex] ?? filled[0], loadType, isStretch) });
        }
      }
      return { dateKey, session, sets, volume, reps, exercises: rows };
    })
    .filter((day) => day.sets > 0);
}

export function useDiary(options: UseDiaryOptions) {
  const {
    logs,
    preferences,
    setPreferences,
    todayKey,
    selectedDate,
    setSelectedDate,
    getExercises,
    updateLog,
    updateExerciseOrder,
    library,
  } = options;

  const [rest, setRest] = useState<RestState | null>(readRest);
  const [restDone, setRestDone] = useState(false);
  const [restSound, setRestSound] = useState<boolean>(readRestSound);
  const [now, setNow] = useState(Date.now());
  const audioRef = useRef<AudioContext | null>(null);
  const restDoneTimerRef = useRef<number | null>(null);

  const session = getSessionForDate(selectedDate);
  const log: WorkoutLog = useMemo(() => normalizeLog(selectedDate, logs[selectedDate]), [logs, selectedDate]);
  const sessionLive = Boolean(log.startedAt && !log.finishedAt && selectedDate === todayKey);

  useEffect(() => () => {
    closeAudio(audioRef.current);
    audioRef.current = null;
    if (restDoneTimerRef.current !== null) window.clearTimeout(restDoneTimerRef.current);
  }, []);

  useEffect(() => {
    try {
      if (rest) window.localStorage.setItem(DIARY_REST_KEY, JSON.stringify(rest));
      else window.localStorage.removeItem(DIARY_REST_KEY);
    } catch {
      // Storage full or blocked: the timer still runs for this visit.
    }
  }, [rest]);

  useEffect(() => {
    try {
      window.localStorage.setItem(DIARY_REST_SOUND_KEY, restSound ? 'on' : 'off');
    } catch {
      // Ignore storage errors in private browsing.
    }
  }, [restSound]);

  useEffect(() => {
    if (!rest && !sessionLive) return undefined;
    setNow(Date.now());
    const id = window.setInterval(() => setNow(Date.now()), rest ? 250 : 1000);
    const onVisible = () => {
      if (document.visibilityState === 'visible') setNow(Date.now());
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [Boolean(rest), sessionLive]);

  useEffect(() => {
    if (rest && rest.endsAt <= now) {
      setRest(null);
      setRestDone(true);
      if (restDoneTimerRef.current !== null) window.clearTimeout(restDoneTimerRef.current);
      restDoneTimerRef.current = window.setTimeout(() => setRestDone(false), REST_DONE_BANNER_MS);
      if (restSound) {
        beep(audioRef.current, 880, 180, 0.16);
        beep(audioRef.current, 1175, 280, 0.16, 0.2);
      }
      navigator.vibrate?.([80, 60, 80]);
    }
  }, [now, rest, restSound]);

  const exercises = useMemo(() => getExercises(selectedDate), [getExercises, selectedDate]);
  const bodyWeight = useMemo(() => bodyWeightOn(selectedDate, logs), [logs, selectedDate]);

  const earlierLogs = useMemo(() => {
    const result: LogsByDate = {};
    for (const [dateKey, value] of Object.entries(logs)) {
      if (dateKey < selectedDate) result[dateKey] = value;
    }
    return result;
  }, [logs, selectedDate]);

  const items: DiaryItem[] = useMemo(() => {
    const bw = bodyWeight?.pounds ?? null;
    return exercises.map((exercise) => {
      const isStretch = exercise.kind === 'stretch';
      const guide = resolvePersonalExerciseGuide(exercise.name, library, isStretch ? 'stretch' : 'strength');
      const loadType = getLoadType(exercise, preferences, guide);
      const stored = log.details[exercise.id]?.sets ?? [];
      const targetSets = Math.max(1, exercise.target.sets ?? 1);
      const sets = [...stored];
      while (sets.length < targetSets) sets.push(blankSet(`pad-${exercise.id}-${sets.length}`));
      const pastSessions = collectExerciseSessions(exercise.name, earlierLogs, getExercises);
      const last = pastSessions[0];
      let previousBestVolume = 0;
      if (!isStretch && pastSessions.length > 0) {
        for (const past of pastSessions) {
          const pastBw = bodyWeightOn(past.dateKey, earlierLogs)?.pounds ?? bw;
          for (const pastSet of past.sets) {
            previousBestVolume = Math.max(previousBestVolume, setLoadVolume(pastSet, loadType, pastBw));
          }
        }
      }
      const todayWorking = workingSets(sets, exercise.target.setStructure).filter(isSetFilled);
      const todayBestVolume = !isStretch
        ? Math.max(0, ...todayWorking.map((set) => setLoadVolume(set, loadType, bw)))
        : 0;
      const estimated1rm = !isStretch
        ? todayWorking.reduce<number | null>((best, set) => {
            const estimate = estimatedOneRepMaxForSet(set, loadType, bw);
            if (estimate === null) return best;
            return best === null || estimate > best ? estimate : best;
          }, null)
        : null;
      return {
        exercise,
        sets,
        done: log.completed.includes(exercise.id),
        skipped: log.skipped.includes(exercise.id),
        isStretch,
        loadType,
        previous: last?.allSets ?? last?.sets ?? [],
        previousDate: last?.dateKey,
        previousBestVolume,
        isNewBest: !isStretch && pastSessions.length > 0 && todayBestVolume > 0 && todayBestVolume > previousBestVolume,
        estimated1rm,
        sectionKey: getWorkoutSectionKey(exercise),
        sectionLabel: sectionLabelFor(exercise, session),
        restSeconds: isStretch ? 0 : exercise.target.restSeconds ?? preferences.defaultRestSeconds,
        filledCount: sets.filter(isSetFilled).length,
        thumb: guide.images[0],
      };
    });
  }, [exercises, log, earlierLogs, getExercises, session, preferences, library, bodyWeight]);

  const sections: DiarySection[] = useMemo(() => {
    const result: DiarySection[] = [];
    for (const item of items) {
      const current = result[result.length - 1];
      if (current && current.key === item.sectionKey) current.items.push(item);
      else result.push({ key: item.sectionKey, label: item.sectionLabel, items: [item] });
    }
    return result;
  }, [items]);

  const writeLog = useCallback(
    (update: (current: WorkoutLog) => WorkoutLog, dateKey = selectedDate) => {
      updateLog(dateKey, (current) => {
        // A snapshot from before the weekly calendar that names another session
        // is replaced by what the day shows now, so the fix reaches the account.
        const staleSnapshot = current.exerciseSnapshot !== undefined
          && dateKey >= WEEKLY_SCHEDULE_START
          && current.exerciseSnapshot.length > 0
          && !current.exerciseSnapshot.some((exercise) => exercise.day === getSessionForDate(dateKey));
        const untouchedSnapshot = dateKey >= NEW_SCHEDULE_START
          && current.completed.length === 0
          && !Object.values(current.details).some((detail) => detail.sets.some(isSetFilled));
        const base = dateKey === selectedDate
          ? { ...current, exerciseSnapshot: staleSnapshot || untouchedSnapshot ? exercises : current.exerciseSnapshot ?? exercises }
          : current;
        return touch(update(base));
      });
    },
    [updateLog, selectedDate, exercises],
  );

  /** Changes one exercise's sets, first filling in the blank sets the screen shows. */
  const writeSets = useCallback(
    (exercise: Exercise, update: (sets: ExerciseSet[]) => ExerciseSet[]) => {
      const targetSets = Math.max(1, exercise.target.sets ?? 1);
      writeLog((current) => {
        const sets = [...(current.details[exercise.id]?.sets ?? [])];
        while (sets.length < targetSets) sets.push(blankSet());
        return {
          ...current,
          startedAt: current.startedAt ?? new Date().toISOString(),
          details: {
            ...current.details,
            [exercise.id]: { ...current.details[exercise.id], exerciseName: exercise.name, sets: update(sets) },
          },
        };
      });
    },
    [writeLog],
  );

  const unlockAudio = useCallback(() => {
    if (!restSound) return;
    if (!audioRef.current) audioRef.current = createAudio();
    else if (audioRef.current.state === 'suspended') void audioRef.current.resume().catch(() => undefined);
  }, [restSound]);

  const startRest = useCallback((seconds: number) => {
    if (seconds > 0) {
      unlockAudio();
      const timestamp = Date.now();
      setNow(timestamp);
      setRestDone(false);
      setRest({ endsAt: timestamp + seconds * 1000, total: seconds });
    }
  }, [unlockAudio]);

  const toggleRestSound = useCallback(() => {
    setRestSound((current) => {
      const next = !current;
      if (next && !audioRef.current) audioRef.current = createAudio();
      return next;
    });
  }, []);

  /** Adds a one-day exercise directly to this day's snapshot without changing the weekly template. */
  const addExercise = useCallback(
    (rawName: string, kindOverride?: ExerciseKind) => {
      const name = rawName.trim();
      if (!name || isBannedAbExercise(name)) return false;
      const kind = kindOverride ?? inferExerciseKind(name);
      const id = `${programDaySlug(session)}-extra-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
      const entry: Exercise = {
        id,
        day: session,
        name,
        kind,
        target: createDefaultExerciseTarget(name, kind),
        ...sectionFieldsForAddedExercise(exercises, kind),
        extra: true,
      };
      writeLog((current) => {
        const snapshot = current.exerciseSnapshot ?? exercises;
        return {
          ...current,
          exerciseSnapshot: [...snapshot, entry],
        };
      });
      return true;
    },
    [exercises, session, writeLog],
  );

  /** Removes a one-day extra exercise added to this day's snapshot. */
  const removeExercise = useCallback(
    (exerciseId: string) => {
      writeLog((current) => {
        const snapshot = current.exerciseSnapshot ?? exercises;
        const target = snapshot.find((exercise) => exercise.id === exerciseId);
        if (!target?.extra) return current;
        const details = { ...current.details };
        delete details[exerciseId];
        return {
          ...current,
          exerciseSnapshot: snapshot.filter((exercise) => exercise.id !== exerciseId),
          completed: current.completed.filter((id) => id !== exerciseId),
          skipped: current.skipped.filter((id) => id !== exerciseId),
          supersets: current.supersets.filter((pair) => !pair.exerciseIds.includes(exerciseId)),
          details,
        };
      });
    },
    [exercises, writeLog],
  );

  /**
   * Logs one set. Weighted lifts store the pounds typed; body weight moves
   * store only the extra load, and nothing at all means plain body weight.
   */
  const logSet = useCallback(
    (item: DiaryItem, values: { pounds: string; reps: string }) => {
      const pounds = values.pounds.trim();
      const reps = values.reps.trim();
      const next: Omit<ExerciseSet, 'id'> = item.isStretch
        ? { weightMode: 'bodyweight', pounds: '', reps: '', holdSeconds: reps }
        : { weightMode: pounds && Number(pounds) > 0 ? 'pounds' : 'bodyweight', pounds: Number(pounds) > 0 ? pounds : '', reps };
      writeSets(item.exercise, (sets) => {
        const index = sets.findIndex((set) => !isSetFilled(set));
        if (index === -1) return [...sets, { id: newSetId(), ...next }];
        return sets.map((set, setIndex) => (setIndex === index ? { ...set, ...next } : set));
      });
      const willBeFull = item.filledCount + 1 >= item.sets.length;
      if (willBeFull && !item.done) {
        writeLog((current) => ({
          ...current,
          completed: [...current.completed.filter((id) => id !== item.exercise.id), item.exercise.id],
          skipped: current.skipped.filter((id) => id !== item.exercise.id),
        }));
      }
      if (!willBeFull) startRest(item.restSeconds);
      navigator.vibrate?.(12);
    },
    [writeSets, writeLog, startRest],
  );

  /** Takes a logged set back. Sets past the target are removed, planned ones go back to blank. */
  const removeSet = useCallback(
    (item: DiaryItem, index: number) => {
      const targetSets = Math.max(1, item.exercise.target.sets ?? 1);
      writeSets(item.exercise, (sets) =>
        index >= targetSets
          ? sets.filter((_, setIndex) => setIndex !== index)
          : sets.map((set, setIndex) => (setIndex === index ? { ...blankSet(set.id) } : set)),
      );
      writeLog((current) => ({ ...current, completed: current.completed.filter((id) => id !== item.exercise.id) }));
    },
    [writeSets, writeLog],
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

  const setLoadType = useCallback(
    (exercise: Exercise, loadType: ExerciseLoadType) => {
      setPreferences((current) => ({
        ...current,
        loadTypes: { ...(current.loadTypes ?? {}), [loadTypeKey(exercise.name)]: loadType },
      }));
    },
    [setPreferences],
  );

  const move = useCallback(
    (exerciseId: string, direction: -1 | 1) => {
      const ids = exercises.map((exercise) => exercise.id);
      const index = ids.indexOf(exerciseId);
      const target = index + direction;
      if (index === -1 || target < 0 || target >= ids.length) return;
      [ids[index], ids[target]] = [ids[target], ids[index]];
      updateExerciseOrder(selectedDate, ids);
    },
    [exercises, updateExerciseOrder, selectedDate],
  );

  const finish = useCallback(() => {
    writeLog((current) => ({ ...current, startedAt: current.startedAt ?? new Date().toISOString(), finishedAt: new Date().toISOString() }));
    setRest(null);
  }, [writeLog]);

  const reopen = useCallback(() => {
    writeLog((current) => ({ ...current, finishedAt: undefined }));
  }, [writeLog]);

  const setRestDay = useCallback(
    (daySkipped: boolean) => {
      writeLog((current) => ({ ...current, daySkipped }));
      if (daySkipped) setRest(null);
    },
    [writeLog],
  );

  const setNotes = useCallback(
    (notes: string) => {
      writeLog((current) => ({ ...current, notes }));
    },
    [writeLog],
  );

  /** Saves the morning weigh-in for the day on screen. Blank clears it; invalid input returns false and keeps the old value. */
  const setBodyWeight = useCallback(
    (value: string): boolean => {
      const trimmed = value.trim();
      if (!trimmed) {
        writeLog((current) => {
          const next = { ...current };
          delete next.bodyWeight;
          return next;
        });
        return true;
      }
      const pounds = Number(trimmed);
      if (!Number.isFinite(pounds) || pounds < 50 || pounds > 700) {
        return false;
      }
      const clean = String(Math.round(pounds * 10) / 10);
      writeLog((current) => ({ ...current, bodyWeight: clean }));
      return true;
    },
    [writeLog],
  );

  const shiftDate = useCallback(
    (days: number) => setSelectedDate(toDateKey(addDays(parseDateKey(selectedDate), days))),
    [setSelectedDate, selectedDate],
  );

  const stats = useMemo(() => {
    let planned = 0;
    let done = 0;
    let volume = 0;
    let exercisesDone = 0;
    let active = 0;
    for (const item of items) {
      if (item.skipped) continue;
      active += 1;
      const working = workingSets(item.sets, item.exercise.target.setStructure);
      planned += working.length;
      done += working.filter(isSetFilled).length;
      volume += working.reduce((total, set) => total + setLoadVolume(set, item.loadType, bodyWeight?.pounds ?? null), 0);
      if (item.done || (item.filledCount > 0 && item.filledCount >= item.sets.length)) exercisesDone += 1;
    }
    return { planned, done, left: Math.max(0, planned - done), volume, exercisesDone, exercises: active };
  }, [items, bodyWeight]);

  const history: DaySummary[] = useMemo(
    () => buildHistory(logs, todayKey, getExercises, preferences),
    [logs, getExercises, todayKey, preferences],
  );

  const restRemaining = rest ? Math.min(rest.total, Math.max(0, Math.ceil((rest.endsAt - now) / 1000))) : 0;
  const elapsedSeconds = log.startedAt && !log.finishedAt && selectedDate === todayKey
    ? Math.max(0, Math.floor((now - Date.parse(log.startedAt)) / 1000))
    : 0;
  const durationSeconds = log.startedAt && log.finishedAt
    ? Math.max(0, Math.round((Date.parse(log.finishedAt) - Date.parse(log.startedAt)) / 1000))
    : 0;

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
    bodyWeight,
    rest,
    restDone,
    restSound,
    restRemaining,
    elapsedSeconds,
    durationSeconds,
    logs,
    getExercises,
    logSet,
    removeSet,
    setSkipped,
    setLoadType,
    addExercise,
    removeExercise,
    move,
    finish,
    reopen,
    setRestDay,
    setNotes,
    setBodyWeight,
    startRest,
    toggleRestSound,
    dismissRestDone: () => setRestDone(false),
    stopRest: () => {
      setRest(null);
      setRestDone(false);
    },
    addRest: (seconds: number) =>
      setRest((current) => (current ? { endsAt: current.endsAt + seconds * 1000, total: Math.max(1, current.total + seconds) } : current)),
  };
}

export type DiaryState = ReturnType<typeof useDiary>;
