import { backupImportConfirmation } from './backup-import';
import {
  Activity,
  ArrowDown,
  ArrowUp,
  Ban,
  BookOpen,
  CalendarDays,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Circle,
  CircleAlert,
  ClipboardList,
  Clock3,
  Cloud,
  CloudOff,
  Database,
  Download,
  Ellipsis,
  History,
  LayoutGrid,
  CalendarRange,
  Timer,
  TrendingUp,
  Dumbbell,
  ExternalLink,
  Flame,
  GripVertical,
  Image as ImageIcon,
  Link2,
  ListChecks,
  LoaderCircle,
  Medal,
  Moon,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Search,
  Settings,
  Square,
  Sun,
  Target,
  Trophy,
  Upload,
  X,
} from 'lucide-react';
import type { ComponentType, CSSProperties, Dispatch, KeyboardEvent as ReactKeyboardEvent, ReactNode, SetStateAction, SVGProps } from 'react';
import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  addDays,
  endOfMonth,
  formatDateLabel,
  formatMonth,
  formatShortDate,
  getExercisesForDate,
  getTodayDateKey,
  parseDateKey,
  startOfMonth,
  startOfWeek,
  toDateKey,
} from './dateUtils';
import {
  FREE_EXERCISE_DB_PROJECT_URL,
  BODY_REGIONS,
  DISCIPLINES,
  buildDiscoveryGuides,
  filterExerciseGuides,
  getGuideDiscipline,
  isExerciseRoutinePlaceholder,
  type ExerciseDiscipline,
  type BodyRegion,
  type GuideFilters,
  getExerciseGuideFamily,
  getGuideMetaLabel,
  loadStrengthExerciseLibrary,
  loadStretchExerciseLibrary,
  recordsForDiscovery,
  normalizeExerciseName as normalizeLibraryExerciseName,
  resolvePersonalExerciseGuide,
  type ExerciseGuide,
  type ExerciseGuideFamily,
  type FreeExerciseRecord,
} from './exerciseLibrary';
import {
  createDefaultExerciseTarget,
  daysBetweenDateKeys,
  getSessionForDate,
  programExercisesForDate,
  getWorkoutSectionKey,
  getWorkoutSectionOrder,
  inferExerciseKind,
  isBannedAbExercise,
  isSessionId,
  isStretchSectionLabel,
  moveStretchToMorning,
  orderExercisesForSession,
  PROGRAM_NOTES,
  programDaySlug,
  sectionFieldsForAddedExercise,
  swapOptions,
  sessionDisplayLabel,
  sessionShortLabel,
  PROGRAM_SESSION_IDS,
  SESSION_IDS,
  LEGACY_CYCLE_SESSION_IDS,
  NEW_SCHEDULE_START,
  BRIDGE_SESSION,
  WEEKLY_FIVE_DAY_START,
  REST_DAY_SESSION,
  SPLIT_SCHEDULE_START,
  WEEKLY_SCHEDULE_START,
  isScheduleRestDay,
} from './program';
import {
  createEmptyExerciseDetail,
  createEmptyExerciseSet,
  loadLogs,
  loadPreferences,
  normalizeLog,
  loadProgram,
  parseGymBackup,
  saveLogs,
  savePreferences,
  saveProgram,
  serializeGymBackup,
} from './storage';
import { useGymSync, type GymSyncController, type GymSyncStatus } from './useGymSync';
import { ActionSheet, BlockBoard, ExerciseSheetLead, MiniRing, ProgressRing, useSheetHistory } from './board';
import { buildPersonalRecords, heatmapWeeks, quickSetValues, workingSets } from './insights';
import { buildMuscleSetTotals } from './muscleStats';
import { DEFAULT_LAYOUT, loadLayout, saveLayout, type BlockId, type BoardLayout } from './layout';
import { useSortable } from './useSortable';
import type {
  DayStatus,
  Exercise,
  ExerciseKind,
  ExerciseDetail,
  ExerciseSet,
  LogsByDate,
  Preferences,
  ProgramByDay,
  SupersetPair,
  SessionId,
  TabId,
  ThemeMode,
  WorkoutLog,
} from './types';
import { Diary, DiaryProgress } from './diary/Diary';
import HomeView from './home/HomeView';
import { MobilityCard } from './home/MobilityRoutine';
import { usePhotoLoop, usePrefersReducedMotion } from './home/MoveVisual';
import { loadTrainingMode, saveTrainingMode, type TrainingMode } from './home/homePlan';
import { logLoadVolume, makeSetScorer } from './diary/bodyweight';

type IconType = ComponentType<SVGProps<SVGSVGElement>>;

// v2 starts everyone in dark mode once; the toggle still saves a choice.
const THEME_STORAGE_KEY = 'harsh-gym-theme-v2';
const LOGBOOK_STYLE_STORAGE_KEY = 'harsh-gym-logbook-style-v1';
/** Keys the old design previews wrote. Nothing reads them any more. */
const RETIRED_PREVIEW_KEYS = ['harsh-gym-preview-logs-v1', 'harsh-gym-preview-rest-v1'];
type LogbookStyle = 'diary' | 'classic';

function getStoredLogbookStyle(): LogbookStyle {
  try {
    return window.localStorage.getItem(LOGBOOK_STYLE_STORAGE_KEY) === 'classic' ? 'classic' : 'diary';
  } catch {
    return 'diary';
  }
}
const REST_TIMER_STORAGE_KEY = 'harsh-gym-rest-timer-v1';
const WEEKLY_PLAN_ROLLOUT_STORAGE_KEY = 'harsh-gym-program-v18-rollout';
type GetExercisesForDate = (dateKey: string) => Exercise[];
type RenameExerciseForDate = (
  dateKey: string,
  exerciseId: string,
  name: string,
  scope: 'date' | 'template',
) => void;
type CanRenameTemplateForDate = (dateKey: string, exerciseId: string) => boolean;

interface ExerciseGroup {
  id: string;
  type: 'single' | 'superset';
  exercises: Exercise[];
  supersetId?: string;
}

const TABS: Array<{ id: TabId; label: string; icon: IconType }> = [
  { id: 'logbook', label: 'Logbook', icon: BookOpen },
  { id: 'calendar', label: 'Calendar', icon: CalendarDays },
  { id: 'milestones', label: 'Progress', icon: Trophy },
  { id: 'search', label: 'Exercises', icon: Search },
];
const ROUTES: TabId[] = [...TABS.map((tab) => tab.id), 'settings'];
// Old links keep working: the Week tab folded into Calendar.
const ROUTE_ALIASES: Record<string, TabId> = { today: 'logbook', week: 'calendar' };

const STATUS_LABELS: Record<DayStatus, string> = {
  completed: 'Completed',
  partial: 'Partial',
  planned: 'Planned',
  skipped: 'Skipped',
  unlogged: 'Not logged',
  future: 'Future',
};

const SYNC_LABELS: Record<GymSyncStatus, string> = {
  local: 'Local only',
  connecting: 'Connecting',
  syncing: 'Syncing',
  synced: 'Synced',
  offline: 'Offline',
  error: 'Sync error',
};

function getStoredTheme(): ThemeMode {
  try {
    const stored = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (stored === 'dark' || stored === 'light') {
      return stored;
    }

    return 'dark';
  } catch {
    return 'dark';
  }
}

export function parseAppHash(hash: string): { tab: TabId; searchQuery: string } {
  const raw = (hash.startsWith('#') ? hash.slice(1) : hash).trim();
  const queryStart = raw.indexOf('?');
  const path = (queryStart === -1 ? raw : raw.slice(0, queryStart)).trim();
  const queryString = queryStart === -1 ? '' : raw.slice(queryStart + 1);
  const normalizedPath = ROUTE_ALIASES[path] ?? path;
  const tab = ROUTES.includes(normalizedPath as TabId) ? (normalizedPath as TabId) : 'logbook';
  if (tab !== 'search' || !queryString) {
    return { tab, searchQuery: '' };
  }

  return { tab, searchQuery: (new URLSearchParams(queryString).get('q') ?? '').trim() };
}

/**
 * Opening the app always starts on the logbook, even from a Home Screen icon that was saved on another tab.
 * Only a link to one exercise keeps its own screen.
 */
export function openingRoute(hash: string): { tab: TabId; searchQuery: string } {
  const route = parseAppHash(hash);
  return route.searchQuery ? route : { tab: 'logbook', searchQuery: '' };
}

/** Coming back after this long counts as opening the app again. */
const REOPEN_AFTER_MS = 20 * 60_000;

function showLogbookInAddress(): void {
  window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}#logbook`);
}

export function exerciseSearchHash(name: string): string {
  const query = name.trim();
  return query ? `#search?q=${encodeURIComponent(query)}` : '#search';
}

export function guideForPrefill(name: string, library: FreeExerciseRecord[] = []): ExerciseGuide | null {
  const query = name.trim();
  if (!query) {
    return null;
  }

  const guide = resolvePersonalExerciseGuide(query, library);
  return guide.images.length > 0 ? guide : null;
}

export function isolateExerciseRowActivation(event: { stopPropagation: () => void }): void {
  event.stopPropagation();
}

export function ExerciseVisualButton({
  name,
  image,
  onOpen,
}: {
  name: string;
  image?: string;
  onOpen: (name: string) => void;
}) {
  return (
    <button
      type="button"
      className={`exercise-visual-button ${image ? 'has-image' : ''}`}
      aria-label={`View guide for ${name}`}
      onClick={(event) => {
        isolateExerciseRowActivation(event);
        onOpen(name);
      }}
      onPointerDown={isolateExerciseRowActivation}
      onMouseDown={isolateExerciseRowActivation}
      onKeyDown={isolateExerciseRowActivation}
      onKeyUp={isolateExerciseRowActivation}
    >
      {image ? <img src={image} alt="" loading="lazy" decoding="async" /> : <Search aria-hidden="true" />}
      <span>Guide</span>
    </button>
  );
}

interface RestTimerState {
  dateKey: string;
  endsAt?: number;
  remainingSeconds: number;
}

function readRestTimerRecords(): Record<string, Partial<RestTimerState>> {
  try {
    const raw = window.localStorage.getItem(REST_TIMER_STORAGE_KEY);
    if (!raw) {
      return {};
    }

    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return {};
    }

    const source = parsed as Record<string, unknown>;
    if (source.timers && typeof source.timers === 'object' && !Array.isArray(source.timers)) {
      return source.timers as Record<string, Partial<RestTimerState>>;
    }

    // Migrate the original single-timer payload without dropping an active timer.
    return typeof source.dateKey === 'string'
      ? { [source.dateKey]: source as Partial<RestTimerState> }
      : {};
  } catch {
    return {};
  }
}

function normalizeRestTimer(dateKey: string, value?: Partial<RestTimerState>, now = Date.now()): RestTimerState {
  const endsAt = typeof value?.endsAt === 'number' && Number.isFinite(value.endsAt) ? value.endsAt : undefined;
  const remainingSeconds = endsAt
    ? Math.max(0, Math.ceil((endsAt - now) / 1000))
    : typeof value?.remainingSeconds === 'number' && Number.isFinite(value.remainingSeconds)
      ? Math.max(0, Math.floor(value.remainingSeconds))
      : 0;

  return remainingSeconds > 0
    ? { dateKey, remainingSeconds, ...(endsAt && endsAt > now ? { endsAt } : {}) }
    : { dateKey, remainingSeconds: 0 };
}

function loadRestTimer(dateKey: string): RestTimerState {
  return normalizeRestTimer(dateKey, readRestTimerRecords()[dateKey]);
}

function saveRestTimer(timer: RestTimerState): void {
  try {
    const now = Date.now();
    const timers = Object.entries(readRestTimerRecords()).reduce<Record<string, RestTimerState>>(
      (current, [dateKey, storedTimer]) => {
        const normalized = normalizeRestTimer(dateKey, storedTimer, now);
        if (normalized.remainingSeconds > 0) {
          current[dateKey] = normalized;
        }
        return current;
      },
      {},
    );
    const normalizedTimer = normalizeRestTimer(timer.dateKey, timer, now);
    if (normalizedTimer.remainingSeconds > 0) {
      timers[timer.dateKey] = normalizedTimer;
    } else {
      delete timers[timer.dateKey];
    }

    window.localStorage.setItem(
      REST_TIMER_STORAGE_KEY,
      JSON.stringify({ version: 2, timers }),
    );
  } catch {
    // Rest timing is convenience state; workout data remains unaffected.
  }
}

/*
 * Timer countdowns use absolute deadlines. That keeps them accurate when the
 * browser throttles a background tab, while the date-keyed store preserves a
 * live timer when another Logbook date is opened.
 */
function getRestSeconds(timer: RestTimerState, now: number): number {
  if (!timer.endsAt) {
    return timer.remainingSeconds;
  }

  return Math.max(0, Math.ceil((timer.endsAt - now) / 1000));
}

function createSetId(): string {
  return `set-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

function uniqueList(items: string[]): string[] {
  return Array.from(new Set(items));
}

function touchLog(log: WorkoutLog): WorkoutLog {
  const previousUpdatedAt = Date.parse(log.updatedAt);
  const updatedAt = new Date(
    Math.max(Date.now(), Number.isFinite(previousUpdatedAt) ? previousUpdatedAt + 1 : 0),
  ).toISOString();
  return { ...log, updatedAt };
}

function applyExerciseOrder(exercises: Exercise[], orderedIds: string[]): Exercise[] {
  const byId = new Map(exercises.map((exercise) => [exercise.id, exercise]));
  const orderedExercises = orderedIds.map((id) => byId.get(id)).filter(Boolean) as Exercise[];
  const orderedSet = new Set(orderedExercises.map((exercise) => exercise.id));

  return [...orderedExercises, ...exercises.filter((exercise) => !orderedSet.has(exercise.id))];
}

function getProgramExercisesForDate(dateKey: string, program: ProgramByDay): Exercise[] {
  return programExercisesForDate(dateKey, program);
}

/**
 * The exercises a day shows. A day's saved snapshot normally wins, so history
 * keeps the plan it was logged under. From the switch to the weekly calendar,
 * a snapshot saved under a different session (the old daily cycle put another
 * session on that date) is out of date: the day shows its calendar session,
 * plus any old-snapshot exercise that already has logged work so nothing
 * logged disappears. Stored logs are not changed.
 */
export function resolveDayExercises(
  dateKey: string,
  log: WorkoutLog | undefined,
  programExercises: Exercise[],
): Exercise[] {
  const snapshot = log?.exerciseSnapshot;
  if (snapshot === undefined) {
    return programExercises;
  }
  if (dateKey < WEEKLY_SCHEDULE_START || snapshot.length === 0) {
    return snapshot;
  }
  const session = getSessionForDate(dateKey);
  if (snapshot.some((exercise) => exercise.day === session)) {
    // Keep a logged plan, but let an untouched saved plan follow the migrated calendar.
    return dateKey < NEW_SCHEDULE_START || hasRecordedExerciseWork(log!) ? snapshot : programExercises;
  }
  const programIds = new Set(programExercises.map((exercise) => exercise.id));
  const loggedElsewhere = snapshot.filter((exercise) => {
    if (programIds.has(exercise.id)) return false;
    return log!.completed.includes(exercise.id)
      || Boolean(log!.details[exercise.id]?.sets.some((set) => isSetFilled(set)));
  });
  return [...programExercises, ...loggedElsewhere];
}

function createWorkoutId(day: SessionId): string {
  return `${programDaySlug(day)}-custom-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

function countCompleted(exercises: Exercise[], log: WorkoutLog): number {
  const ids = new Set(exercises.map((exercise) => exercise.id));
  return log.completed.filter((id) => ids.has(id)).length;
}

function hasRecordedExerciseWork(log: WorkoutLog): boolean {
  return (
    log.completed.length > 0 ||
    Object.values(log.details).some((detail) => detail.sets.some((set) => isSetFilled(set)))
  );
}

/** A started session that was fully skipped can still be closed. Skip marks stay. */
export function canFinishSession(log: WorkoutLog, exercises: Exercise[]): boolean {
  if (hasRecordedExerciseWork(log)) return true;
  return Boolean(log.startedAt)
    && exercises.length > 0
    && exercises.every((exercise) => log.skipped.includes(exercise.id));
}

function finishedExerciseIds(exercises: Exercise[], log: WorkoutLog): string[] {
  const ids = new Set(exercises.map((exercise) => exercise.id));
  return uniqueList([...log.completed, ...log.skipped].filter((id) => ids.has(id)));
}

/** Enter in a set field jumps to the next field so a set can be logged without reaching for the screen. */
function focusNextSetField(event: ReactKeyboardEvent<HTMLInputElement>) {
  if (event.key !== 'Enter') {
    return;
  }
  event.preventDefault();
  const fields = Array.from(
    event.currentTarget.closest('.set-stack')?.querySelectorAll<HTMLInputElement>('input') ?? [],
  );
  const next = fields[fields.indexOf(event.currentTarget) + 1];
  if (next) {
    next.focus();
  } else {
    event.currentTarget.blur();
  }
}

/** Leave a running countdown alone when the exercise that was just checked has no rest. */
export function restTimerAfterComplete(current: RestTimerState, restSeconds: number, now: number): RestTimerState {
  if (!(restSeconds > 0)) return current;
  return {
    dateKey: current.dateKey,
    remainingSeconds: restSeconds,
    endsAt: now + restSeconds * 1000,
  };
}

function hasTrainingActivity(log: WorkoutLog): boolean {
  return (
    Boolean(log.startedAt) ||
    Boolean(log.finishedAt) ||
    log.completed.length > 0 ||
    log.skipped.length > 0 ||
    Boolean(log.notes.trim()) ||
    Boolean(log.prNote.trim()) ||
    Object.values(log.details).some((detail) => {
      return Boolean(
        detail.legacyNote?.trim() ||
          detail.sets.some((set) => isSetFilled(set)),
      );
    })
  );
}

function hasPlanActivity(log: WorkoutLog): boolean {
  return log.exerciseSnapshot !== undefined || log.supersets.length > 0;
}

export function getDayStatus(dateKey: string, log: WorkoutLog, todayKey: string, exercises = getExercisesForDate(dateKey)): DayStatus {
  const completed = countCompleted(exercises, log);

  // A future day stays "future" until someone actually trains or skips it.
  // Logging ahead of today should read as partial, completed, or skipped.
  if (dateKey > todayKey && completed === 0 && !log.daySkipped && !hasTrainingActivity(log)) {
    return 'future';
  }

  if (log.daySkipped) {
    return 'skipped';
  }

  if (completed === exercises.length && exercises.length > 0) {
    return 'completed';
  }

  if (completed > 0 || hasTrainingActivity(log)) {
    return 'partial';
  }

  return hasPlanActivity(log) || (dateKey === todayKey && exercises.length > 0) ? 'planned' : 'unlogged';
}

function getValidSupersets(exercises: Exercise[], supersets: SupersetPair[]): SupersetPair[] {
  const exerciseIds = new Set(exercises.map((exercise) => exercise.id));
  const usedExerciseIds = new Set<string>();
  const usedPairIds = new Set<string>();

  return supersets.filter((superset) => {
    const [firstId, secondId] = superset.exerciseIds;
    const valid =
      Boolean(superset.id.trim()) &&
      !usedPairIds.has(superset.id) &&
      firstId !== secondId &&
      exerciseIds.has(firstId) &&
      exerciseIds.has(secondId) &&
      !usedExerciseIds.has(firstId) &&
      !usedExerciseIds.has(secondId);

    if (!valid) {
      return false;
    }

    usedPairIds.add(superset.id);
    usedExerciseIds.add(firstId);
    usedExerciseIds.add(secondId);
    return true;
  });
}

function buildExerciseGroups(exercises: Exercise[], supersets: SupersetPair[]): ExerciseGroup[] {
  const byId = new Map(exercises.map((exercise) => [exercise.id, exercise]));
  const supersetByExerciseId = new Map<string, SupersetPair>();
  const used = new Set<string>();
  const groups: ExerciseGroup[] = [];

  supersets.forEach((superset) => {
    const pairExists = superset.exerciseIds.every((id) => byId.has(id));
    if (!pairExists) {
      return;
    }

    superset.exerciseIds.forEach((id) => supersetByExerciseId.set(id, superset));
  });

  exercises.forEach((exercise) => {
    if (used.has(exercise.id)) {
      return;
    }

    const superset = supersetByExerciseId.get(exercise.id);
    if (superset) {
      const pair = exercises.filter((candidate) => superset.exerciseIds.includes(candidate.id));
      if (pair.length === 2 && pair.every((pairedExercise) => !used.has(pairedExercise.id))) {
        pair.forEach((pairedExercise) => used.add(pairedExercise.id));
        groups.push({
          id: superset.id,
          type: 'superset',
          exercises: pair,
          supersetId: superset.id,
        });
        return;
      }
    }

    used.add(exercise.id);
    groups.push({
      id: exercise.id,
      type: 'single',
      exercises: [exercise],
    });
  });

  return groups;
}

const FINISHED_ROW_SETTLE_MS = 400;

function getProgressMeta(exercises: Exercise[], log: WorkoutLog) {
  const completed = countCompleted(exercises, log);
  const skipped = log.skipped.filter((id) => exercises.some((exercise) => exercise.id === id)).length;
  const total = exercises.length;
  const percent = total > 0 ? Math.round((completed / total) * 100) : 0;

  return { completed, skipped, total, percent };
}

function normalizeExerciseName(name: string): string {
  return name
    .toLowerCase()
    .trim()
    .replace(/\s+/g, ' ');
}

function exerciseNamesMatch(leftName: string | undefined, rightName: string): boolean {
  if (!leftName?.trim() || !rightName.trim()) {
    return false;
  }

  return normalizeExerciseName(leftName) === normalizeExerciseName(rightName);
}

function isSetFilled(set: ExerciseSet): boolean {
  return Boolean(
    set.reps.trim()
    || (set.holdSeconds ?? '').trim()
    || (set.weightMode === 'pounds' && set.pounds.trim()),
  );
}

function isExerciseDetailEmpty(detail?: ReturnType<typeof createEmptyExerciseDetail>): boolean {
  if (!detail) {
    return true;
  }

  return !detail.legacyNote?.trim() && detail.sets.every((set) => !isSetFilled(set));
}

function getExerciseKind(exercise: Exercise): ExerciseKind {
  return exercise.kind ?? inferExerciseKind(exercise.name);
}

function formatDuration(totalSeconds: number): string {
  const safeSeconds = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(safeSeconds / 3600);
  const minutes = Math.floor((safeSeconds % 3600) / 60);
  const seconds = safeSeconds % 60;
  return hours > 0
    ? `${hours}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`
    : `${minutes}:${String(seconds).padStart(2, '0')}`;
}

function getSessionDurationSeconds(log: WorkoutLog, now = Date.now()): number {
  if (!log.startedAt) {
    return 0;
  }

  const startedAt = Date.parse(log.startedAt);
  const finishedAt = log.finishedAt ? Date.parse(log.finishedAt) : now;
  if (!Number.isFinite(startedAt) || !Number.isFinite(finishedAt) || finishedAt < startedAt) {
    return 0;
  }

  return Math.floor((finishedAt - startedAt) / 1000);
}

function getExerciseTargetSummary(exercise: Exercise): string {
  const sets = exercise.target.sets ?? 1;
  const rest = exercise.target.restSeconds ?? 0;
  if (getExerciseKind(exercise) === 'stretch') {
    return `${sets} ${sets === 1 ? 'round' : 'rounds'}${rest ? `, ${rest}s reset` : ''}`;
  }

  const repMin = exercise.target.repMin;
  const repMax = exercise.target.repMax;
  const reps = repMin && repMax ? (repMin === repMax ? `${repMin} reps` : `${repMin}–${repMax} reps`) : 'as many good reps as you can';
  const structure = exercise.target.setStructure;
  const note = structure === 'upper-drop' ? 'warm-up, main, heavy, drop'
    : structure === 'legs' ? 'stop 1–2 reps before failure' : '';
  return `${sets} sets of ${reps}${rest ? `, ${rest}s rest` : ''}${note ? ` (${note})` : ''}`;
}

function plannedExerciseDetail(log: WorkoutLog, exercise: Exercise): ExerciseDetail {
  const stored = log.details[exercise.id];
  const sets = stored ? [...stored.sets] : [createEmptyExerciseSet('planned-1')];
  const targetSets = Math.max(1, exercise.target.sets ?? 1);
  while (sets.length < targetSets) sets.push(createEmptyExerciseSet(`planned-${sets.length + 1}`));
  return { ...(stored ?? { exerciseName: exercise.name }), sets };
}

function cloneExercises(exercises: Exercise[]): Exercise[] {
  return exercises.map((exercise) => ({ ...exercise, target: { ...exercise.target } }));
}

function ExtraChip() {
  return <span className="extra-chip">EXTRA</span>;
}

function sameIdOrder(left: Array<{ id: string }> | undefined, right: Array<{ id: string }>): boolean {
  if (!left || left.length !== right.length) {
    return false;
  }

  return left.every((item, index) => item.id === right[index]?.id);
}

export function loadLogsWithCurrentPlan(todayKey: string, program: ProgramByDay): LogsByDate {
  const loadedLogs = loadLogs();

  try {
    if (window.localStorage.getItem(WEEKLY_PLAN_ROLLOUT_STORAGE_KEY)) {
      return loadedLogs;
    }

    const markRollout = () => {
      window.localStorage.setItem(WEEKLY_PLAN_ROLLOUT_STORAGE_KEY, todayKey);
    };

    // A device with no stored logs has nothing to migrate. Writing a log for
    // today anyway would stamp a brand-new install with the current time, and
    // that freshly stamped empty day can beat the real one in the account on
    // the next sign-in. The same is true when other days exist but today was
    // never stored on this device. Mark the rollout done and leave storage untouched.
    const storedToday = loadedLogs[todayKey];
    if (Object.keys(loadedLogs).length === 0 || !storedToday) {
      markRollout();
      return loadedLogs;
    }

    const currentLog = normalizeLog(todayKey, storedToday);
    if (hasTrainingActivity(currentLog) || currentLog.daySkipped) {
      markRollout();
      return loadedLogs;
    }

    const todayExercises = cloneExercises(getProgramExercisesForDate(todayKey, program));
    const validExerciseIds = new Set(todayExercises.map((exercise) => exercise.id));
    const completed = currentLog.completed.filter((id) => validExerciseIds.has(id));
    const skipped = currentLog.skipped.filter((id) => validExerciseIds.has(id));
    const supersets = getValidSupersets(todayExercises, currentLog.supersets);
    const snapshotMatches = sameIdOrder(currentLog.exerciseSnapshot, todayExercises);
    const completedMatches = completed.length === currentLog.completed.length;
    const skippedMatches = skipped.length === currentLog.skipped.length;
    const supersetsMatch = sameIdOrder(currentLog.supersets, supersets)
      && currentLog.supersets.every((pair, index) =>
        pair.exerciseIds[0] === supersets[index]?.exerciseIds[0]
        && pair.exerciseIds[1] === supersets[index]?.exerciseIds[1],
      );

    if (snapshotMatches && completedMatches && skippedMatches && supersetsMatch) {
      markRollout();
      return loadedLogs;
    }

    const migratedLog: WorkoutLog = {
      ...currentLog,
      completed,
      skipped,
      supersets,
      exerciseSnapshot: todayExercises,
      updatedAt: currentLog.updatedAt,
    };

    const migratedLogs = { ...loadedLogs, [todayKey]: migratedLog };
    saveLogs(migratedLogs);
    markRollout();
    return migratedLogs;
  } catch {
    return loadedLogs;
  }
}

export function formatSetSummary(sets: ExerciseSet[], kind: 'stretch' | 'strength' = 'strength'): string {
  const filledSets = sets.filter(isSetFilled);
  if (filledSets.length === 0) {
    return '';
  }

  const summary = filledSets.slice(0, 3).map((set) => {
    const reps = set.reps.trim();
    if (kind === 'stretch') {
      const seconds = (set.holdSeconds ?? '').trim() || reps;
      return seconds ? `${seconds} sec` : 'Done';
    }

    if (set.weightMode === 'pounds' && set.pounds.trim()) {
      return reps ? `${set.pounds.trim()} x ${reps}` : `${set.pounds.trim()} lb`;
    }

    return reps ? `BW x ${reps}` : 'Body weight';
  });

  const remaining = filledSets.length - summary.length;
  return `${summary.join(', ')}${remaining > 0 ? ` +${remaining}` : ''}`;
}

function getSetVolume(set: ExerciseSet): number {
  if ((set.holdSeconds ?? '').trim()) {
    return 0;
  }

  const reps = Number(set.reps);
  const pounds = Number(set.pounds);
  if (!Number.isFinite(reps) || reps <= 0) {
    return 0;
  }

  if (set.weightMode !== 'pounds' || !Number.isFinite(pounds) || pounds <= 0) {
    return 0;
  }

  return pounds * reps;
}

function getSetReps(set: ExerciseSet): number {
  if ((set.holdSeconds ?? '').trim()) {
    return 0;
  }

  const reps = Number(set.reps);
  return Number.isFinite(reps) && reps > 0 ? reps : 0;
}

function getWorkingLogDetails(log: WorkoutLog) {
  const structureById = new Map(log.exerciseSnapshot?.map((exercise) => [exercise.id, exercise.target.setStructure]) ?? []);
  return Object.entries(log.details).map(([id, detail]) => workingSets(detail.sets, structureById.get(id)));
}

function getLogSetCount(log: WorkoutLog): number {
  return getWorkingLogDetails(log).reduce((total, sets) => total + sets.filter(isSetFilled).length, 0);
}

function getLogReps(log: WorkoutLog): number {
  return getWorkingLogDetails(log).reduce((total, sets) => total + sets.reduce((sum, set) => sum + getSetReps(set), 0), 0);
}

function getLogVolume(log: WorkoutLog): number {
  return getWorkingLogDetails(log).reduce((total, sets) => total + sets.reduce((sum, set) => sum + getSetVolume(set), 0), 0);
}

/** Skipped days stay on the calendar as skipped and do not add pounds or reps to the totals. */
export function trainingCreditForLog(log: WorkoutLog): { reps: number; volume: number; prNote: string } {
  if (log.daySkipped) {
    return { reps: 0, volume: 0, prNote: '' };
  }

  return {
    reps: getLogReps(log),
    volume: getLogVolume(log),
    prNote: log.prNote.trim(),
  };
}

function previousDetailOnLog(log: WorkoutLog, exercise: Exercise) {
  const detailById = log.details[exercise.id];
  if (detailById && !isExerciseDetailEmpty(detailById)) {
    return detailById;
  }

  return Object.values(log.details).find((candidate) => {
    return exerciseNamesMatch(candidate.exerciseName, exercise.name) && !isExerciseDetailEmpty(candidate);
  }) ?? null;
}

function volumesForExercise(log: WorkoutLog, exercise: Exercise): number[] {
  const detailById = log.details[exercise.id];
  if (detailById && !isExerciseDetailEmpty(detailById)) {
    return workingSets(detailById.sets, exercise.target.setStructure).map(getSetVolume);
  }

  return Object.values(log.details)
    .filter((detail) => exerciseNamesMatch(detail.exerciseName, exercise.name))
    .flatMap((detail) => workingSets(detail.sets, exercise.target.setStructure).map(getSetVolume));
}

function earlierLogs(dateKey: string, logs: LogsByDate): Array<{ dateKey: string; log: WorkoutLog }> {
  return Object.keys(logs)
    .filter((logDate) => logDate < dateKey)
    .sort((a, b) => b.localeCompare(a))
    .map((previousDate) => ({ dateKey: previousDate, log: normalizeLog(previousDate, logs[previousDate]) }));
}

export function findPreviousExerciseDetail(
  exercise: Exercise,
  dateKey: string,
  logs: LogsByDate,
) {
  for (const previous of earlierLogs(dateKey, logs)) {
    if (previous.log.daySkipped) {
      continue;
    }

    const detail = previousDetailOnLog(previous.log, exercise);
    if (detail) {
      return { dateKey: previous.dateKey, detail };
    }
  }

  return null;
}

export function getExercisePreviousBest(
  exercise: Exercise,
  dateKey: string,
  logs: LogsByDate,
): number {
  return earlierLogs(dateKey, logs).reduce((best, previous) => {
    if (previous.log.daySkipped) {
      return best;
    }

    return volumesForExercise(previous.log, exercise).reduce((max, volume) => Math.max(max, volume), best);
  }, 0);
}

export function buildExerciseHistory(exercises: Exercise[], dateKey: string, logs: LogsByDate) {
  const normalized = earlierLogs(dateKey, logs);
  const previous = new Map<string, { dateKey: string; detail: WorkoutLog['details'][string] } | null>();
  const best = new Map<string, number>();

  for (const exercise of exercises) {
    let found: { dateKey: string; detail: WorkoutLog['details'][string] } | null = null;
    let bestVolume = 0;
    for (const entry of normalized) {
      if (entry.log.daySkipped) {
        continue;
      }

      if (!found) {
        const detail = previousDetailOnLog(entry.log, exercise);
        if (detail) {
          found = { dateKey: entry.dateKey, detail };
        }
      }

      for (const volume of volumesForExercise(entry.log, exercise)) {
        bestVolume = Math.max(bestVolume, volume);
      }
    }

    previous.set(exercise.id, found);
    best.set(exercise.id, bestVolume);
  }

  return { previous, best };
}

/** True when every log from before `dateKey` is the same object as last time. */
export function samePastLogRefs(
  logs: LogsByDate,
  dateKey: string,
  previous: ReadonlyMap<string, WorkoutLog>,
): boolean {
  let count = 0;
  for (const key of Object.keys(logs)) {
    if (key >= dateKey) {
      continue;
    }

    count += 1;
    if (previous.get(key) !== logs[key]) {
      return false;
    }
  }

  return count === previous.size;
}

function isFinishedSession(log: WorkoutLog, exercises: Exercise[]): boolean {
  if (log.daySkipped || exercises.length === 0) {
    return false;
  }

  const progress = getProgressMeta(exercises, log);
  return (
    (Boolean(log.finishedAt) && hasRecordedExerciseWork(log)) ||
    (progress.total > 0 && progress.completed === progress.total)
  );
}

function buildTrainingStats(
  logs: LogsByDate,
  todayKey: string,
  getExercises: GetExercisesForDate,
  volumeOn?: (dateKey: string) => number,
) {
  const recentDates = buildRecentDates(todayKey, 28).reverse();
  const weekDates = buildRecentDates(todayKey, 7).reverse();
  let completedSessions = 0;
  let stretchDays = 0;
  let totalReps = 0;
  let totalVolume = 0;
  const prNotes: Array<{ dateKey: string; note: string }> = [];
  const weeklyTrend = weekDates.map((dateKey) => {
    const log = normalizeLog(dateKey, logs[dateKey]);
    const exercises = getExercises(dateKey);
    const progress = getProgressMeta(exercises, log);
    const credit = trainingCreditForLog(log);
    const volume = volumeOn ? volumeOn(dateKey) : credit.volume;
    const reps = credit.reps;

    if (isFinishedSession(log, exercises)) {
      completedSessions += 1;
    }

    totalReps += reps;
    totalVolume += volume;

    if (!log.daySkipped && exercises.some((exercise) => log.completed.includes(exercise.id) && getExerciseKind(exercise) === 'stretch')) {
      stretchDays += 1;
    }

    if (credit.prNote) {
      prNotes.push({ dateKey, note: credit.prNote });
    }

    return { dateKey, volume, reps, completed: progress.completed, total: progress.total };
  });

  recentDates.slice(0, -7).forEach((dateKey) => {
    const log = normalizeLog(dateKey, logs[dateKey]);
    const exercises = getExercises(dateKey);
    const credit = trainingCreditForLog(log);
    if (isFinishedSession(log, exercises)) {
      completedSessions += 1;
    }
    totalReps += credit.reps;
    totalVolume += volumeOn ? volumeOn(dateKey) : credit.volume;
    if (!log.daySkipped && exercises.some((exercise) => log.completed.includes(exercise.id) && getExerciseKind(exercise) === 'stretch')) {
      stretchDays += 1;
    }
    if (credit.prNote) {
      prNotes.push({ dateKey, note: credit.prNote });
    }
  });

  let streak = 0;
  const streakDates = buildRecentDates(todayKey, 90);
  const todayLog = normalizeLog(todayKey, logs[todayKey]);
  if (!todayLog.daySkipped && !isFinishedSession(todayLog, getExercises(todayKey))) {
    streakDates.shift();
  }

  for (const dateKey of streakDates) {
    const log = normalizeLog(dateKey, logs[dateKey]);
    const exercises = getExercises(dateKey);
    if (isFinishedSession(log, exercises)) {
      streak += 1;
    } else {
      break;
    }
  }

  const weekStart = startOfWeek(parseDateKey(todayKey));
  const weekSessions = Array.from({ length: 7 }, (_, index) => toDateKey(addDays(weekStart, index)))
    .filter((dateKey) => dateKey <= todayKey)
    .filter((dateKey) => {
      const log = normalizeLog(dateKey, logs[dateKey]);
      return isFinishedSession(log, getExercises(dateKey));
    }).length;

  prNotes.sort((left, right) => right.dateKey.localeCompare(left.dateKey));

  return {
    completedSessions,
    prNotes,
    streak,
    stretchDays,
    totalReps,
    totalVolume,
    weekSessions,
    weeklyTrend,
  };
}

function MetricTile({
  icon: Icon,
  label,
  value,
  accent,
}: {
  icon: IconType;
  label: string;
  value: string;
  accent: string;
}) {
  return (
    <article className="metric-tile" style={{ '--metric-accent': accent } as CSSProperties}>
      <div className="metric-icon">
        <Icon aria-hidden="true" />
      </div>
      <div>
        <span>{label}</span>
        <strong>{value}</strong>
      </div>
    </article>
  );
}

function TabButton({
  active,
  icon: Icon,
  label,
  onClick,
}: {
  active: boolean;
  icon: IconType;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      className={`tab-button ${active ? 'active' : ''}`}
      type="button"
      onClick={onClick}
      aria-label={label}
      aria-current={active ? 'page' : undefined}
    >
      <Icon aria-hidden="true" />
      <span>{label}</span>
    </button>
  );
}

function StatusPill({ status }: { status: DayStatus }) {
  return <span className={`status-pill ${status}`}>{STATUS_LABELS[status]}</span>;
}

function SyncStatusIndicator({ sync, compact = false }: { sync: GymSyncController; compact?: boolean }) {
  // A build that shipped a partial Firebase configuration must not read as a
  // deliberate local-only build.
  const effectiveStatus: GymSyncStatus = sync.configured || sync.misconfigured ? sync.status : 'local';
  const Icon = effectiveStatus === 'synced'
    ? Cloud
    : effectiveStatus === 'connecting' || effectiveStatus === 'syncing'
      ? LoaderCircle
      : effectiveStatus === 'offline'
        ? CloudOff
        : effectiveStatus === 'error'
          ? CircleAlert
          : Database;
  const label = SYNC_LABELS[effectiveStatus];
  const accessibleLabel = sync.error ?? (sync.user ? `${label} as ${sync.user.email}` : label);

  return (
    <span
      className={`sync-status ${effectiveStatus} ${compact ? 'compact' : ''}`}
      title={accessibleLabel}
      aria-label={accessibleLabel}
      role="status"
      aria-live="polite"
    >
      <Icon className={effectiveStatus === 'connecting' || effectiveStatus === 'syncing' ? 'spin' : ''} aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
}

function GymLogo() {
  return <img className="gym-logo" src={`${import.meta.env.BASE_URL}favicon.png`} alt="" width="42" height="42" />;
}

function ModeToggle({ mode, onChange }: { mode: TrainingMode; onChange: (mode: TrainingMode) => void }) {
  return (
    <div className="gym-mode-switch" role="group" aria-label="Training mode">
      <button type="button" aria-pressed={mode === 'gym'} onClick={() => onChange('gym')}>Gym</button>
      <button type="button" aria-pressed={mode === 'home'} onClick={() => onChange('home')}>Home</button>
    </div>
  );
}

function AppHeader({
  activeTab,
  sync,
  theme,
  mode,
  onModeChange,
  onNavigate,
  onThemeToggle,
}: {
  activeTab: TabId;
  sync: GymSyncController;
  theme: ThemeMode;
  mode: TrainingMode;
  onModeChange: (mode: TrainingMode) => void;
  onNavigate: (tab: TabId) => void;
  onThemeToggle: () => void;
}) {
  return (
    <header className="app-header">
      <div className="brand-cluster">
        <a
          className="brand-link"
          href="#logbook"
          aria-label="Gym logbook view"
          onClick={(event) => {
            event.preventDefault();
            onNavigate('logbook');
          }}
        >
          <GymLogo />
          <span>
            <strong>Gym</strong>
          </span>
        </a>
        <ModeToggle mode={mode} onChange={onModeChange} />
      </div>

      <nav className="desktop-nav" aria-label="Gym views">
        {TABS.map((tab) => (
          <TabButton
            key={tab.id}
            active={activeTab === tab.id}
            icon={tab.icon}
            label={tab.label}
            onClick={() => onNavigate(tab.id)}
          />
        ))}
      </nav>

      <div className="header-tools">
        {sync.user && <SyncStatusIndicator sync={sync} compact />}
        <button
          className={`settings-shortcut ${activeTab === 'settings' ? 'active' : ''}`}
          type="button"
          onClick={() => onNavigate('settings')}
          aria-label="Open Gym settings"
          aria-current={activeTab === 'settings' ? 'page' : undefined}
        >
          <Settings aria-hidden="true" />
        </button>
        <button
          className="theme-toggle"
          type="button"
          onClick={onThemeToggle}
          aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
        >
          {theme === 'dark' ? <Sun aria-hidden="true" /> : <Moon aria-hidden="true" />}
        </button>
      </div>
    </header>
  );
}

function WorkoutBlockHeading({
  exercise,
  className = 'workout-block-heading',
}: {
  exercise: { workoutLabel?: string; blockOrder?: number; workoutBlock?: 1 | 2 };
  className?: string;
}) {
  const stretch = isStretchSectionLabel(exercise.workoutLabel);
  const order = getWorkoutSectionOrder(exercise);
  return (
    <div className={`${className}${stretch ? ' morning-block' : ''}`}>
      <span>{stretch || order === 1 ? 'First' : 'Then'}</span>
      <strong>{stretch && <Sun aria-hidden="true" />}{sessionDisplayLabel(exercise.workoutLabel ?? '')}</strong>
      {stretch && <small>One round, then the lifts top to bottom.</small>}
    </div>
  );
}

interface CycleDay {
  dateKey: string;
  session: string;
  weekday: string;
  status: DayStatus;
  progress: ReturnType<typeof getProgressMeta>;
  volume: number;
}

/** The training days of the current program cycle containing dateKey. */
export function buildCycleDays(
  dateKey: string,
  logs: LogsByDate,
  todayKey: string,
  getExercises: GetExercisesForDate,
): CycleDay[] {
  const rotation = dateKey >= WEEKLY_FIVE_DAY_START ? SESSION_IDS
    : dateKey >= NEW_SCHEDULE_START ? [BRIDGE_SESSION]
      : dateKey >= SPLIT_SCHEDULE_START ? ['Upper A']
        : LEGACY_CYCLE_SESSION_IDS;
  const previousDay = (key: string) => toDateKey(addDays(parseDateKey(key), -1));
  const nextDay = (key: string) => toDateKey(addDays(parseDateKey(key), 1));
  // Walk back over training days to the first session of this schedule.
  let start = dateKey;
  for (let step = 0; step < 14 && getSessionForDate(start) !== rotation[0]; step += 1) {
    let previous = previousDay(start);
    while (isScheduleRestDay(previous)) {
      previous = previousDay(previous);
    }
    const scheduleStart = dateKey >= WEEKLY_FIVE_DAY_START ? WEEKLY_FIVE_DAY_START
      : dateKey >= NEW_SCHEDULE_START ? NEW_SCHEDULE_START : dateKey >= SPLIT_SCHEDULE_START ? SPLIT_SCHEDULE_START : WEEKLY_SCHEDULE_START;
    if (dateKey >= scheduleStart && previous < scheduleStart) {
      break;
    }
    start = previous;
  }
  const keys: string[] = [];
  for (let key = start; keys.length < rotation.length; key = nextDay(key)) {
    if (dateKey < SPLIT_SCHEDULE_START && key >= SPLIT_SCHEDULE_START) break;
    if (!isScheduleRestDay(key)) {
      keys.push(key);
    }
  }
  return keys.map((key) => {
    const dayExercises = getExercises(key);
    const dayLog = normalizeLog(key, logs[key]);
    return {
      dateKey: key,
      session: getSessionForDate(key),
      weekday: parseDateKey(key).toLocaleDateString('en-US', { weekday: 'narrow' }),
      status: getDayStatus(key, dayLog, todayKey, dayExercises),
      progress: getProgressMeta(dayExercises, dayLog),
      volume: getLogVolume(dayLog),
    };
  });
}

export function WorkoutPanel({
  dateKey,
  exercises,
  log,
  logs,
  preferences,
  todayKey,
  getExercises,
  onReorder,
  onRename,
  canRenameTemplate,
  onUpdate,
  onClear,
  onSwap,
  onOpenExerciseGuide,
  layout = DEFAULT_LAYOUT,
  editingLayout = false,
  onLayoutChange,
  onSelectDate,
  onToggleView,
  library = [],
}: {
  dateKey: string;
  exercises: Exercise[];
  log: WorkoutLog;
  logs: LogsByDate;
  preferences: Preferences;
  todayKey: string;
  getExercises: GetExercisesForDate;
  onReorder: (exerciseIds: string[]) => void;
  onRename: (exerciseId: string, name: string, scope: 'date' | 'template') => void;
  canRenameTemplate: (exerciseId: string) => boolean;
  onUpdate: (updater: (log: WorkoutLog) => WorkoutLog) => void;
  onClear: () => void;
  onSwap?: (exercise: Exercise, alternative: Exercise) => void;
  onOpenExerciseGuide?: (name: string) => void;
  layout?: BoardLayout;
  editingLayout?: boolean;
  onLayoutChange?: (layout: BoardLayout) => void;
  onSelectDate?: (dateKey: string) => void;
  onToggleView?: () => void;
  library?: FreeExerciseRecord[];
}) {
  const [firstSupersetId, setFirstSupersetId] = useState(exercises[0]?.id ?? '');
  const [secondSupersetId, setSecondSupersetId] = useState(exercises[1]?.id ?? '');
  const [menuOpen, setMenuOpen] = useState(false);
  const [sheetExerciseId, setSheetExerciseId] = useState<string | null>(null);
  const [supersetToolsOpen, setSupersetToolsOpen] = useState(false);
  const [reorderMode, setReorderMode] = useState(false);
  const [collapsedExerciseIds, setCollapsedExerciseIds] = useState<string[]>(() => finishedExerciseIds(exercises, log));
  const [settledFinishedIds, setSettledFinishedIds] = useState<string[]>(() => finishedExerciseIds(exercises, log));
  const [trackedDateKey, setTrackedDateKey] = useState(dateKey);
  if (trackedDateKey !== dateKey) {
    const finishedIds = finishedExerciseIds(exercises, log);
    setTrackedDateKey(dateKey);
    setSettledFinishedIds(finishedIds);
    setCollapsedExerciseIds(finishedIds);
  }
  const [editingExerciseId, setEditingExerciseId] = useState<string | null>(null);
  const [exerciseNameDraft, setExerciseNameDraft] = useState('');
  const [clockNow, setClockNow] = useState(() => Date.now());
  const [restTimer, setRestTimer] = useState<RestTimerState>(() => loadRestTimer(dateKey));
  const restSeconds = getRestSeconds(restTimer, clockNow);
  const restRunning = Boolean(restTimer.endsAt && restSeconds > 0);
  const [restTotal, setRestTotal] = useState(() => Math.max(preferences.defaultRestSeconds, getRestSeconds(restTimer, Date.now())));
  const checklistMode = preferences.logbookView === 'checklist';
  const exerciseSignature = exercises.map((exercise) => `${exercise.id}:${exercise.name}`).join('|');
  const finishedExerciseSignature = [...new Set([...log.completed, ...log.skipped])].sort().join('|');
  const progress = getProgressMeta(exercises, log);
  const status = getDayStatus(dateKey, log, todayKey, exercises);
  const activeSupersets = getValidSupersets(exercises, log.supersets);
  const supersetSignature = activeSupersets
    .map((superset) => `${superset.id}:${superset.exerciseIds.join('+')}`)
    .join('|');
  const supersetExerciseCount = activeSupersets.length * 2;
  const loggedSets = getLogSetCount(log);
  const sessionVolume = getLogVolume(log);
  const canFinish = canFinishSession(log, exercises);
  const hasSavedLog = hasTrainingActivity(log) || hasPlanActivity(log);
  const sessionActive = Boolean(log.startedAt && !log.finishedAt);
  const sessionFinished = Boolean(log.finishedAt);
  const sessionLogged = !log.startedAt && !log.finishedAt && progress.total > 0 && progress.completed === progress.total;
  const sessionDurationSeconds = getSessionDurationSeconds(log, clockNow);
  const pairedIds = new Set(activeSupersets.flatMap((pair) => pair.exerciseIds));
  const unpairedExercises = exercises.filter((exercise) => !pairedIds.has(exercise.id));
  const groups = buildExerciseGroups(
    orderExercisesForSession(exercises, new Set(settledFinishedIds)),
    activeSupersets,
  );
  const pastLogRefs = useRef<Map<string, WorkoutLog>>(new Map());
  const historyRevision = useRef(0);
  if (!samePastLogRefs(logs, dateKey, pastLogRefs.current)) {
    const nextPast = new Map<string, WorkoutLog>();
    for (const key of Object.keys(logs)) {
      if (key < dateKey) {
        nextPast.set(key, logs[key]);
      }
    }
    pastLogRefs.current = nextPast;
    historyRevision.current += 1;
  }
  const historyToken = historyRevision.current;
  // A keystroke replaces today's log object and leaves earlier days in place.
  const exerciseHistory = useMemo(
    () => buildExerciseHistory(exercises, dateKey, logs),
    [dateKey, exerciseSignature, historyToken],
  );
  const previousByExerciseId = exerciseHistory.previous;
  const previousBestByExerciseId = exerciseHistory.best;
  const hasPreviousWorkout = exercises.some((exercise) => Boolean(previousByExerciseId.get(exercise.id)));
  const guideByExerciseId = useMemo(() => {
    const map = new Map<string, ExerciseGuide>();
    exercises.forEach((exercise) => {
      map.set(
        exercise.id,
        resolvePersonalExerciseGuide(exercise.name, library, getExerciseKind(exercise) === 'stretch' ? 'stretch' : 'strength'),
      );
    });
    return map;
  }, [exerciseSignature, library]);
  const sheetHistory = useSheetHistory(sheetExerciseId !== null, () => setSheetExerciseId(null));
  const openSheet = (exerciseId: string) => {
    setSheetExerciseId(exerciseId);
  };
  const closeSheet = sheetHistory.close;

  useEffect(() => {
    const available = exercises.filter((exercise) => !pairedIds.has(exercise.id));
    setFirstSupersetId(available[0]?.id ?? '');
    setSecondSupersetId(available[1]?.id ?? '');
  }, [dateKey, exerciseSignature, supersetSignature]);

  useEffect(() => {
    setEditingExerciseId(null);
    setExerciseNameDraft('');
    setSupersetToolsOpen(false);
    setReorderMode(false);
  }, [dateKey, exerciseSignature]);

  useEffect(() => {
    const finishedIds = finishedExerciseIds(exercises, log);
    const previouslySettled = new Set(settledFinishedIds);
    const timer = window.setTimeout(() => {
      setSettledFinishedIds(finishedIds);
      setCollapsedExerciseIds((current) => {
        const finished = new Set(finishedIds);
        const newlyFinished = finishedIds.filter((id) => !previouslySettled.has(id));
        return uniqueList([
          ...current.filter((id) => {
            if (!exercises.some((exercise) => exercise.id === id)) {
              return false;
            }

            // Unchecking opens that row again. A row the user already expanded stays open.
            return !(previouslySettled.has(id) && !finished.has(id));
          }),
          ...newlyFinished,
        ]);
      });
    }, FINISHED_ROW_SETTLE_MS);
    return () => window.clearTimeout(timer);
  }, [exerciseSignature, finishedExerciseSignature]);

  useEffect(() => {
    setRestTimer(loadRestTimer(dateKey));
  }, [dateKey]);

  useEffect(() => {
    saveRestTimer(restTimer);
  }, [restTimer]);

  useEffect(() => {
    if (restTimer.endsAt && restTimer.endsAt <= clockNow) {
      setRestTimer({ dateKey, remainingSeconds: 0 });
    }
  }, [clockNow, dateKey, restTimer.endsAt]);

  useEffect(() => {
    setClockNow(Date.now());
    if (!sessionActive && !restTimer.endsAt) {
      return undefined;
    }

    const timer = window.setInterval(() => setClockNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [dateKey, restTimer.endsAt, sessionActive]);

  const canAddSuperset =
    firstSupersetId &&
    secondSupersetId &&
    firstSupersetId !== secondSupersetId &&
    !pairedIds.has(firstSupersetId) &&
    !pairedIds.has(secondSupersetId);

  const getExerciseName = (exerciseId: string) => exercises.find((exercise) => exercise.id === exerciseId)?.name ?? '';

  const beginRenameExercise = (exercise: Exercise) => {
    setEditingExerciseId(exercise.id);
    setExerciseNameDraft(exercise.name);
  };

  const saveExerciseName = (exerciseId: string, scope: 'date' | 'template') => {
    const nextName = exerciseNameDraft.trim();
    if (!nextName) {
      return;
    }

    onRename(exerciseId, nextName, scope);
    setEditingExerciseId(null);
    setExerciseNameDraft('');
  };

  const toggleComplete = (exerciseId: string) => {
    const wasCompleted = log.completed.includes(exerciseId);
    const exercise = exercises.find((candidate) => candidate.id === exerciseId);
    if (!wasCompleted && exercise && !checklistMode) {
      const nextRestSeconds = exercise.target.restSeconds ?? preferences.defaultRestSeconds;
      setRestTotal(nextRestSeconds);
      setRestTimer((current) => restTimerAfterComplete(current, nextRestSeconds, Date.now()));
    }

    onUpdate((current) => {
      const completed = current.completed.includes(exerciseId)
        ? current.completed.filter((id) => id !== exerciseId)
        : uniqueList([...current.completed, exerciseId]);

      return touchLog({
        ...current,
        completed,
        skipped: current.skipped.filter((id) => id !== exerciseId),
        daySkipped: false,
      });
    });
  };

  const useLastSets = (exerciseId: string) => {
    const previous = previousByExerciseId.get(exerciseId);
    if (!previous) {
      return;
    }

    onUpdate((current) => {
      const currentDetail = current.details[exerciseId] ?? createEmptyExerciseDetail();
      if (!isExerciseDetailEmpty(currentDetail)) {
        return current;
      }

      return touchLog({
        ...current,
        details: {
          ...current.details,
          [exerciseId]: {
            ...currentDetail,
            exerciseName: getExerciseName(exerciseId),
            sets: previous.detail.sets.map((set) => ({
              ...set,
              id: createSetId(),
            })),
          },
        },
        daySkipped: false,
      });
    });
  };

  /** One tap on an empty set's number fills it and starts the rest timer. */
  const quickLogSet = (exercise: Exercise, setIndex: number, isStretch: boolean) => {
    const detail = plannedExerciseDetail(log, exercise);
    const set = detail.sets[setIndex];
    if (!set || isSetFilled(set)) {
      return;
    }
    const values = quickSetValues(
      detail.sets,
      setIndex,
      previousByExerciseId.get(exercise.id)?.detail.sets ?? [],
      exercise.target.repMax ?? exercise.target.repMin,
      isStretch,
    );
    if (!values) {
      return;
    }
    updateExerciseSet(exercise.id, set.id, values);
    if (!checklistMode) {
      const nextRestSeconds = exercise.target.restSeconds ?? preferences.defaultRestSeconds;
      setRestTotal(nextRestSeconds);
      setRestTimer((current) => restTimerAfterComplete(current, nextRestSeconds, Date.now()));
    }
    navigator.vibrate?.(12);
  };

  const toggleSkip = (exerciseId: string) => {
    onUpdate((current) => {
      const skipped = current.skipped.includes(exerciseId)
        ? current.skipped.filter((id) => id !== exerciseId)
        : uniqueList([...current.skipped, exerciseId]);

      return touchLog({
        ...current,
        skipped,
        completed: current.completed.filter((id) => id !== exerciseId),
        daySkipped: false,
      });
    });
  };

  const updateExerciseSet = (exerciseId: string, setId: string, setPatch: Partial<ExerciseSet>) => {
    onUpdate((current) => {
      const exercise = exercises.find((candidate) => candidate.id === exerciseId);
      const currentDetail = exercise ? plannedExerciseDetail(current, exercise) : current.details[exerciseId] ?? createEmptyExerciseDetail();
      const nextSets = currentDetail.sets.map((set) => {
        if (set.id !== setId) {
          return set;
        }

        const nextSet: ExerciseSet = {
          ...set,
          ...setPatch,
        };

        return {
          ...nextSet,
          pounds: nextSet.weightMode === 'bodyweight' ? '' : nextSet.pounds,
        };
      });

      return touchLog({
        ...current,
        details: {
          ...current.details,
          [exerciseId]: {
            ...currentDetail,
            exerciseName: getExerciseName(exerciseId),
            sets: nextSets,
          },
        },
        daySkipped: false,
      });
    });
  };

  const addExerciseSet = (exerciseId: string) => {
    onUpdate((current) => {
      const exercise = exercises.find((candidate) => candidate.id === exerciseId);
      const currentDetail = exercise ? plannedExerciseDetail(current, exercise) : current.details[exerciseId] ?? createEmptyExerciseDetail();
      const previousSet = currentDetail.sets[currentDetail.sets.length - 1];
      const nextSet = {
        ...createEmptyExerciseSet(createSetId()),
        weightMode: previousSet?.weightMode ?? 'bodyweight',
        pounds: previousSet?.weightMode === 'pounds' ? previousSet.pounds : '',
      };

      return touchLog({
        ...current,
        details: {
          ...current.details,
          [exerciseId]: {
            ...currentDetail,
            exerciseName: getExerciseName(exerciseId),
            sets: [...currentDetail.sets, nextSet],
          },
        },
        daySkipped: false,
      });
    });
  };

  const removeExerciseSet = (exerciseId: string, setId: string) => {
    onUpdate((current) => {
      const exercise = exercises.find((candidate) => candidate.id === exerciseId);
      const currentDetail = exercise ? plannedExerciseDetail(current, exercise) : current.details[exerciseId] ?? createEmptyExerciseDetail();
      const index = currentDetail.sets.findIndex((set) => set.id === setId);
      if (index < 0) return current;
      const targetSets = Math.max(1, exercise?.target.sets ?? 1);
      const sets = index < targetSets
        ? currentDetail.sets.map((set, setIndex) => setIndex === index ? createEmptyExerciseSet(set.id) : set)
        : currentDetail.sets.filter((set) => set.id !== setId);
      return touchLog({
        ...current,
        details: {
          ...current.details,
          [exerciseId]: {
            ...currentDetail,
            exerciseName: getExerciseName(exerciseId),
            sets,
          },
        },
        daySkipped: false,
      });
    });
  };

  const displayedExerciseIds = (list: Exercise[]) =>
    buildExerciseGroups(orderExercisesForSession(list, new Set(settledFinishedIds)), activeSupersets)
      .flatMap((group) => group.exercises.map((exercise) => exercise.id));

  const reorderGroups = (nextGroups: ExerciseGroup[]) => {
    const nextIds = displayedExerciseIds(nextGroups.flatMap((group) => group.exercises));
    const currentIds = groups.flatMap((group) => group.exercises.map((exercise) => exercise.id));
    if (nextIds.join('|') === currentIds.join('|')) {
      return;
    }

    onReorder(nextIds);
  };

  const canMoveGroup = (index: number, direction: -1 | 1) => {
    const nextIndex = index + direction;
    if (nextIndex < 0 || nextIndex >= groups.length) {
      return false;
    }

    const nextGroups = [...groups];
    [nextGroups[index], nextGroups[nextIndex]] = [nextGroups[nextIndex], nextGroups[index]];
    const nextIds = displayedExerciseIds(nextGroups.flatMap((group) => group.exercises));
    const currentIds = groups.flatMap((group) => group.exercises.map((exercise) => exercise.id));
    return nextIds.join('|') !== currentIds.join('|');
  };

  const moveGroup = (groupId: string, direction: -1 | 1) => {
    const currentIndex = groups.findIndex((group) => group.id === groupId);
    const nextIndex = currentIndex + direction;
    if (currentIndex < 0 || nextIndex < 0 || nextIndex >= groups.length) {
      return;
    }

    const nextGroups = [...groups];
    [nextGroups[currentIndex], nextGroups[nextIndex]] = [nextGroups[nextIndex], nextGroups[currentIndex]];
    reorderGroups(nextGroups);
  };

  const groupSort = useSortable(groups.map((group) => group.id), (groupId, toIndex) => {
    const fromIndex = groups.findIndex((group) => group.id === groupId);
    if (fromIndex < 0 || fromIndex === toIndex) {
      return;
    }
    const nextGroups = [...groups];
    const [movedGroup] = nextGroups.splice(fromIndex, 1);
    nextGroups.splice(toIndex, 0, movedGroup);
    reorderGroups(nextGroups);
  });

  const addSuperset = () => {
    if (!canAddSuperset) {
      return;
    }

    onUpdate((current) =>
      touchLog({
        ...current,
        supersets: [
          ...current.supersets,
          {
            id: `${firstSupersetId}-${secondSupersetId}-${Date.now()}`,
            exerciseIds: [firstSupersetId, secondSupersetId],
          },
        ],
        daySkipped: false,
      }),
    );
  };

  const removeSuperset = (supersetId: string) => {
    onUpdate((current) =>
      touchLog({
        ...current,
        supersets: current.supersets.filter((superset) => superset.id !== supersetId),
      }),
    );
  };

  const startSession = () => {
    if (exercises.length === 0) {
      return;
    }

    const startedAt = new Date().toISOString();
    onUpdate((current) => {
      const details = { ...current.details };

      exercises.forEach((exercise) => {
        if (!isExerciseDetailEmpty(details[exercise.id])) {
          return;
        }

        const targetSets = Math.max(1, exercise.target.sets ?? 1);
        details[exercise.id] = {
          ...createEmptyExerciseDetail(),
          exerciseName: exercise.name,
          sets: Array.from({ length: targetSets }, (_, index) => createEmptyExerciseSet(`set-${index + 1}`)),
        };
      });

      return touchLog({
        ...current,
        startedAt: current.startedAt ?? startedAt,
        finishedAt: undefined,
        exerciseSnapshot: current.exerciseSnapshot ?? cloneExercises(exercises),
        details,
        skipped: current.daySkipped ? [] : current.skipped,
        daySkipped: false,
      });
    });
  };

  const finishSession = () => {
    if (!canFinish) {
      return;
    }

    const finishedAt = new Date().toISOString();
    onUpdate((current) =>
      touchLog({
        ...current,
        startedAt: current.startedAt ?? finishedAt,
        finishedAt,
        exerciseSnapshot: current.exerciseSnapshot ?? cloneExercises(exercises),
        daySkipped: false,
      }),
    );
    setRestTimer({ dateKey, remainingSeconds: 0 });
  };

  const reopenSession = () => {
    const reopenedAt = Date.now();
    onUpdate((current) => {
      const previousStart = current.startedAt ? Date.parse(current.startedAt) : NaN;
      const previousFinish = current.finishedAt ? Date.parse(current.finishedAt) : NaN;
      const elapsedBeforeClose = Number.isFinite(previousStart) && Number.isFinite(previousFinish)
        ? Math.max(0, previousFinish - previousStart)
        : 0;

      return touchLog({
        ...current,
        startedAt: new Date(reopenedAt - elapsedBeforeClose).toISOString(),
        finishedAt: undefined,
        daySkipped: false,
      });
    });
  };

  const usePreviousWorkout = () => {
    onUpdate((current) => {
      const details = { ...current.details };

      exercises.forEach((exercise) => {
        const previous = previousByExerciseId.get(exercise.id);
        if (!previous || !isExerciseDetailEmpty(details[exercise.id])) {
          return;
        }

        details[exercise.id] = {
          ...previous.detail,
          exerciseName: exercise.name,
          sets: previous.detail.sets.map((set) => ({ ...set, id: createSetId() })),
        };
      });

      return touchLog({ ...current, details, daySkipped: false });
    });
  };

  const setRestPreset = (seconds: number) => {
    if (seconds > 0) {
      setRestTotal(seconds);
    }
    setRestTimer({
      dateKey,
      remainingSeconds: seconds,
      ...(seconds > 0 ? { endsAt: Date.now() + seconds * 1000 } : {}),
    });
  };

  const completeAll = () => {
    if (exercises.length === 0) {
      return;
    }

    const completedAt = new Date().toISOString();
    setCollapsedExerciseIds(exercises.map((exercise) => exercise.id));
    onUpdate((current) =>
      touchLog({
        ...current,
        completed: exercises.map((exercise) => exercise.id),
        skipped: [],
        startedAt: current.startedAt ?? completedAt,
        finishedAt: current.finishedAt ?? completedAt,
        exerciseSnapshot: current.exerciseSnapshot ?? cloneExercises(exercises),
        daySkipped: false,
      }),
    );
    setRestTimer({ dateKey, remainingSeconds: 0 });
  };

  const skipDay = () => {
    onUpdate((current) =>
      touchLog({
        ...current,
        completed: [],
        skipped: exercises.map((exercise) => exercise.id),
        daySkipped: true,
        startedAt: undefined,
        finishedAt: undefined,
      }),
    );
    setRestTimer({ dateKey, remainingSeconds: 0 });
  };

  const kindLabel = (exercise: Exercise) => (getExerciseKind(exercise) === 'stretch' ? 'stretch' : 'strength');
  const sheetExercise = sheetExerciseId ? exercises.find((exercise) => exercise.id === sheetExerciseId) ?? null : null;
  const headline = isScheduleRestDay(dateKey) && exercises.length === 0
    ? 'Rest day'
    : log.daySkipped
      ? 'Day skipped'
    : sessionFinished
      ? 'Session finished'
      : sessionActive
        ? 'Session live'
        : sessionLogged
          ? 'Workout logged'
          : progress.completed > 0
            ? 'In progress'
            : 'Ready to start';
  const restFraction = restTotal > 0 ? Math.min(1, restSeconds / restTotal) : 0;
  const cycle = buildCycleDays(dateKey, logs, todayKey, getExercises);
  const recentEntries = Object.values(logs)
    .filter((entry) => hasTrainingActivity(entry) || hasPlanActivity(entry))
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 6);

  const primaryAction = checklistMode || (isScheduleRestDay(dateKey) && exercises.length === 0) ? null : sessionActive ? (
    <button
      className="icon-text-button primary session-primary-action"
      type="button"
      onClick={finishSession}
      disabled={!canFinish}
      title={!canFinish ? 'Log at least one exercise before finishing' : undefined}
    >
      <Square aria-hidden="true" />
      <span>Finish</span>
    </button>
  ) : sessionFinished ? (
    <button className="icon-text-button session-primary-action" type="button" onClick={reopenSession}>
      <Play aria-hidden="true" />
      <span>Reopen</span>
    </button>
  ) : !log.startedAt && !sessionLogged && !log.daySkipped ? (
    <button
      className="icon-text-button primary session-primary-action"
      type="button"
      onClick={startSession}
      disabled={exercises.length === 0}
    >
      <Play aria-hidden="true" />
      <span>Start workout</span>
    </button>
  ) : null;

  const sessionBlock = (
    <div className={`session-hero ${status}`}>
      <ProgressRing
        percent={progress.percent}
        size={96}
        label={`${progress.completed} of ${progress.total} exercises done, ${progress.skipped} skipped`}
      >
        <strong>{progress.completed}<small>/{progress.total}</small></strong>
        <span>done</span>
      </ProgressRing>
      <div className="session-hero-copy">
        <p className="eyebrow" data-tip={PROGRAM_NOTES}>
          {getSessionForDate(dateKey)} <StatusPill status={status} />
        </p>
        <h2>{headline}</h2>
        {!checklistMode && (
          <div className="hero-stats">
            <span data-tip="Sets logged"><b>{loggedSets}</b> sets</span>
            <span data-tip="Pounds x reps, all sets"><b>{sessionVolume.toLocaleString()}</b> lb</span>
            {log.startedAt && <span data-tip="Time in session"><b>{formatDuration(sessionDurationSeconds)}</b></span>}
          </div>
        )}
      </div>
      <div className="hero-actions">
        {primaryAction}
        <button
          className="icon-only-button"
          type="button"
          aria-label="More workout actions"
          aria-haspopup="dialog"
          onClick={() => setMenuOpen(true)}
        >
          <Ellipsis aria-hidden="true" />
        </button>
      </div>
    </div>
  );

  const cycleBlock = (
    <div className="cycle-card">
      <div className="block-title">
        <CalendarRange aria-hidden="true" />
        <h3>Training cycle</h3>
      </div>
      <div className="cycle-strip" role="group" aria-label="Days in this cycle">
        {cycle.map((day) => (
          <button
            key={day.dateKey}
            type="button"
            className={`cycle-day ${day.status} ${day.dateKey === dateKey ? 'selected' : ''} ${day.dateKey === todayKey ? 'today' : ''}`}
            aria-pressed={day.dateKey === dateKey}
            aria-label={`${formatDateLabel(day.dateKey)}, ${day.session}, ${STATUS_LABELS[day.status]}`}
            data-tip={`${formatShortDate(day.dateKey)}, ${day.progress.completed}/${day.progress.total} done${day.volume ? `, ${day.volume.toLocaleString()} lb` : ''}`}
            onClick={() => onSelectDate?.(day.dateKey)}
          >
            <span className="cycle-weekday">{day.weekday}</span>
            <MiniRing percent={day.progress.percent} />
            <span className="cycle-session">{day.session.replace(' ', ' ')}</span>
          </button>
        ))}
      </div>
    </div>
  );

  const timerBlock = checklistMode ? null : (
    <div className={`rest-card ${restSeconds > 0 ? 'active' : ''} ${restRunning ? 'running' : ''}`}>
      <ProgressRing percent={Math.round(restFraction * 100)} size={68} stroke={7} tone="rest" label={`Rest ${formatDuration(restSeconds)}`}>
        <strong className="rest-readout-value">{formatDuration(restSeconds)}</strong>
      </ProgressRing>
      <div className="rest-card-body">
        <span className="block-kicker"><Timer aria-hidden="true" /> Rest timer</span>
        <div className="rest-presets" aria-label="Rest timer presets">
          {[60, 90, 120, 180].map((seconds) => (
            <button
              key={seconds}
              type="button"
              className={restTotal === seconds && restSeconds > 0 ? 'active' : ''}
              onClick={() => setRestPreset(seconds)}
            >
              {seconds < 120 ? `${seconds}s` : `${seconds / 60}m`}
            </button>
          ))}
        </div>
      </div>
      <div className="rest-card-actions">
        <button
          className="icon-only-button"
          type="button"
          onClick={() => {
            if (restRunning) {
              setRestTimer({ dateKey, remainingSeconds: restSeconds });
            } else if (restSeconds > 0) {
              setRestTimer({ dateKey, remainingSeconds: restSeconds, endsAt: Date.now() + restSeconds * 1000 });
            } else {
              setRestPreset(preferences.defaultRestSeconds);
            }
          }}
          aria-label={restRunning ? 'Pause rest timer' : 'Start rest timer'}
        >
          {restRunning ? <Pause aria-hidden="true" /> : <Play aria-hidden="true" />}
        </button>
        <button
          className="icon-only-button"
          type="button"
          onClick={() => setRestTimer({ dateKey, remainingSeconds: 0 })}
          aria-label="Reset rest timer"
          disabled={restSeconds === 0}
        >
          <RotateCcw aria-hidden="true" />
        </button>
      </div>
    </div>
  );

  const exercisesBlock = (
    <div className="exercise-block">
      {reorderMode && (
        <div className="reorder-banner" role="status">
          <GripVertical aria-hidden="true" />
          <span>Drag the handles to reorder</span>
          <button className="icon-text-button compact primary" type="button" onClick={() => setReorderMode(false)}>
            <Check aria-hidden="true" />
            <span>Done</span>
          </button>
        </div>
      )}

      {supersetToolsOpen && (
        <section className="superset-builder open" aria-label="Create a superset">
          <div className="superset-builder-heading">
            <div className="section-title">
              <Link2 aria-hidden="true" />
              <h3>Pair a superset</h3>
            </div>
            <button
              className="icon-only-button small"
              type="button"
              aria-label="Close superset tools"
              onClick={() => setSupersetToolsOpen(false)}
            >
              <X aria-hidden="true" />
            </button>
          </div>
          <div className="superset-controls">
            <select
              value={firstSupersetId}
              aria-label="First exercise in superset"
              onChange={(event) => {
                const nextFirstId = event.target.value;
                setFirstSupersetId(nextFirstId);
                if (secondSupersetId === nextFirstId) {
                  setSecondSupersetId(unpairedExercises.find((exercise) => exercise.id !== nextFirstId)?.id ?? '');
                }
              }}
              disabled={unpairedExercises.length < 2}
            >
              {unpairedExercises.map((exercise) => (
                <option key={exercise.id} value={exercise.id}>
                  {exercise.name}
                </option>
              ))}
            </select>
            <select
              value={secondSupersetId}
              aria-label="Second exercise in superset"
              onChange={(event) => setSecondSupersetId(event.target.value)}
              disabled={unpairedExercises.length < 2}
            >
              {unpairedExercises
                .filter((exercise) => exercise.id !== firstSupersetId)
                .map((exercise) => (
                  <option key={exercise.id} value={exercise.id}>
                    {exercise.name}
                  </option>
                ))}
            </select>
            <button className="icon-text-button compact primary" type="button" onClick={addSuperset} disabled={!canAddSuperset}>
              <Plus aria-hidden="true" />
              <span>Pair</span>
            </button>
          </div>
        </section>
      )}

      <div className="exercise-stack">
        {groups.map((group, groupIndex) => {
          const groupLabel =
            group.type === 'superset'
              ? `superset with ${group.exercises.map((exercise) => exercise.name).join(' and ')}`
              : group.exercises[0]?.name ?? 'exercise';
          const sectionExercise = group.exercises[0];
          const previousSectionExercise = groups[groupIndex - 1]?.exercises[0];
          const startsWorkoutBlock = Boolean(sectionExercise?.workoutLabel) && (
            groupIndex === 0
            || !previousSectionExercise
            || getWorkoutSectionKey(sectionExercise) !== getWorkoutSectionKey(previousSectionExercise)
          );
          const workoutLabel = sectionExercise?.workoutLabel;

          return (
            <Fragment key={group.id}>
              {startsWorkoutBlock && workoutLabel && sectionExercise && !reorderMode && (
                <WorkoutBlockHeading exercise={sectionExercise} />
              )}
              <article
                ref={groupSort.register(group.id)}
                style={groupSort.itemStyle(group.id)}
                className={`exercise-group ${group.type} ${groupSort.draggingId === group.id ? 'dragging' : ''}`}
              >
              {group.type === 'superset' && (
                <div className="group-header">
                  <span>
                    <Link2 aria-hidden="true" />
                    Superset
                  </span>
                  <button
                    className="icon-only-button small"
                    type="button"
                    aria-label="Remove superset"
                    onClick={() => group.supersetId && removeSuperset(group.supersetId)}
                  >
                    <X aria-hidden="true" />
                  </button>
                </div>
              )}

              <div className="exercise-group-body">
                {reorderMode && (
                  <div className="group-move-controls">
                    <button
                      className="drag-button"
                      type="button"
                      aria-label={`Drag ${groupLabel} to reorder`}
                      {...groupSort.handleProps(group.id)}
                    >
                      <GripVertical aria-hidden="true" />
                    </button>
                    <div className="move-pair">
                      <button
                        className="move-mini-button"
                        type="button"
                        aria-label={`Move ${groupLabel} up`}
                        onClick={() => moveGroup(group.id, -1)}
                        disabled={!canMoveGroup(groupIndex, -1)}
                      >
                        <ArrowUp aria-hidden="true" />
                      </button>
                      <button
                        className="move-mini-button"
                        type="button"
                        aria-label={`Move ${groupLabel} down`}
                        onClick={() => moveGroup(group.id, 1)}
                        disabled={!canMoveGroup(groupIndex, 1)}
                      >
                        <ArrowDown aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                )}

                <div className="group-exercise-list">
                  {group.exercises.map((exercise) => {
                    const completed = log.completed.includes(exercise.id);
                    const skipped = log.skipped.includes(exercise.id);
                    const collapsed = reorderMode || collapsedExerciseIds.includes(exercise.id);
                    const detail = plannedExerciseDetail(log, exercise);
                    const exerciseKind = getExerciseKind(exercise);
                    const isStretch = exerciseKind === 'stretch';
                    const previous = previousByExerciseId.get(exercise.id);
                    const lastSummary = previous
                      ? formatSetSummary(previous.detail.sets, isStretch ? 'stretch' : 'strength')
                      : '';
                    const previousBest = previousBestByExerciseId.get(exercise.id) ?? 0;
                    const currentBest = Math.max(0, ...workingSets(detail.sets, exercise.target.setStructure).map(getSetVolume));
                    const hasLocalPr = exerciseKind === 'strength' && currentBest > 0 && currentBest > previousBest;
                    const canUseLastSets = Boolean(previous && isExerciseDetailEmpty(detail));
                    const doneSets = detail.sets.filter(isSetFilled).length;
                    const targetSets = Math.max(1, exercise.target.sets ?? 1);
                    const thumb = guideByExerciseId.get(exercise.id)?.images[0];

                    return (
                      <div
                        key={exercise.id}
                        className={`exercise-row ${completed ? 'done' : ''} ${skipped ? 'skipped' : ''} ${
                          collapsed ? 'collapsed' : ''
                        }`}
                      >
                        <button
                          className="check-button"
                          type="button"
                          aria-label={`${completed ? 'Mark incomplete' : 'Mark complete'}: ${exercise.name}`}
                          aria-pressed={completed}
                          onClick={() => toggleComplete(exercise.id)}
                        >
                          {completed ? <Check aria-hidden="true" /> : skipped ? <Ban aria-hidden="true" /> : <Circle aria-hidden="true" />}
                        </button>
                        <ExerciseVisualButton name={exercise.name} image={thumb} onOpen={() => openSheet(exercise.id)} />
                        <div className="exercise-copy">
                          <div className="exercise-title-row">
                            <span className="exercise-name-line">
                              <span className="exercise-name-heading">
                                <strong>{exercise.name}</strong>
                                {exercise.extra ? <ExtraChip /> : null}
                                {hasLocalPr && !checklistMode && (
                                  <span className="pr-chip" data-tip="Best single set yet (pounds x reps)">
                                    <Trophy aria-hidden="true" /> PR
                                  </span>
                                )}
                              </span>
                              <span className="exercise-name-controls">
                                {onSwap && swapOptions(exercise).length > 1 && !log.completed.includes(exercise.id) && !log.details[exercise.id]?.sets.some(isSetFilled) && (
                                  <label className="exercise-swap-control">Swap
                                  <select aria-label={`Swap ${exercise.name}`} value={exercise.id} onChange={(event) => {
                                    const alternative = swapOptions(exercise).find((option) => option.id === event.target.value);
                                    if (alternative) onSwap(exercise, alternative);
                                  }}>
                                    {swapOptions(exercise).map((option) => <option key={option.id} value={option.id}>{option.name}</option>)}
                                  </select>
                                  </label>
                                )}
                                {!checklistMode && !reorderMode && (
                                  <button
                                    className="exercise-collapse-button"
                                    type="button"
                                    aria-label={`${collapsed ? 'Expand' : 'Minimize'} ${exercise.name}`}
                                    aria-expanded={!collapsed}
                                    onClick={() =>
                                      setCollapsedExerciseIds((current) =>
                                        collapsed
                                          ? current.filter((id) => id !== exercise.id)
                                          : uniqueList([...current, exercise.id]),
                                      )
                                    }
                                  >
                                    {collapsed ? <ChevronRight aria-hidden="true" /> : <ChevronDown aria-hidden="true" />}
                                    <span>{collapsed ? 'Expand' : 'Minimize'}</span>
                                  </button>
                                )}
                              </span>
                            </span>
                          </div>
                          {!checklistMode && (
                            <div className="exercise-meta-line">
                              <span className="target-summary">{getExerciseTargetSummary(exercise)}</span>
                              {!isStretch && (
                                <span className="set-dots" aria-label={`${doneSets} of ${targetSets} sets logged`}>
                                  {Array.from({ length: Math.max(targetSets, doneSets) }, (_, index) => (
                                    <i key={index} className={index < doneSets ? 'on' : ''} />
                                  ))}
                                </span>
                              )}
                              {lastSummary && (
                                <button
                                  type="button"
                                  className="last-chip"
                                  data-tip={`Last time${previous ? `, ${formatShortDate(previous.dateKey)}` : ''}`}
                                  onClick={() => openSheet(exercise.id)}
                                >
                                  <History aria-hidden="true" />
                                  {lastSummary}
                                </button>
                              )}
                            </div>
                          )}
                          {!collapsed && !checklistMode && (
                            <>
                              {canUseLastSets && (
                                <button className="last-sets-button" type="button" onClick={() => useLastSets(exercise.id)}>
                                  <RotateCcw aria-hidden="true" />
                                  <span>Use last sets</span>
                                </button>
                              )}
                              <div className="set-stack">
                                  {detail.sets.map((set, setIndex) => (
                                    <div
                                      key={set.id}
                                      className={`set-row ${isStretch ? 'stretch-row' : ''} ${isSetFilled(set) ? 'filled' : ''}`}
                                    >
                                      <span className="set-role">{exercise.target.setStructure === 'upper-drop'
                                        ? ['Warmup', 'Main', 'Heavy', 'Drop'][setIndex] ?? `Set ${setIndex + 1}`
                                        : exercise.target.setStructure === 'legs'
                                          ? ['Warmup', 'Main', 'Heavy'][setIndex] ?? `Set ${setIndex + 1}`
                                          : `Set ${setIndex + 1}`}</span>
                                      {isSetFilled(set) ? (
                                        <span className="set-index done" aria-label={`${isStretch ? 'Round' : 'Set'} ${setIndex + 1} logged`}>
                                          <Check aria-hidden="true" />
                                        </span>
                                      ) : (
                                        <button
                                          className="set-index"
                                          type="button"
                                          data-tip="Tap to log"
                                          aria-label={`Log ${isStretch ? 'round' : 'set'} ${setIndex + 1} of ${exercise.name} like last time`}
                                          onClick={() => quickLogSet(exercise, setIndex, isStretch)}
                                        >
                                          {setIndex + 1}
                                        </button>
                                      )}
                                      {!isStretch && (
                                        <label className="set-field">
                                          <span>lb</span>
                                          <input
                                            type="number"
                                            min="0"
                                            step="0.5"
                                            inputMode="decimal"
                                            placeholder="BW"
                                            enterKeyHint="next"
                                            onKeyDown={focusNextSetField}
                                            aria-label={`Set ${setIndex + 1} pounds, blank for body weight`}
                                            value={set.weightMode === 'pounds' ? set.pounds : ''}
                                            onChange={(event) => {
                                              const pounds = event.target.value;
                                              updateExerciseSet(exercise.id, set.id, {
                                                pounds,
                                                weightMode: pounds.trim() ? 'pounds' : 'bodyweight',
                                              });
                                            }}
                                          />
                                        </label>
                                      )}
                                      <label className="set-field">
                                        <span>{isStretch ? 'sec' : 'reps'}</span>
                                        <input
                                          type="number"
                                          min="0"
                                          max="1000"
                                          step="1"
                                          inputMode="numeric"
                                          enterKeyHint="next"
                                          onKeyDown={focusNextSetField}
                                          placeholder={isStretch ? 'Hold' : (exercise.target.repMax ? String(exercise.target.repMax) : '')}
                                          aria-label={`${isStretch ? 'Round' : 'Set'} ${setIndex + 1} ${isStretch ? 'hold seconds' : 'reps'}`}
                                          value={isStretch ? (set.holdSeconds ?? set.reps) : set.reps}
                                          onChange={(event) => updateExerciseSet(
                                            exercise.id,
                                            set.id,
                                            isStretch
                                              ? { holdSeconds: event.target.value, reps: '' }
                                              : { reps: event.target.value },
                                          )}
                                        />
                                      </label>
                                      {(isSetFilled(set) || setIndex >= targetSets) ? (
                                        <button
                                          className="set-remove-button"
                                          type="button"
                                          aria-label={`Remove set ${setIndex + 1} from ${exercise.name}`}
                                          onClick={() => removeExerciseSet(exercise.id, set.id)}
                                        >
                                          <X aria-hidden="true" />
                                        </button>
                                      ) : <span className="set-remove-spacer" />}
                                    </div>
                                  ))}
                                  <button
                                    className="set-add-button"
                                    type="button"
                                    onClick={() => addExerciseSet(exercise.id)}
                                  >
                                    <Plus aria-hidden="true" />
                                    <span>{isStretch ? 'Add round' : 'Add set'}</span>
                                  </button>
                                </div>
                              {detail.legacyNote && <small className="legacy-detail">Previous detail: {detail.legacyNote}</small>}
                            </>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
              </article>
            </Fragment>
          );
        })}
      </div>
    </div>
  );

  const notesBlock = (
    <div className="notes-card">
      <div className="block-title">
        <BookOpen aria-hidden="true" />
        <h3>Notes</h3>
      </div>
      <div className="notes-grid">
        <label>
          <span>Session</span>
          <textarea
            rows={2}
            value={log.notes}
            placeholder="How did it feel?"
            onChange={(event) => onUpdate((current) => touchLog({ ...current, notes: event.target.value }))}
          />
        </label>
        {!checklistMode && (
          <label>
            <span>PRs</span>
            <textarea
              rows={2}
              value={log.prNote}
              placeholder="New best? Write it here."
              onChange={(event) => onUpdate((current) => touchLog({ ...current, prNote: event.target.value }))}
            />
          </label>
        )}
      </div>
    </div>
  );

  const recentBlock = (
    <div className="recent-card">
      <div className="block-title">
        <ClipboardList aria-hidden="true" />
        <h3>Recent days</h3>
      </div>
      {recentEntries.length > 0 ? (
        <div className="recent-list">
          {recentEntries.map((entry) => {
            const entryExercises = getExercises(entry.date);
            const entryProgress = getProgressMeta(entryExercises, entry);
            const credit = trainingCreditForLog(entry);
            return (
              <button
                key={entry.date}
                type="button"
                className={`recent-entry ${entry.date === dateKey ? 'selected' : ''}`}
                onClick={() => onSelectDate?.(entry.date)}
                data-tip={entry.daySkipped ? 'Skipped' : `${getLogSetCount(entry)} sets, ${credit.volume.toLocaleString()} lb`}
              >
                <MiniRing percent={entry.daySkipped ? 0 : entryProgress.percent} />
                <span>
                  <strong>{formatShortDate(entry.date)}</strong>
                  <small>{getSessionForDate(entry.date)}</small>
                </span>
                <span className="recent-count">{entryProgress.completed}/{entryProgress.total}</span>
              </button>
            );
          })}
        </div>
      ) : (
        <p className="empty-note">Your logged days show up here.</p>
      )}
    </div>
  );

  const blocks: Partial<Record<BlockId, ReactNode>> = {
    session: sessionBlock,
    cycle: cycleBlock,
    exercises: exercisesBlock,
    notes: notesBlock,
    recent: recentBlock,
    ...(timerBlock ? { timer: timerBlock } : {}),
  };

  const menuItems: Array<{ label: string; icon: IconType; onSelect: () => void; disabled?: boolean; danger?: boolean; hidden?: boolean }> = [
    { label: 'Load last workout', icon: RotateCcw, onSelect: usePreviousWorkout, disabled: !hasPreviousWorkout, hidden: checklistMode },
    { label: 'Complete all', icon: Check, onSelect: completeAll, disabled: exercises.length === 0 },
    { label: 'Pair a superset', icon: Link2, onSelect: () => setSupersetToolsOpen(true), disabled: unpairedExercises.length < 2 },
    { label: 'Reorder exercises', icon: GripVertical, onSelect: () => setReorderMode(true), disabled: groups.length < 2 },
    {
      label: checklistMode ? 'Switch to full log' : 'Switch to checklist',
      icon: ListChecks,
      onSelect: () => onToggleView?.(),
      hidden: !onToggleView,
    },
    { label: 'Skip this day', icon: Ban, onSelect: skipDay, hidden: log.daySkipped },
    { label: 'Clear this day', icon: X, onSelect: onClear, disabled: !hasSavedLog, danger: true },
  ];

  return (
    <section
      className={`workout-stage ${reorderMode ? 'reorder-mode' : ''} ${checklistMode ? 'checklist-mode' : ''}`}
      aria-label={`${formatDateLabel(dateKey)} workout`}
    >
      <BlockBoard layout={layout} editing={editingLayout} onChange={onLayoutChange} blocks={blocks} />

      {sessionActive && !checklistMode && !editingLayout && (
        <div className="session-finish-bar">
          <div>
            <strong>{progress.completed}/{progress.total}</strong>
            <span>
              {formatDuration(sessionDurationSeconds)}
              {restSeconds > 0 ? `, rest ${formatDuration(restSeconds)}` : ''}
            </span>
          </div>
          <button
            className="icon-text-button primary"
            type="button"
            onClick={finishSession}
            disabled={!canFinish}
          >
            <Square aria-hidden="true" />
            <span>Finish</span>
          </button>
        </div>
      )}

      {menuOpen && (
        <ActionSheet title={`${formatShortDate(dateKey)}, ${sessionDisplayLabel(getSessionForDate(dateKey))}`} onClose={() => setMenuOpen(false)}>
          {menuItems.filter((item) => !item.hidden).map((item) => (
            <button
              key={item.label}
              type="button"
              className={`action-sheet-item ${item.danger ? 'danger' : ''}`}
              disabled={item.disabled}
              onClick={() => {
                setMenuOpen(false);
                item.onSelect();
              }}
            >
              <item.icon aria-hidden="true" />
              <span>{item.label}</span>
            </button>
          ))}
        </ActionSheet>
      )}

      {sheetExercise && (
        <ExerciseGuideDialog
          guide={guideByExerciseId.get(sheetExercise.id) ?? resolvePersonalExerciseGuide(sheetExercise.name, library, kindLabel(sheetExercise))}
          saved
          onClose={closeSheet}
          lead={
            <ExerciseSheetLead
              exercise={sheetExercise}
              dateKey={dateKey}
              logs={logs}
              getExercises={getExercises}
              completed={log.completed.includes(sheetExercise.id)}
              skipped={log.skipped.includes(sheetExercise.id)}
              canRenameTemplate={canRenameTemplate(sheetExercise.id)}
              onToggleComplete={() => toggleComplete(sheetExercise.id)}
              onToggleSkip={() => toggleSkip(sheetExercise.id)}
              onRename={(name, scope) => {
                onRename(sheetExercise.id, name, scope);
              }}
              onSelectDate={onSelectDate ? (nextDate) => {
                closeSheet();
                onSelectDate(nextDate);
              } : undefined}
            />
          }
        />
      )}
    </section>
  );
}

function CalendarView({
  logs,
  todayKey,
  selectedDate,
  getExercises,
  setSelectedDate,
  openLogbook,
}: {
  logs: LogsByDate;
  todayKey: string;
  selectedDate: string;
  getExercises: GetExercisesForDate;
  setSelectedDate: (dateKey: string) => void;
  openLogbook: (dateKey: string) => void;
}) {
  // Browsing months here must not move the day the logbook is showing.
  const [monthKey, setMonthKey] = useState(() => toDateKey(startOfMonth(parseDateKey(selectedDate))));
  const monthDate = parseDateKey(monthKey);
  const monthStart = startOfMonth(monthDate);
  const monthEnd = endOfMonth(monthDate);
  const gridStart = startOfWeek(monthStart);
  const cells = Array.from({ length: 42 }, (_, index) => {
    const date = addDays(gridStart, index);
    const dateKey = toDateKey(date);
    const log = normalizeLog(dateKey, logs[dateKey]);
    const exercises = getExercises(dateKey);
    return {
      date,
      dateKey,
      inMonth: date >= monthStart && date <= monthEnd,
      status: getDayStatus(dateKey, log, todayKey, exercises),
      progress: getProgressMeta(exercises, log),
    };
  });

  return (
    <div className="view-stack">
      <section className="topline">
        <div>
          <h1>{formatMonth(monthDate)}</h1>
        </div>
        <div className="date-pager">
          <button
            className="icon-only-button"
            type="button"
            aria-label="Previous month"
            onClick={() => setMonthKey(toDateKey(new Date(monthDate.getFullYear(), monthDate.getMonth() - 1, 1)))}
          >
            <ChevronLeft aria-hidden="true" />
          </button>
          <button
            className="icon-text-button"
            type="button"
            onClick={() => {
              setSelectedDate(todayKey);
              setMonthKey(toDateKey(startOfMonth(parseDateKey(todayKey))));
            }}
          >
            <span>Today</span>
          </button>
          <button
            className="icon-only-button"
            type="button"
            aria-label="Next month"
            onClick={() => setMonthKey(toDateKey(new Date(monthDate.getFullYear(), monthDate.getMonth() + 1, 1)))}
          >
            <ChevronRight aria-hidden="true" />
          </button>
        </div>
      </section>

      <div className="calendar-shell">
        {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((day) => (
          <span key={day} className="calendar-label">
            {day}
          </span>
        ))}
        {cells.map(({ date, dateKey, inMonth, status, progress }) => (
          <button
            key={dateKey}
            type="button"
            className={`calendar-cell ${status} ${inMonth ? '' : 'muted'} ${dateKey === todayKey ? 'today' : ''} ${dateKey === selectedDate ? 'selected' : ''}`}
            aria-label={`${formatDateLabel(dateKey)}, ${sessionDisplayLabel(getSessionForDate(dateKey))}, ${STATUS_LABELS[status]}, ${progress.completed} of ${progress.total} complete`}
            data-tip={sessionDisplayLabel(getSessionForDate(dateKey))}
            onClick={() => openLogbook(dateKey)}
          >
            <span>{date.getDate()}</span>
            {(status === 'completed' || status === 'partial' || status === 'skipped') && <i />}
            <small>{progress.completed > 0 ? `${progress.completed}/${progress.total}` : sessionShortLabel(getSessionForDate(dateKey))}</small>
          </button>
        ))}
      </div>

      <div className="legend-row">
        {(['completed', 'partial', 'skipped'] as DayStatus[]).map((status) => (
          <span key={status} className={`legend-item ${status}`}>
            <i />
            {STATUS_LABELS[status]}
          </span>
        ))}
      </div>
    </div>
  );
}

function buildRecentDates(todayKey: string, days: number): string[] {
  const today = parseDateKey(todayKey);
  return Array.from({ length: days }, (_, index) => toDateKey(addDays(today, -index)));
}

function MilestonesView({
  logs,
  preferences,
  todayKey,
  getExercises,
  openLogbook,
  library = [],
}: {
  logs: LogsByDate;
  preferences: Preferences;
  todayKey: string;
  getExercises: GetExercisesForDate;
  openLogbook: (dateKey: string) => void;
  library?: FreeExerciseRecord[];
}) {
  const [muscleRange, setMuscleRange] = useState<'week' | 'month'>('week');
  const volumeOn = (dateKey: string) => logLoadVolume(dateKey, logs, preferences, getExercises);
  const stats = buildTrainingStats(logs, todayKey, getExercises, volumeOn);
  const maxVolume = Math.max(1, ...stats.weeklyTrend.map((entry) => entry.volume));
  const weeks = heatmapWeeks(todayKey, 16);
  const muscleDateKeys = useMemo(() => {
    if (muscleRange === 'month') return buildRecentDates(todayKey, 28);
    const weekStart = startOfWeek(parseDateKey(todayKey));
    return Array.from({ length: 7 }, (_, index) => toDateKey(addDays(weekStart, index))).filter((key) => key <= todayKey);
  }, [muscleRange, todayKey]);
  const muscleTotals = useMemo(
    () => buildMuscleSetTotals(logs, muscleDateKeys, getExercises, library),
    [logs, muscleDateKeys, getExercises, library],
  );
  const maxMuscleSets = Math.max(1, ...muscleTotals.map((item) => item.sets));
  const totalMuscleSets = muscleTotals.reduce((sum, item) => sum + item.sets, 0);
  const dayVolume = new Map<string, number>();
  const dayDone = new Set<string>();
  Object.values(logs).forEach((entry) => {
    if (entry.daySkipped) return;
    const volume = volumeOn(entry.date);
    if (volume > 0) dayVolume.set(entry.date, volume);
    if (hasTrainingActivity(entry)) dayDone.add(entry.date);
  });
  const maxDayVolume = Math.max(1, ...dayVolume.values());
  const heatLevel = (dateKey: string) => {
    const volume = dayVolume.get(dateKey) ?? 0;
    if (volume > 0) return Math.min(4, 1 + Math.floor((volume / maxDayVolume) * 3.99));
    return dayDone.has(dateKey) ? 1 : 0;
  };
  const records = buildPersonalRecords(logs, getExercises, makeSetScorer(logs, preferences)).slice(0, 8);
  const weekPercent = Math.round((stats.weekSessions / Math.max(1, preferences.weeklySessionGoal)) * 100);

  if (stats.completedSessions === 0 && dayDone.size === 0) {
    return (
      <div className="view-stack progress-view">
        <section className="progress-empty">
          <h2>Nothing logged yet</h2>
          <p>Log a set and your streak, best lifts, and weekly totals show up here.</p>
          <button className="icon-text-button primary" type="button" onClick={() => openLogbook(todayKey)}>Open today’s workout</button>
        </section>
      </div>
    );
  }

  return (
    <div className="view-stack progress-view">
      <section className="progress-hero">
        <ProgressRing percent={weekPercent} size={104} label={`${stats.weekSessions} of ${preferences.weeklySessionGoal} sessions this week`}>
          <strong>{stats.weekSessions}<small>/{preferences.weeklySessionGoal}</small></strong>
          <span>this week</span>
        </ProgressRing>
        <div className="progress-hero-stats">
          <span data-tip="Days in a row with training">
            <Flame aria-hidden="true" /> <b>{stats.streak}</b> day streak
          </span>
          <span data-tip="Pounds x reps over the last 28 days">
            <Activity aria-hidden="true" /> <b>{stats.totalVolume.toLocaleString()}</b> lb in 28 days
          </span>
          <span data-tip="Finished sessions, all time">
            <Check aria-hidden="true" /> <b>{stats.completedSessions}</b> sessions done
          </span>
          <span data-tip="Days with stretching logged">
            <Medal aria-hidden="true" /> <b>{stats.stretchDays}</b> stretch days
          </span>
        </div>
      </section>

      <section className="timeline-section heatmap-section">
        <div className="section-title">
          <CalendarRange aria-hidden="true" />
          <h3>Last 16 weeks</h3>
        </div>
        <div className="heatmap" role="group" aria-label="Training days, last 16 weeks">
          {weeks.map((week) => (
            <div key={week[0]} className="heatmap-week">
              {week.map((dateKey) => {
                const level = heatLevel(dateKey);
                const future = dateKey > todayKey;
                return (
                  <button
                    key={dateKey}
                    type="button"
                    className={`heat-cell level-${level} ${future ? 'future' : ''} ${dateKey === todayKey ? 'today' : ''}`}
                    disabled={future}
                    aria-label={`${formatDateLabel(dateKey)}${dayVolume.get(dateKey) ? `, ${dayVolume.get(dateKey)?.toLocaleString()} lb` : level ? ', trained' : ''}`}
                    data-tip={`${formatShortDate(dateKey)}${dayVolume.get(dateKey) ? `, ${dayVolume.get(dateKey)?.toLocaleString()} lb` : level ? ', trained' : ''}`}
                    onClick={() => openLogbook(dateKey)}
                  />
                );
              })}
            </div>
          ))}
        </div>
        <div className="heatmap-legend" aria-hidden="true">
          <span>Less</span>
          {[0, 1, 2, 3, 4].map((level) => <i key={level} className={`heat-cell level-${level}`} />)}
          <span>More</span>
        </div>
      </section>

      <section className="timeline-section progress-section">
        <div className="section-title">
          <TrendingUp aria-hidden="true" />
          <h3>Last 7 days</h3>
        </div>
        <div className="load-bars" role="group" aria-label="Pounds moved over the last 7 days">
          {stats.weeklyTrend.map((entry) => (
            <button
              key={entry.dateKey}
              type="button"
              className="load-bar"
              data-tip={`${formatShortDate(entry.dateKey)}, ${entry.volume.toLocaleString()} lb`}
              aria-label={`${formatShortDate(entry.dateKey)}, ${entry.volume.toLocaleString()} pounds lifted`}
              onClick={() => openLogbook(entry.dateKey)}
            >
              <span style={{ height: `${Math.max(3, Math.round((entry.volume / maxVolume) * 100))}%` }} />
              <small>{parseDateKey(entry.dateKey).toLocaleDateString('en-US', { weekday: 'narrow' })}</small>
            </button>
          ))}
        </div>
      </section>

      {totalMuscleSets > 0 && (
        <section className="timeline-section muscle-section" aria-label="Working sets by muscle">
          <div className="section-title muscle-head">
            <span className="muscle-title">
              <Dumbbell aria-hidden="true" />
              <h3>Sets by muscle</h3>
            </span>
            <div className="muscle-range" role="group" aria-label="Muscle breakdown range">
              <button type="button" aria-pressed={muscleRange === 'week'} onClick={() => setMuscleRange('week')}>This week</button>
              <button type="button" aria-pressed={muscleRange === 'month'} onClick={() => setMuscleRange('month')}>28 days</button>
            </div>
          </div>
          <ul className="muscle-bars">
            {muscleTotals.map(({ group, sets }) => (
              <li key={group}>
                <span>{group}</span>
                <div className="muscle-track" aria-hidden="true">
                  <i style={{ width: `${(sets / maxMuscleSets) * 100}%` }} />
                </div>
                <b>{sets}</b>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="timeline-section">
        <div className="section-title">
          <Trophy aria-hidden="true" />
          <h3>Best sets</h3>
        </div>
        {records.length > 0 ? (
          <div className="pr-board">
            {records.map((record) => (
              <button key={record.name} type="button" className="pr-row" onClick={() => openLogbook(record.dateKey)}>
                <Trophy aria-hidden="true" />
                <span>
                  <strong>{record.name}</strong>
                  <small>{formatShortDate(record.dateKey)}, {record.sessions} {record.sessions === 1 ? 'day' : 'days'} logged</small>
                </span>
                <b>{record.label ?? `${record.topSet.pounds}×${record.topSet.reps}`}</b>
              </button>
            ))}
          </div>
        ) : (
          <p className="empty-note">Log a weighted set and your best ones show up here.</p>
        )}
        {stats.prNotes.length > 0 && (
          <div className="pr-list">
            {stats.prNotes.slice(0, 6).map((entry) => (
              <article key={`${entry.dateKey}-${entry.note}`} className="pr-entry">
                <span>{formatShortDate(entry.dateKey)}</span>
                <p>{entry.note}</p>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

/** Loads the exercise picture library in the background: small stretch set first, then strength. */
function useExerciseLibrary(): FreeExerciseRecord[] {
  const [library, setLibrary] = useState<FreeExerciseRecord[]>([]);
  useEffect(() => {
    let cancelled = false;
    loadStretchExerciseLibrary()
      .then((stretch) => {
        if (cancelled) return;
        setLibrary(stretch);
        return loadStrengthExerciseLibrary().then((strength) => {
          if (cancelled) return;
          const seen = new Set(stretch.map((record) => record.id));
          setLibrary([...stretch, ...strength.filter((record) => !seen.has(record.id))]);
        });
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);
  return library;
}

function LogbookView({
  logs,
  preferences,
  setPreferences,
  todayKey,
  selectedDate,
  getExercises,
  setSelectedDate,
  updateExerciseOrder,
  renameExercise,
  canRenameTemplate,
  updateLog,
  clearLog,
  onSwap,
}: {
  logs: LogsByDate;
  preferences: Preferences;
  setPreferences: Dispatch<SetStateAction<Preferences>>;
  todayKey: string;
  selectedDate: string;
  getExercises: GetExercisesForDate;
  setSelectedDate: (dateKey: string) => void;
  updateExerciseOrder: (dateKey: string, exerciseIds: string[]) => void;
  renameExercise: RenameExerciseForDate;
  canRenameTemplate: CanRenameTemplateForDate;
  updateLog: (dateKey: string, updater: (log: WorkoutLog) => WorkoutLog) => void;
  clearLog: (dateKey: string) => void;
  onSwap: (dateKey: string, exercise: Exercise, alternative: Exercise) => void;
}) {
  const [layout, setLayout] = useState<BoardLayout>(() => loadLayout());
  const [editingLayout, setEditingLayout] = useState(false);
  const library = useExerciseLibrary();
  const dateInputRef = useRef<HTMLInputElement>(null);
  const isToday = selectedDate === todayKey;

  const changeLayout = (next: BoardLayout) => {
    setLayout(next);
    saveLayout(next);
  };

  const openDatePicker = () => {
    const input = dateInputRef.current;
    if (!input) return;
    try {
      (input as HTMLInputElement & { showPicker?: () => void }).showPicker?.();
    } catch {
      input.focus();
    }
  };

  return (
    <div className="logbook-layout">
      <section className="logbook-head">
        <button
          className="icon-only-button"
          type="button"
          aria-label="Previous day"
          onClick={() => setSelectedDate(toDateKey(addDays(parseDateKey(selectedDate), -1)))}
        >
          <ChevronLeft aria-hidden="true" />
        </button>
        <div className="logbook-date">
          <button type="button" className="logbook-date-button" onClick={openDatePicker} aria-label="Pick a date">
            <span className="eyebrow">{isToday ? 'Today' : formatRelativeDay(selectedDate, todayKey)}</span>
            <h1>{formatDateLabel(selectedDate)}</h1>
          </button>
          <input
            ref={dateInputRef}
            className="date-input logbook-date-input"
            type="date"
            value={selectedDate}
            aria-label="Workout log date"
            tabIndex={-1}
            onChange={(event) => {
              if (/^\d{4}-\d{2}-\d{2}$/.test(event.target.value)) {
                setSelectedDate(event.target.value);
              }
            }}
          />
        </div>
        <button
          className="icon-only-button"
          type="button"
          aria-label="Next day"
          onClick={() => setSelectedDate(toDateKey(addDays(parseDateKey(selectedDate), 1)))}
        >
          <ChevronRight aria-hidden="true" />
        </button>
        <div className="logbook-head-tools">
          {!isToday && (
            <button className="icon-text-button compact" type="button" onClick={() => setSelectedDate(todayKey)}>
              <Target aria-hidden="true" />
              <span>Today</span>
            </button>
          )}
          <button
            className={`icon-only-button ${editingLayout ? 'active' : ''}`}
            type="button"
            aria-label={editingLayout ? 'Done arranging' : 'Arrange blocks'}
            aria-pressed={editingLayout}
            data-tip="Arrange blocks"
            onClick={() => setEditingLayout((value) => !value)}
          >
            {editingLayout ? <Check aria-hidden="true" /> : <LayoutGrid aria-hidden="true" />}
          </button>
        </div>
      </section>

      {editingLayout && (
        <div className="arrange-banner" role="status">
          <span>Drag a block by its grip, or use the arrows. The eye hides a block.</span>
          <div>
            <button className="icon-text-button compact" type="button" onClick={() => changeLayout(DEFAULT_LAYOUT)}>
              <RotateCcw aria-hidden="true" />
              <span>Reset</span>
            </button>
            <button className="icon-text-button compact primary" type="button" onClick={() => setEditingLayout(false)}>
              <Check aria-hidden="true" />
              <span>Done</span>
            </button>
          </div>
        </div>
      )}

      <WorkoutPanel
        dateKey={selectedDate}
        exercises={getExercises(selectedDate)}
        log={normalizeLog(selectedDate, logs[selectedDate])}
        logs={logs}
        preferences={preferences}
        todayKey={todayKey}
        getExercises={getExercises}
        onReorder={(exerciseIds) => updateExerciseOrder(selectedDate, exerciseIds)}
        onRename={(exerciseId, name, scope) => renameExercise(selectedDate, exerciseId, name, scope)}
        canRenameTemplate={(exerciseId) => canRenameTemplate(selectedDate, exerciseId)}
        onUpdate={(updater) => updateLog(selectedDate, updater)}
        onClear={() => clearLog(selectedDate)}
        onSwap={(exercise, alternative) => onSwap(selectedDate, exercise, alternative)}
        layout={layout}
        editingLayout={editingLayout}
        onLayoutChange={changeLayout}
        onSelectDate={setSelectedDate}
        onToggleView={() =>
          setPreferences((current) => ({ ...current, logbookView: current.logbookView === 'checklist' ? 'log' : 'checklist' }))
        }
        library={library}
      />
    </div>
  );
}

function formatRelativeDay(dateKey: string, todayKey: string): string {
  const diff = daysBetweenDateKeys(todayKey, dateKey);
  if (diff === -1) return 'Yesterday';
  if (diff === 1) return 'Tomorrow';
  return diff < 0 ? `${-diff} days ago` : `In ${diff} days`;
}

interface SavedExerciseLibraryEntry {
  name: string;
  family: ExerciseGuideFamily;
  order?: number;
  workoutBlock?: 1 | 2;
  workoutLabel?: string;
  blockOrder?: number;
  extra?: boolean;
}

function getFamilyForExerciseKind(kind: ExerciseKind): ExerciseGuideFamily {
  return kind;
}

function buildSavedExerciseLibraryEntries(
  program: ProgramByDay,
  logs: LogsByDate,
): SavedExerciseLibraryEntry[] {
  const entries: SavedExerciseLibraryEntry[] = [];
  const seen = new Set<string>();

  const addEntry = (
    name: string | undefined,
    family?: ExerciseGuideFamily,
    order?: number,
    workoutBlock?: 1 | 2,
    workoutLabel?: string,
    blockOrder?: number,
    extra?: boolean,
  ) => {
    const trimmedName = name?.trim();
    if (!trimmedName || isExerciseRoutinePlaceholder(trimmedName)) {
      return;
    }

    const normalizedName = normalizeLibraryExerciseName(trimmedName);
    if (!normalizedName || seen.has(normalizedName)) {
      return;
    }

    seen.add(normalizedName);
    entries.push({
      name: trimmedName,
      family: family ?? getExerciseGuideFamily('', trimmedName),
      ...(order ? { order } : {}),
      ...(workoutBlock ? { workoutBlock } : {}),
      ...(workoutLabel ? { workoutLabel } : {}),
      ...(blockOrder ? { blockOrder } : {}),
      ...(extra ? { extra: true } : {}),
    });
  };

  PROGRAM_SESSION_IDS.forEach((day) => {
    program[day].forEach((exercise, index) => {
      addEntry(
        exercise.name,
        getFamilyForExerciseKind(exercise.kind),
        index + 1,
        exercise.workoutBlock,
        exercise.workoutLabel,
        exercise.blockOrder,
        exercise.extra,
      );
    });
  });

  Object.values(logs)
    .sort((a, b) => b.date.localeCompare(a.date))
    .forEach((log) => {
      log.exerciseSnapshot?.forEach((exercise) => {
        addEntry(exercise.name, getFamilyForExerciseKind(exercise.kind));
      });
      Object.values(log.details).forEach((detail) => addEntry(detail.exerciseName));
    });

  return entries;
}

function getGuideFamilyLabel(guide: ExerciseGuide): string {
  return guide.family === 'stretch' ? 'Stretch' : 'Strength';
}

function ExerciseGuideArtwork({
  guide,
  detail = false,
  imageIndex = 0,
}: {
  guide: ExerciseGuide;
  detail?: boolean;
  imageIndex?: number;
}) {
  const source = guide.images[imageIndex];
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [source]);

  if (source && !failed) {
    return (
      <img
        src={source}
        alt={`${guide.name}${guide.images.length > 1 ? `, ${imageIndex === 0 ? 'start' : 'finish'} position` : ''}`}
        loading="lazy"
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
      />
    );
  }

  const FallbackIcon = guide.family === 'strength' ? Dumbbell : ImageIcon;

  return (
    <div
      className={`exercise-art-fallback ${detail ? 'detail' : ''}`}
      aria-label="No picture"
    >
      <FallbackIcon aria-hidden="true" />
      <span>No picture</span>
    </div>
  );
}

function ExerciseGuideCard({
  guide,
  saved,
  extra,
  sourceLabel: sourceLabelOverride,
  onOpen,
}: {
  guide: ExerciseGuide;
  saved: boolean;
  extra?: boolean;
  sourceLabel?: string;
  onOpen: () => void;
}) {
  const sourceLabel = sourceLabelOverride ?? (saved
    ? 'Saved in your Gym'
    : guide.source === 'custom' ? 'Gym guide' : 'Exercise library');

  return (
    <button className="exercise-library-card" type="button" onClick={onOpen}>
      <span className={`exercise-card-art ${guide.source}`}>
        <ExerciseGuideArtwork guide={guide} imageIndex={guide.images.length > 1 ? 1 : 0} />
        <span className="exercise-source-chip">{sourceLabel}</span>
      </span>
      <span className="exercise-card-copy">
        <span className="exercise-card-kicker">
          {getGuideFamilyLabel(guide)}
          {guide.equipment ? `, ${guide.equipment}` : ''}
        </span>
        <span className="exercise-card-name">
          <strong>{guide.name}</strong>
          {extra ? <ExtraChip /> : null}
        </span>
        <small>{getGuideMetaLabel(guide)}</small>
        {guide.coaching && (
          <span className="exercise-card-dose">
            <Clock3 aria-hidden="true" />
            {guide.coaching.dose}
          </span>
        )}
        <span className="exercise-card-link">
          View guide
          <ChevronRight aria-hidden="true" />
        </span>
      </span>
    </button>
  );
}

function GuidePhotoFrames({
  guide,
  images,
  label,
}: {
  guide: ExerciseGuide;
  images: string[];
  label: string;
}) {
  const artwork = label === guide.name && images === guide.images ? guide : { ...guide, name: label, images };
  const frames = images.length > 0 ? images.slice(0, 2) : [''];
  const [paused, setPaused] = useState(false);
  const shown = usePhotoLoop(frames.length, !paused);
  const reduced = usePrefersReducedMotion();
  const loops = frames.length > 1 && !reduced;
  return (
    <div className={`exercise-guide-images ${loops ? 'loop' : frames.length <= 1 ? 'single' : ''}`}>
      {frames.map((_, index) => (
        <figure key={`${guide.id}-${label}-image-${index}`} className={!loops || index === shown ? 'is-shown' : ''}>
          <ExerciseGuideArtwork guide={artwork} detail imageIndex={index} />
          {frames.length > 1 && <figcaption>{index === 0 ? 'Start' : 'Finish'}</figcaption>}
        </figure>
      ))}
      {loops && (
        <button type="button" className="exercise-loop-toggle" onClick={() => setPaused((current) => !current)}>
          {paused ? 'Play' : 'Pause'}
        </button>
      )}
    </div>
  );
}

export function ExerciseGuideDialog({
  guide,
  saved,
  onClose,
  lead,
}: {
  guide: ExerciseGuide;
  saved: boolean;
  onClose: () => void;
  lead?: ReactNode;
}) {
  const dialogRef = useRef<HTMLElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  useEffect(() => {
    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const dialog = dialogRef.current;
    dialog?.querySelector<HTMLButtonElement>('button')?.focus();
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onCloseRef.current();
        return;
      }
      if (event.key !== 'Tab' || !dialog) {
        return;
      }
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
    window.addEventListener('keydown', closeOnEscape);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', closeOnEscape);
      previousFocus?.focus();
    };
  }, []);

  const sourceLabel = saved
    ? 'Saved in your Gym'
    : guide.source === 'custom'
      ? 'Gym guide'
      : 'Exercise library';

  return (
    <div
      className="exercise-guide-backdrop"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <section
        ref={dialogRef}
        className="exercise-guide-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="exercise-guide-title"
      >
        <header className="exercise-guide-head">
          <div>
            <span>{sourceLabel}</span>
            <h2 id="exercise-guide-title">{guide.name}</h2>
            {guide.libraryName && <p>Visual reference: {guide.libraryName}</p>}
          </div>
          <button
            className="icon-only-button"
            type="button"
            aria-label="Close exercise guide"
            onClick={onClose}
          >
            <X aria-hidden="true" />
          </button>
        </header>

        {lead}

        {guide.segments && guide.segments.length > 1 ? (
          guide.segments.map((segment) => (
            <section key={segment.name} className="exercise-guide-segment">
              <h3 className="exercise-guide-segment-title">{segment.name}</h3>
              <GuidePhotoFrames guide={guide} images={segment.images} label={segment.name} />
            </section>
          ))
        ) : (
          <GuidePhotoFrames guide={guide} images={guide.images} label={guide.name} />
        )}

        <div className="exercise-guide-content">
          <div className="exercise-guide-meta">
            <span>{getGuideFamilyLabel(guide)}</span>
            {guide.level && <span>{guide.level}</span>}
            {guide.equipment && <span>{guide.equipment}</span>}
            {guide.assisted && <span>Requires a partner</span>}
          </div>

          {guide.coaching && (
            <div className="exercise-coaching-summary">
              <p className="exercise-guide-dose">
                <Clock3 aria-hidden="true" />
                <strong>{guide.coaching.dose}</strong>
                <span>Suggested starting dose</span>
              </p>
              <div>
                <span>Where to feel it</span>
                <p>{guide.coaching.feel}</p>
              </div>
            </div>
          )}

          {(guide.primaryMuscles.length > 0 || guide.secondaryMuscles.length > 0) && (
            <section className="exercise-guide-section">
              <h3>Muscles</h3>
              <div className="exercise-muscle-list">
                {guide.primaryMuscles.map((muscle) => (
                  <span key={`primary-${muscle}`} className="primary">
                    {muscle}
                  </span>
                ))}
                {guide.secondaryMuscles.map((muscle) => (
                  <span key={`secondary-${muscle}`}>{muscle}</span>
                ))}
              </div>
            </section>
          )}

          {guide.segments && guide.segments.length > 1 ? (
            guide.segments.map((segment) => (
              <section key={`${segment.name}-steps`} className="exercise-guide-section">
                <h3>{segment.name}</h3>
                <ol className="exercise-instruction-list">
                  {segment.instructions.map((instruction, index) => (
                    <li key={`${guide.id}-${segment.name}-instruction-${index}`}>{instruction}</li>
                  ))}
                </ol>
              </section>
            ))
          ) : (
            <section className="exercise-guide-section">
              <h3>How to do it</h3>
              {guide.instructions.length > 0 ? (
                <ol className="exercise-instruction-list">
                  {guide.instructions.map((instruction, index) => (
                    <li key={`${guide.id}-instruction-${index}`}>{instruction}</li>
                  ))}
                </ol>
              ) : (
                <div className="exercise-guide-pending">
                  <ImageIcon aria-hidden="true" />
                  <p>No form guide for this one yet.</p>
                </div>
              )}
            </section>
          )}

          {guide.coaching && (
            <div className="exercise-coaching-tips">
              <section>
                <h3>Keep an eye on</h3>
                <p>{guide.coaching.avoid}</p>
              </section>
              <section>
                <h3>Make it easier</h3>
                <p>{guide.coaching.easier}</p>
              </section>
            </div>
          )}
          {guide.photoNote && <p className="exercise-photo-note">{guide.photoNote}</p>}
          {getGuideDiscipline(guide) === 'stretch' && (
            <p className="exercise-guide-safety">
              Move gently and breathe. Aim for mild tension, never pain; stop if you feel pinching, tingling,
              or sharp discomfort.
            </p>
          )}

          {(guide.source === 'library' || guide.photoRecordId) && (
            <a
              className="exercise-library-credit"
              href={
                guide.recordId || guide.photoRecordId
                  ? `${FREE_EXERCISE_DB_PROJECT_URL}/blob/main/exercises/${guide.recordId ?? guide.photoRecordId}.json`
                  : FREE_EXERCISE_DB_PROJECT_URL
              }
              target="_blank"
              rel="noreferrer"
            >
              {guide.photoRecordId || guide.coaching
                ? 'Photos from Free Exercise DB'
                : 'Instructions and photos from Free Exercise DB'}
              <ExternalLink aria-hidden="true" />
            </a>
          )}
        </div>
      </section>
    </div>
  );
}

export function SearchView({
  program,
  logs,
  todayKey,
  initialQuery = '',
}: {
  program: ProgramByDay;
  logs: LogsByDate;
  todayKey: string;
  initialQuery?: string;
}) {
  const prefillQuery = initialQuery.trim();
  const [query, setQuery] = useState(prefillQuery);
  const [discipline, setDiscipline] = useState<'all' | ExerciseDiscipline>('all');
  const [region, setRegion] = useState<'all' | BodyRegion>('all');
  const [equipment, setEquipment] = useState<GuideFilters['equipment']>('all');
  const [beginner, setBeginner] = useState(false);
  const [scope, setScope] = useState<'library' | 'saved'>(prefillQuery ? 'saved' : 'library');
  const [selectedDay, setSelectedDay] = useState<'all' | SessionId>('all');
  const [visibleCount, setVisibleCount] = useState(18);
  const [library, setLibrary] = useState<FreeExerciseRecord[]>([]);
  const [libraryStatus, setLibraryStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [strengthCatalogReady, setStrengthCatalogReady] = useState(false);
  const [strengthCatalogError, setStrengthCatalogError] = useState(false);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [selectedGuide, setSelectedGuide] = useState<{ guide: ExerciseGuide; saved: boolean } | null>(() => {
    const guide = guideForPrefill(prefillQuery);
    return guide ? { guide, saved: true } : null;
  });
  const guideSheet = useSheetHistory(Boolean(selectedGuide), () => setSelectedGuide(null));

  const openedPrefill = useRef<string | null>(guideForPrefill(prefillQuery) ? prefillQuery : null);

  useEffect(() => {
    let cancelled = false;
    let strengthTimer: number | undefined;
    setLibraryStatus('loading');
    setStrengthCatalogReady(false);
    setStrengthCatalogError(false);
    loadStretchExerciseLibrary()
      .then((records) => {
        if (cancelled) {
          return;
        }
        setLibrary(records);
        setLibraryStatus('ready');
        strengthTimer = window.setTimeout(() => {
          loadStrengthExerciseLibrary()
            .then((strength) => {
              if (cancelled) {
                return;
              }
              setLibrary((current) => {
                const seen = new Set(current.map((record) => record.id));
                return [...current, ...strength.filter((record) => !seen.has(record.id))];
              });
              setStrengthCatalogReady(true);
            })
            .catch(() => {
              if (!cancelled) {
                setStrengthCatalogError(true);
              }
            });
        }, 0);
      })
      .catch(() => {
        if (!cancelled) setLibraryStatus('error');
      });
    return () => {
      cancelled = true;
      if (strengthTimer !== undefined) window.clearTimeout(strengthTimer);
    };
  }, [loadAttempt]);

  useEffect(() => {
    setVisibleCount(18);
  }, [query, discipline, region, equipment, beginner, scope, selectedDay]);

  const allSavedEntries = useMemo(() => buildSavedExerciseLibraryEntries(program, logs), [program, logs]);
  const savedEntries: SavedExerciseLibraryEntry[] = useMemo(
    () =>
      selectedDay === 'all'
        ? allSavedEntries
        : program[selectedDay].map((exercise, index) => ({
            name: exercise.name,
            family: getFamilyForExerciseKind(exercise.kind),
            order: index + 1,
            workoutBlock: exercise.workoutBlock,
            workoutLabel: exercise.workoutLabel,
            blockOrder: exercise.blockOrder,
            extra: exercise.extra,
          })),
    [allSavedEntries, program, selectedDay],
  );
  const savedResults = useMemo(
    () =>
      savedEntries
        .filter((entry) => !isExerciseRoutinePlaceholder(entry.name))
        .map((entry) => ({
          entry,
          guide: resolvePersonalExerciseGuide(entry.name, library, entry.family),
        })),
    [savedEntries, library],
  );
  const discoveryLibrary = useMemo(() => {
    if (!strengthCatalogReady && (discipline === 'strength' || discipline === 'all')) {
      return [];
    }
    return recordsForDiscovery(library, discipline);
  }, [discipline, library, strengthCatalogReady]);
  const discoveryGuides = useMemo(() => buildDiscoveryGuides(discoveryLibrary), [discoveryLibrary]);
  const allSavedGuides = useMemo(
    () => allSavedEntries.map((entry) => resolvePersonalExerciseGuide(entry.name, library, entry.family)),
    [allSavedEntries, library],
  );
  const isSaved = (guide: ExerciseGuide) =>
    allSavedGuides.some((saved) =>
      guide.recordId
        ? guide.recordId === saved.recordId
        : normalizeLibraryExerciseName(guide.name) === normalizeLibraryExerciseName(saved.name),
    );
  const sourceGuides = useMemo(
    () => (scope === 'library' ? discoveryGuides : savedResults.map(({ guide }) => guide)),
    [scope, discoveryGuides, savedResults],
  );
  const results = useMemo(
    () => filterExerciseGuides(sourceGuides, { query, discipline, region, equipment, beginner }),
    [sourceGuides, query, discipline, region, equipment, beginner],
  );

  useEffect(() => {
    if (!prefillQuery || openedPrefill.current === prefillQuery) {
      return;
    }

    const guide = guideForPrefill(prefillQuery, library);
    if (guide) {
      openedPrefill.current = prefillQuery;
      setSelectedGuide({ guide, saved: isSaved(guide) });
      return;
    }

    const librarySettled =
      libraryStatus === 'error'
      || (libraryStatus === 'ready' && (strengthCatalogReady || strengthCatalogError));
    if (librarySettled) {
      openedPrefill.current = prefillQuery;
    }
  }, [prefillQuery, library, libraryStatus, strengthCatalogReady, strengthCatalogError, allSavedGuides]);

  const todaySession = getSessionForDate(todayKey);
  const resetFilters = () => {
    setQuery('');
    setRegion('all');
    setEquipment('all');
    setBeginner(false);
  };
  const hasRefinements = query || region !== 'all' || equipment !== 'all' || beginner;
  const currentDiscipline = DISCIPLINES.find(({ id }) => id === discipline);

  return (
    <div className="view-stack exercise-search-view">
      <header className="exercise-search-title">
        <h1>Exercises</h1>
      </header>

      <section className="exercise-search-controls" aria-label="Exercise search controls">
        <div className="exercise-scope-switch" role="group" aria-label="Choose exercise collection">
          <button
            type="button"
            aria-pressed={scope === 'library'}
            onClick={() => {
              setScope('library');
              setDiscipline('all');
            }}
          >
            <BookOpen aria-hidden="true" /> All exercises
          </button>
          <button
            type="button"
            aria-pressed={scope === 'saved'}
            onClick={() => {
              setScope('saved');
              setDiscipline('all');
            }}
          >
            <ClipboardList aria-hidden="true" /> My exercises
          </button>
        </div>
        <label className="exercise-search-input">
          <Search aria-hidden="true" />
          <span className="sr-only">Search exercises, muscles, or equipment</span>
          <input
            type="search"
            value={query}
            placeholder="Bench press, calves, dumbbell…"
            onChange={(event) => setQuery(event.target.value)}
          />
          {query && (
            <button type="button" aria-label="Clear exercise search" onClick={() => setQuery('')}>
              <X aria-hidden="true" />
            </button>
          )}
        </label>
        <div className="exercise-discipline-tabs" role="group" aria-label="Movement type">
          {[{ id: 'all' as const, label: 'All' }, ...DISCIPLINES].map(
            (option) => (
              <button
                key={option.id}
                type="button"
                aria-pressed={discipline === option.id}
                onClick={() => setDiscipline(option.id)}
              >
                {option.label}
              </button>
            ),
          )}
        </div>
        <div className="exercise-refinements">
          <label>
            Muscle
            <select value={region} onChange={(event) => setRegion(event.target.value as 'all' | BodyRegion)}>
              {BODY_REGIONS.map((option) => (
                <option key={option.id} value={option.id}>{option.label}</option>
              ))}
            </select>
          </label>
          <label>
            Equipment
            <select
              value={equipment}
              onChange={(event) => setEquipment(event.target.value as GuideFilters['equipment'])}
            >
              <option value="all">Any</option>
              <option value="body only">None or a mat</option>
              <option value="support">Wall, chair, or towel</option>
              <option value="equipment">Weights or machines</option>
            </select>
          </label>
          <label className="exercise-beginner-toggle">
            <input type="checkbox" checked={beginner} onChange={(event) => setBeginner(event.target.checked)} />{' '}
            Beginner, no partner needed
          </label>
          {hasRefinements && (
            <button type="button" className="exercise-clear" onClick={resetFilters}>Clear</button>
          )}
        </div>
        {scope === 'saved' && (
          <div className="exercise-day-filter">
            <div className="exercise-filter-label">
              <CalendarDays aria-hidden="true" />
              <span>Session</span>
            </div>
            <div className="exercise-day-options" role="group" aria-label="Session">
              <button
                type="button"
                className={selectedDay === 'all' ? 'active' : ''}
                aria-pressed={selectedDay === 'all'}
                onClick={() => setSelectedDay('all')}
              >
                <span>All</span>
                <small>History too</small>
              </button>
              {PROGRAM_SESSION_IDS.map((day) => (
                <button
                  key={day}
                  type="button"
                  className={`${selectedDay === day ? 'active' : ''} ${todaySession === day ? 'today' : ''}`}
                  aria-label={`${day}${todaySession === day ? ', today' : ''}`}
                  aria-pressed={selectedDay === day}
                  onClick={() => setSelectedDay(day)}
                >
                  <span>{day === REST_DAY_SESSION ? 'Rest' : day.split(' ')[0]}</span>
                  <small>{todaySession === day ? 'Today' : day === REST_DAY_SESSION ? 'Walk' : day.split(' ')[1]}</small>
                </button>
              ))}
            </div>
          </div>
        )}
        {scope === 'library' && (discipline === 'strength' || discipline === 'all') && !strengthCatalogReady && libraryStatus === 'ready' && (
          <div className={`exercise-library-status ${strengthCatalogError ? 'error' : 'loading'}`} role="status">
            {strengthCatalogError ? (
              <>
                <CloudOff aria-hidden="true" />
                <span>Strength guides could not load.</span>
                <button type="button" onClick={() => setLoadAttempt((current) => current + 1)}>
                  Retry
                </button>
              </>
            ) : (
              <>
                <LoaderCircle className="spin" aria-hidden="true" /> Loading strength guides…
              </>
            )}
          </div>
        )}
        {libraryStatus !== 'ready' && (
          <div className={`exercise-library-status ${libraryStatus}`} role="status">
            {libraryStatus === 'loading' ? (
              <>
                <LoaderCircle className="spin" aria-hidden="true" /> Loading movement guides…
              </>
            ) : (
              <>
                <CloudOff aria-hidden="true" />
                <span>
                  The full catalog could not load. Built-in guides and saved names are still available.
                </span>
                <button type="button" onClick={() => setLoadAttempt((current) => current + 1)}>
                  Retry
                </button>
              </>
            )}
          </div>
        )}
      </section>

      <section className="exercise-result-section" aria-label="Exercise results">
        <div className="exercise-result-heading">
          <div>
            <h2>
              {region !== 'all'
                ? BODY_REGIONS.find((option) => option.id === region)?.label
                : scope === 'saved'
                  ? 'Your exercises'
                  : (currentDiscipline?.label ?? 'All exercises')}
            </h2>
          </div>
          <span role="status" aria-live="polite">
            {results.length === 1 ? '1 exercise' : `${results.length} exercises`}
          </span>
        </div>
        {results.length > 0 ? (
          <>
            <div className="exercise-library-grid">
              {results.slice(0, visibleCount).map((guide, index) => {
                const entry =
                  scope === 'saved' ? savedResults.find((item) => item.guide === guide)?.entry : undefined;
                const previousEntry =
                  scope === 'saved' && index > 0
                    ? savedResults.find((item) => item.guide === results[index - 1])?.entry
                    : undefined;
                const startsBlock =
                  scope === 'saved' &&
                  selectedDay !== 'all' &&
                  entry?.workoutLabel &&
                  (!previousEntry || getWorkoutSectionKey(entry) !== getWorkoutSectionKey(previousEntry));
                const saved = scope === 'saved' || isSaved(guide);
                return (
                  <Fragment key={`${guide.id}-${index}`}>
                    {startsBlock && entry && (
                      <WorkoutBlockHeading exercise={entry} className="exercise-search-workout-heading" />
                    )}
                    <ExerciseGuideCard
                      guide={guide}
                      saved={saved}
                      extra={entry?.extra}
                      sourceLabel={
                        scope === 'saved' && selectedDay !== 'all'
                          ? `Number ${entry?.order}`
                          : undefined
                      }
                      onOpen={() => setSelectedGuide({ guide, saved })}
                    />
                  </Fragment>
                );
              })}
            </div>
            {visibleCount < results.length && (
              <button
                className="exercise-load-more"
                type="button"
                onClick={() => setVisibleCount((count) => count + 18)}
              >
                Show {Math.min(18, results.length - visibleCount)} more <ChevronDown aria-hidden="true" />
              </button>
            )}
          </>
        ) : (
          libraryStatus !== 'loading' && (
            <div className="exercise-search-empty">
              <Search aria-hidden="true" />
              <h2>No exercises match</h2>
              <p>Try a shorter search or another muscle.</p>
              <button className="icon-text-button" type="button" onClick={resetFilters}>
                Clear filters
              </button>
              {scope === 'saved' && (
                <button
                  className="icon-text-button"
                  type="button"
                  onClick={() => {
                    setScope('library');
                    resetFilters();
                  }}
                >
                  Search all exercises
                </button>
              )}
            </div>
          )
        )}
      </section>

      <aside className="exercise-learning-note">
        <h2>Stretching</h2>
        <p>Warm up first, ease into each hold, and stop if it hurts.</p>
        <div className="exercise-source-links">
          <a
            href="https://www.orthoinfo.org/staying-healthy/warm-up-cool-down-and-be-flexible"
            target="_blank"
            rel="noreferrer"
          >
            Stretching basics (AAOS) <ExternalLink aria-hidden="true" />
          </a>
          <a
            href="https://www.nhs.uk/live-well/exercise/how-to-stretch-after-exercising/"
            target="_blank"
            rel="noreferrer"
          >
            Cooling down (NHS) <ExternalLink aria-hidden="true" />
          </a>
          <a href={FREE_EXERCISE_DB_PROJECT_URL} target="_blank" rel="noreferrer">
            Exercise photos <ExternalLink aria-hidden="true" />
          </a>
        </div>
      </aside>
      {selectedGuide && (
        <ExerciseGuideDialog
          guide={selectedGuide.guide}
          saved={selectedGuide.saved}
          onClose={guideSheet.close}
        />
      )}
    </div>
  );
}

function SettingsView({
  program,
  setProgram,
  onRenameTemplate,
  preferences,
  setPreferences,
  sync,
  onExport,
  onImport,
  logbookStyle,
  setLogbookStyle,
}: {
  program: ProgramByDay;
  setProgram: Dispatch<SetStateAction<ProgramByDay>>;
  onRenameTemplate: (day: SessionId, exerciseId: string, name: string) => void;
  preferences: Preferences;
  setPreferences: Dispatch<SetStateAction<Preferences>>;
  sync: GymSyncController;
  onExport: () => void;
  onImport: (file: File) => Promise<void>;
  logbookStyle: LogbookStyle;
  setLogbookStyle: (style: LogbookStyle) => void;
}) {
  const [selectedProgramDay, setSelectedProgramDay] = useState<SessionId>(() => {
    const todaySession = getSessionForDate(getTodayDateKey());
    return isSessionId(todaySession) ? todaySession : SESSION_IDS[0];
  });
  const selectedProgramDayRef = useRef<HTMLButtonElement>(null);
  const [newWorkoutName, setNewWorkoutName] = useState('');
  const [newWorkoutKind, setNewWorkoutKind] = useState<ExerciseKind>('strength');
  const [programNameDrafts, setProgramNameDrafts] = useState<Record<string, string>>({});
  const [targetDrafts, setTargetDrafts] = useState<Record<string, string>>({});
  const dayWorkouts = program[selectedProgramDay];
  const cloudImportBlocked = Boolean(sync.user && sync.status !== 'synced');

  useEffect(() => {
    const button = selectedProgramDayRef.current;
    const tabs = button?.parentElement;
    if (!button || !tabs) {
      return;
    }

    const buttonStart = button.offsetLeft;
    const buttonEnd = buttonStart + button.offsetWidth;
    const viewStart = tabs.scrollLeft;
    const viewEnd = viewStart + tabs.clientWidth;
    if (buttonStart < viewStart) {
      tabs.scrollLeft = buttonStart;
    } else if (buttonEnd > viewEnd) {
      tabs.scrollLeft = buttonEnd - tabs.clientWidth;
    }
  }, [selectedProgramDay]);

  const commitWorkoutName = (exerciseId: string, name: string) => {
    const key = `${selectedProgramDay}:${exerciseId}`;
    setProgramNameDrafts((current) => {
      const next = { ...current };
      delete next[key];
      return next;
    });
    const nextName = name.trim();
    if (!nextName || isBannedAbExercise(nextName)) {
      return;
    }
    onRenameTemplate(selectedProgramDay, exerciseId, nextName);
  };

  const targetDraftKey = (exerciseId: string, key: 'sets' | 'repMin' | 'repMax' | 'restSeconds') =>
    `${selectedProgramDay}:${exerciseId}:${key}`;

  const shownTarget = (exercise: Exercise, key: 'sets' | 'repMin' | 'repMax' | 'restSeconds') => {
    const draft = targetDrafts[targetDraftKey(exercise.id, key)];
    if (draft !== undefined) {
      return draft;
    }
    const stored = exercise.target[key];
    return stored === undefined ? '' : String(stored);
  };

  const onTargetChange = (exerciseId: string, key: 'sets' | 'repMin' | 'repMax' | 'restSeconds', value: string) => {
    const draftKey = targetDraftKey(exerciseId, key);
    if (!value.trim() || !Number.isFinite(Number(value))) {
      setTargetDrafts((current) => ({ ...current, [draftKey]: value }));
      return;
    }

    setTargetDrafts((current) => {
      if (!(draftKey in current)) {
        return current;
      }
      const next = { ...current };
      delete next[draftKey];
      return next;
    });
    updateWorkoutTarget(exerciseId, key, value);
  };

  const onTargetBlur = (exerciseId: string, key: 'sets' | 'repMin' | 'repMax' | 'restSeconds') => {
    const draftKey = targetDraftKey(exerciseId, key);
    setTargetDrafts((current) => {
      if (!(draftKey in current)) {
        return current;
      }
      const next = { ...current };
      delete next[draftKey];
      return next;
    });
  };

  const updateWorkoutKind = (exerciseId: string, kind: ExerciseKind) => {
    setProgram((current) => ({
      ...current,
      [selectedProgramDay]: current[selectedProgramDay].map((exercise) =>
        exercise.id === exerciseId
          ? { ...exercise, kind, target: createDefaultExerciseTarget(exercise.name, kind) }
          : exercise,
      ),
    }));
  };

  const updateWorkoutTarget = (
    exerciseId: string,
    key: 'sets' | 'repMin' | 'repMax' | 'restSeconds',
    value: string,
  ) => {
    const limits: Record<'sets' | 'repMin' | 'repMax' | 'restSeconds', [number, number]> = {
      sets: [1, 20],
      repMin: [1, 1000],
      repMax: [1, 1000],
      restSeconds: [0, 1800],
    };

    setProgram((current) => ({
      ...current,
      [selectedProgramDay]: current[selectedProgramDay].map((exercise) => {
        if (exercise.id !== exerciseId) {
          return exercise;
        }

        const defaults = createDefaultExerciseTarget(exercise.name, exercise.kind);
        const [minimum, maximum] = limits[key];
        const numericValue = value.trim() ? Number(value) : defaults[key] ?? minimum;
        let nextValue = Number.isFinite(numericValue)
          ? Math.min(maximum, Math.max(minimum, Math.round(numericValue)))
          : defaults[key] ?? minimum;
        const nextTarget = { ...exercise.target, [key]: nextValue };

        if (key === 'repMin' && nextTarget.repMax !== undefined && nextTarget.repMax < nextValue) {
          nextTarget.repMax = nextValue;
        }
        if (key === 'repMax' && nextTarget.repMin !== undefined && nextTarget.repMin > nextValue) {
          nextValue = nextTarget.repMin;
          nextTarget.repMax = nextValue;
        }

        return { ...exercise, target: nextTarget };
      }),
    }));
  };

  const addWorkout = () => {
    const name = newWorkoutName.trim();
    if (!name || isBannedAbExercise(name)) {
      return;
    }

    setProgram((current) => ({
      ...current,
      [selectedProgramDay]: [
        ...current[selectedProgramDay],
        {
          id: createWorkoutId(selectedProgramDay),
          day: selectedProgramDay,
          name,
          kind: newWorkoutKind,
          target: createDefaultExerciseTarget(name, newWorkoutKind),
          ...sectionFieldsForAddedExercise(current[selectedProgramDay], newWorkoutKind),
        },
      ],
    }));
    setNewWorkoutName('');
    setNewWorkoutKind('strength');
  };

  const removeWorkout = (exerciseId: string) => {
    const workout = program[selectedProgramDay].find((exercise) => exercise.id === exerciseId);
    if (workout && !window.confirm(`Remove ${workout.name} from ${selectedProgramDay}? Days you already logged keep it.`)) {
      return;
    }

    setProgram((current) => ({
      ...current,
      [selectedProgramDay]: current[selectedProgramDay].filter((exercise) => exercise.id !== exerciseId),
    }));
  };

  const moveWorkout = (exerciseId: string, direction: -1 | 1) => {
    setProgram((current) => {
      const workouts = current[selectedProgramDay];
      const currentIndex = workouts.findIndex((exercise) => exercise.id === exerciseId);
      const nextIndex = currentIndex + direction;
      if (currentIndex < 0 || nextIndex < 0 || nextIndex >= workouts.length) {
        return current;
      }

      const nextWorkouts = [...workouts];
      [nextWorkouts[currentIndex], nextWorkouts[nextIndex]] = [nextWorkouts[nextIndex], nextWorkouts[currentIndex]];
      return {
        ...current,
        [selectedProgramDay]: nextWorkouts,
      };
    });
  };

  return (
    <div className="view-stack">
      <section className="topline">
        <div>
          <h1>Settings</h1>
        </div>
        <a className="icon-text-button compact docs-link" href={`${import.meta.env.BASE_URL}documentation/`}>
          <BookOpen aria-hidden="true" />
          <span>Help</span>
        </a>
      </section>

      <div className="settings-grid">
        <section className="settings-panel">
          <div className="section-title">
            <Target aria-hidden="true" />
            <h3>Your week</h3>
          </div>
          <label className="settings-field">
            <span>Logbook layout</span>
            <select
              value={logbookStyle}
              onChange={(event) => setLogbookStyle(event.target.value === 'classic' ? 'classic' : 'diary')}
            >
              <option value="diary">Diary</option>
              <option value="classic">Table</option>
            </select>
          </label>
          <label className="settings-field">
            <span>Workouts per week</span>
            <select
              value={preferences.weeklySessionGoal}
              onChange={(event) =>
                setPreferences((current) => ({ ...current, weeklySessionGoal: Number(event.target.value) }))
              }
            >
              {[1, 2, 3, 4, 5, 6, 7].map((goal) => (
                <option key={goal} value={goal}>{goal}</option>
              ))}
            </select>
          </label>
          <label className="settings-field">
            <span>Rest between sets</span>
            <select
              value={preferences.defaultRestSeconds}
              onChange={(event) =>
                setPreferences((current) => ({ ...current, defaultRestSeconds: Number(event.target.value) }))
              }
            >
              {[30, 60, 90, 120, 180].map((seconds) => (
                <option key={seconds} value={seconds}>{seconds} seconds</option>
              ))}
            </select>
          </label>
        </section>

        <section className="settings-panel data-panel">
          <div className="section-title">
            <Database aria-hidden="true" />
            <h3>Your data</h3>
          </div>
<p>{sync.user ? 'Your workouts and plan sync to your account.' : 'Your workouts and plan are saved in this browser. To use them on another device, download a backup here and restore it there.'}</p>
          <div className="data-actions">
            <button className="icon-text-button primary" type="button" onClick={onExport}>
              <Download aria-hidden="true" />
              <span>Download backup</span>
            </button>
            <label
              className={`icon-text-button data-import ${cloudImportBlocked ? 'disabled' : ''}`}
              aria-disabled={cloudImportBlocked}
              title={cloudImportBlocked ? 'Wait for sync to finish first.' : undefined}
            >
              <Upload aria-hidden="true" />
              <span>Restore backup</span>
              <input
                type="file"
                accept="application/json,.json"
                disabled={cloudImportBlocked}
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  if (file) {
                    void onImport(file);
                  }
                  event.target.value = '';
                }}
              />
            </label>
          </div>
        </section>
      </div>

      <div className="program-editor-layout">
        <aside className="program-side-panel">
          <div className="section-title">
            <CalendarDays aria-hidden="true" />
            <h3>Your plan</h3>
          </div>
          <div className="program-day-tabs">
            {PROGRAM_SESSION_IDS.filter((day) => day !== BRIDGE_SESSION).map((day) => (
              <button
                key={day}
                ref={day === selectedProgramDay ? selectedProgramDayRef : undefined}
                className={`program-day-button ${day === selectedProgramDay ? 'active' : ''}`}
                type="button"
                aria-pressed={day === selectedProgramDay}
                onClick={() => setSelectedProgramDay(day)}
              >
                <span>{day === REST_DAY_SESSION ? 'Sat, Sun' : day.split(' ')[0]}</span>
                <strong>{day === REST_DAY_SESSION ? 'Rest' : sessionDisplayLabel(day).split(',')[0]}</strong>
              </button>
            ))}
          </div>
        </aside>

        <section className="program-editor-panel">
          <div className="program-editor-head">
            <div className="section-title">
              <ListChecks aria-hidden="true" />
              <h3>{sessionDisplayLabel(selectedProgramDay)}</h3>
            </div>
            <span>{dayWorkouts.length} exercises</span>
          </div>
          <p className="program-editor-help">
            {PROGRAM_NOTES} Changes apply from the next time this day comes up.
          </p>

          <form
            className="program-add-row"
            onSubmit={(event) => {
              event.preventDefault();
              addWorkout();
            }}
          >
            <input
              value={newWorkoutName}
              placeholder="Add exercise or activity"
              aria-label={`New exercise for ${selectedProgramDay}`}
              onChange={(event) => setNewWorkoutName(event.target.value)}
            />
            <select
              value={newWorkoutKind}
              aria-label="New workout type"
              onChange={(event) => setNewWorkoutKind(event.target.value as ExerciseKind)}
            >
              <option value="strength">Strength</option>
              <option value="stretch">Stretch</option>
            </select>
            <button className="icon-text-button compact" type="submit" disabled={!newWorkoutName.trim()}>
              <Plus aria-hidden="true" />
              <span>Add</span>
            </button>
          </form>

          <div className="program-workout-list">
            {dayWorkouts.length > 0 ? (
              dayWorkouts.map((exercise, index) => {
                const previousExercise = dayWorkouts[index - 1];
                const startsWorkoutBlock = Boolean(exercise.workoutLabel) && (
                  index === 0
                  || !previousExercise
                  || getWorkoutSectionKey(exercise) !== getWorkoutSectionKey(previousExercise)
                );

                return (
                <Fragment key={exercise.id}>
                {startsWorkoutBlock && (
                  <WorkoutBlockHeading exercise={exercise} />
                )}
                <article className="program-workout-row">
                  <div className="move-pair">
                    <button
                      className="move-mini-button"
                      type="button"
                      aria-label={`Move ${exercise.name} up`}
                      onClick={() => moveWorkout(exercise.id, -1)}
                      disabled={index === 0}
                    >
                      <ArrowUp aria-hidden="true" />
                    </button>
                    <button
                      className="move-mini-button"
                      type="button"
                      aria-label={`Move ${exercise.name} down`}
                      onClick={() => moveWorkout(exercise.id, 1)}
                      disabled={index === dayWorkouts.length - 1}
                    >
                      <ArrowDown aria-hidden="true" />
                    </button>
                  </div>
                  <div className="program-workout-content">
                    <div className="program-name-row">
                      <span className="program-name-with-extra">
                        <input
                          value={programNameDrafts[`${selectedProgramDay}:${exercise.id}`] ?? exercise.name}
                          aria-label={`Rename ${exercise.name}`}
                          onChange={(event) => {
                            const key = `${selectedProgramDay}:${exercise.id}`;
                            setProgramNameDrafts((current) => ({ ...current, [key]: event.target.value }));
                          }}
                          onBlur={(event) => commitWorkoutName(exercise.id, event.target.value)}
                          onKeyDown={(event) => {
                            if (event.key === 'Enter') {
                              event.currentTarget.blur();
                            }
                          }}
                        />
                        {exercise.extra ? <ExtraChip /> : null}
                      </span>
                      <select
                        value={exercise.kind}
                        aria-label={`Training type for ${exercise.name}`}
                        onChange={(event) => updateWorkoutKind(exercise.id, event.target.value as ExerciseKind)}
                      >
                        <option value="strength">Strength</option>
                        <option value="stretch">Stretch</option>
                      </select>
                    </div>

                    <div className="prescription-grid">
                      <label>
                        <span>{exercise.kind === 'stretch' ? 'Rounds' : 'Sets'}</span>
                        <input
                          type="number"
                          min="1"
                          max="20"
                          aria-label={`${exercise.kind === 'stretch' ? 'Rounds' : 'Sets'} for ${exercise.name}`}
                          value={shownTarget(exercise, 'sets')}
                          onChange={(event) => onTargetChange(exercise.id, 'sets', event.target.value)}
                          onBlur={() => onTargetBlur(exercise.id, 'sets')}
                        />
                      </label>
                      {exercise.kind === 'strength' && (
                        <>
                          <label>
                            <span>Rep min</span>
                            <input
                              type="number"
                              min="1"
                              aria-label={`Rep min for ${exercise.name}`}
                              value={shownTarget(exercise, 'repMin')}
                              onChange={(event) => onTargetChange(exercise.id, 'repMin', event.target.value)}
                              onBlur={() => onTargetBlur(exercise.id, 'repMin')}
                            />
                          </label>
                          <label>
                            <span>Rep max</span>
                            <input
                              type="number"
                              min="1"
                              aria-label={`Rep max for ${exercise.name}`}
                              value={shownTarget(exercise, 'repMax')}
                              onChange={(event) => onTargetChange(exercise.id, 'repMax', event.target.value)}
                              onBlur={() => onTargetBlur(exercise.id, 'repMax')}
                            />
                          </label>
                        </>
                      )}
                      <label>
                        <span>Rest sec</span>
                        <input
                          type="number"
                          min="0"
                          max="1800"
                          aria-label={`Rest seconds for ${exercise.name}`}
                          value={shownTarget(exercise, 'restSeconds')}
                          onChange={(event) => onTargetChange(exercise.id, 'restSeconds', event.target.value)}
                          onBlur={() => onTargetBlur(exercise.id, 'restSeconds')}
                        />
                      </label>
                    </div>
                  </div>
                  <button
                    className="set-remove-button"
                    type="button"
                    aria-label={`Remove ${exercise.name}`}
                    onClick={() => removeWorkout(exercise.id)}
                  >
                    <X aria-hidden="true" />
                  </button>
                </article>
                </Fragment>
                );
              })
            ) : (
              <p className="empty-note">No workouts saved for {selectedProgramDay}.</p>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}

export default function App() {
  const [todayKey, setTodayKey] = useState(() => getTodayDateKey());
  const [activeTab, setActiveTab] = useState<TabId>(() => openingRoute(window.location.hash).tab);
  const [searchQuery, setSearchQuery] = useState(() => openingRoute(window.location.hash).searchQuery);
  const [selectedDate, setSelectedDate] = useState(todayKey);
  const [program, setProgram] = useState<ProgramByDay>(() => loadProgram());
  const [logs, setLogs] = useState<LogsByDate>(() => loadLogsWithCurrentPlan(todayKey, program));
  const [preferences, setPreferences] = useState<Preferences>(() => loadPreferences());
  const [theme, setTheme] = useState<ThemeMode>(() => getStoredTheme());
  const [logbookStyle, setLogbookStyle] = useState<LogbookStyle>(() => getStoredLogbookStyle());
  const [trainingMode, setTrainingMode] = useState<TrainingMode>(() => loadTrainingMode());
  const [guideExercise, setGuideExercise] = useState<Exercise | null>(null);
  const guideSheet = useSheetHistory(Boolean(guideExercise), () => setGuideExercise(null));
  const exerciseLibrary = useExerciseLibrary();
  const sync = useGymSync({ logs, setLogs, program, setProgram, preferences, setPreferences });
  const previousActiveTab = useRef(activeTab);

  useEffect(() => {
    const refreshToday = () => setTodayKey(getTodayDateKey());
    const timer = window.setInterval(refreshToday, 60_000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (openingRoute(window.location.hash).tab === 'logbook' && window.location.hash !== '#logbook') {
      showLogbookInAddress();
    }

    let hiddenAt = 0;
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') {
        hiddenAt = Date.now();
        return;
      }
      if (!hiddenAt || Date.now() - hiddenAt < REOPEN_AFTER_MS) {
        return;
      }
      hiddenAt = 0;
      const today = getTodayDateKey();
      setTodayKey(today);
      setSelectedDate(today);
      setSearchQuery('');
      setActiveTab('logbook');
      showLogbookInAddress();
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, []);

  useEffect(() => {
    const syncHash = () => {
      const next = parseAppHash(window.location.hash);
      setActiveTab(next.tab);
      setSearchQuery(next.searchQuery);
    };
    window.addEventListener('hashchange', syncHash);
    return () => window.removeEventListener('hashchange', syncHash);
  }, []);

  useEffect(() => {
    if (previousActiveTab.current === activeTab) {
      return;
    }
    previousActiveTab.current = activeTab;

    const frame = window.requestAnimationFrame(() => {
      document.getElementById('main-content')?.focus({ preventScroll: true });
      window.scrollTo({ top: 0, behavior: 'auto' });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [activeTab]);

  useEffect(() => {
    saveLogs(logs);
  }, [logs]);

  useEffect(() => {
    try {
      window.localStorage.setItem(LOGBOOK_STYLE_STORAGE_KEY, logbookStyle);
      RETIRED_PREVIEW_KEYS.forEach((key) => window.localStorage.removeItem(key));
    } catch {
      // Private browsing can block storage. The choice still holds for this visit.
    }
  }, [logbookStyle]);

  useEffect(() => {
    saveProgram(program);
  }, [program]);

  useEffect(() => {
    savePreferences(preferences);
  }, [preferences]);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    document.body.setAttribute('data-theme', theme);
    document.documentElement.style.colorScheme = theme;
    const metaTheme = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.content = theme === 'dark' ? '#0b0c0f' : '#f2f4f7';
    }
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // Private browsing can block storage. The theme still applies for this visit.
    }
  }, [theme]);

  const navigate = (tab: TabId) => {
    setActiveTab(tab);
    setSearchQuery('');
    const nextHash = `#${tab}`;
    if (window.location.hash !== nextHash) {
      window.location.hash = tab;
    }
  };



  const updateLog = (dateKey: string, updater: (log: WorkoutLog) => WorkoutLog) => {
    setLogs((current) => {
      const currentLog = normalizeLog(dateKey, current[dateKey]);
      const nextLog = updater(currentLog);
      const exerciseSnapshot = nextLog.exerciseSnapshot
        ?? currentLog.exerciseSnapshot
        ?? cloneExercises(getProgramExercisesForDate(dateKey, program));
      return {
        ...current,
        [dateKey]: { ...nextLog, exerciseSnapshot },
      };
    });
  };

  const renameTemplateExercise = (
    session: SessionId,
    exerciseId: string,
    name: string,
    selectedWorkoutDate?: string,
  ) => {
    const nextName = name.trim();
    if (!nextName || isBannedAbExercise(nextName)) {
      return;
    }

    const templateExercise = program[session]?.find((exercise) => exercise.id === exerciseId);
    if (!templateExercise) {
      return;
    }

    const previousTemplateName = templateExercise.name;
    if (nextName === previousTemplateName) {
      return;
    }

    setProgram((current) => ({
      ...current,
      [session]: current[session].map((exercise) =>
        exercise.id === exerciseId ? { ...exercise, name: nextName } : exercise,
      ),
    }));

    setLogs((current) => {
      const next = { ...current };
      const propagationStart = selectedWorkoutDate && selectedWorkoutDate > todayKey
        ? selectedWorkoutDate
        : todayKey;
      const datesToUpdate = new Set(
        Object.keys(current).filter((loggedDate) => {
          return loggedDate >= propagationStart && getSessionForDate(loggedDate) === session;
        }),
      );
      if (selectedWorkoutDate) {
        datesToUpdate.add(selectedWorkoutDate);
      }

      datesToUpdate.forEach((loggedDate) => {
        const currentLog = normalizeLog(loggedDate, current[loggedDate]);
        const snapshot = currentLog.exerciseSnapshot
          ?? cloneExercises(getProgramExercisesForDate(loggedDate, program));
        const snapshotExercise = snapshot.find((exercise) => exercise.id === exerciseId);
        const selectedDateShouldUpdate = loggedDate === selectedWorkoutDate;
        if (
          !snapshotExercise ||
          (!selectedDateShouldUpdate && snapshotExercise.name !== previousTemplateName)
        ) {
          return;
        }

        const detail = currentLog.details[exerciseId];
        next[loggedDate] = touchLog({
          ...currentLog,
          exerciseSnapshot: snapshot.map((exercise) =>
            exercise.id === exerciseId ? { ...exercise, name: nextName } : exercise,
          ),
          details: detail
            ? {
                ...currentLog.details,
                [exerciseId]: {
                  ...detail,
                  exerciseName:
                    selectedDateShouldUpdate || detail.exerciseName === previousTemplateName
                      ? nextName
                      : detail.exerciseName,
                },
              }
            : currentLog.details,
        });
      });

      return next;
    });
  };

  const swapExerciseForDate = (dateKey: string, exercise: Exercise, alternative: Exercise) => {
    const session = getSessionForDate(dateKey);
    if (!isSessionId(session) || exercise.day !== session || alternative.day !== session) return;
    // Program holds the future default. A fresh day follows it; logged snapshots stay with their original IDs.
    setProgram((current) => ({ ...current, [session]: current[session].map((item) => item.id === exercise.id ? alternative : item) }));
    setLogs((current) => {
      const existing = current[dateKey];
      if (!existing?.exerciseSnapshot) return current;
      const snapshot = existing.exerciseSnapshot;
      if (!snapshot.some((item) => item.id === exercise.id)) return current;
      return { ...current, [dateKey]: touchLog({
        ...existing,
        exerciseSnapshot: snapshot.map((item) => item.id === exercise.id ? alternative : item),
        skipped: existing.skipped.filter((id) => id !== exercise.id),
      }) };
    });
  };

  const canRenameTemplateForDate: CanRenameTemplateForDate = (dateKey, exerciseId) => {
    const session = getSessionForDate(dateKey);
    return isSessionId(session) && program[session].some((exercise) => exercise.id === exerciseId);
  };

  const renameExerciseForDate: RenameExerciseForDate = (dateKey, exerciseId, name, scope) => {
    const nextName = name.trim();
    if (!nextName) {
      return;
    }

    const session = getSessionForDate(dateKey);
    if (scope === 'template') {
      if (isSessionId(session)) renameTemplateExercise(session, exerciseId, nextName, dateKey);
      return;
    }

    setLogs((current) => {
      const currentLog = normalizeLog(dateKey, current[dateKey]);
      const snapshot = currentLog.exerciseSnapshot
        ?? cloneExercises(getProgramExercisesForDate(dateKey, program));
      if (!snapshot.some((exercise) => exercise.id === exerciseId)) {
        return current;
      }

      const detail = currentLog.details[exerciseId];
      return {
        ...current,
        [dateKey]: touchLog({
          ...currentLog,
          exerciseSnapshot: snapshot.map((exercise) =>
            exercise.id === exerciseId ? { ...exercise, name: nextName } : exercise,
          ),
          details: detail
            ? {
                ...currentLog.details,
                [exerciseId]: { ...detail, exerciseName: nextName },
              }
            : currentLog.details,
        }),
      };
    });
  };

  const clearLog = (dateKey: string) => {
    if (!logs[dateKey]) {
      return;
    }

    const confirmed = window.confirm(
      `Clear the workout log and any one-day plan changes for ${formatDateLabel(dateKey)}? This cannot be undone.`,
    );
    if (!confirmed) {
      return;
    }

    sync.markLogDeleted(dateKey);
  };

  const openLogbook = (dateKey: string) => {
    setSelectedDate(dateKey);
    navigate('logbook');
  };

  const getExercises: GetExercisesForDate = useCallback(
    (dateKey) => {
      const exercises = resolveDayExercises(dateKey, logs[dateKey], getProgramExercisesForDate(dateKey, program));
      return dateKey >= todayKey ? moveStretchToMorning(exercises) : exercises;
    },
    [logs, program, todayKey],
  );

  const updateExerciseOrder = (dateKey: string, exerciseIds: string[]) => {
    setLogs((current) => {
      const currentLog = current[dateKey];
      const normalized = normalizeLog(dateKey, currentLog);
      const snapshot = currentLog?.exerciseSnapshot
        ?? cloneExercises(getProgramExercisesForDate(dateKey, program));

      return {
        ...current,
        [dateKey]: touchLog({
          ...normalized,
          exerciseSnapshot: applyExerciseOrder(snapshot, exerciseIds),
        }),
      };
    });
  };

  const exportBackup = () => {
    const blob = new Blob([serializeGymBackup(logs, program, preferences)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `gym-backup-${todayKey}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const importBackup = async (file: File) => {
    if (sync.user && sync.status !== 'synced') {
      window.alert('Wait for Firebase to finish syncing before importing a backup.');
      return;
    }

    let text: string;
    try {
      text = await file.text();
    } catch {
      window.alert('Could not read that file. Nothing was changed.');
      return;
    }

    const backup = parseGymBackup(text);
    if (!backup) {
      window.alert('That file is not a valid Gym backup. Nothing was changed.');
      return;
    }

    const confirmed = window.confirm(
      backupImportConfirmation(backup.exportedAt, Object.keys(logs), Object.keys(backup.logs), Boolean(sync.user)),
    );
    if (!confirmed) {
      return;
    }

    Object.keys(logs).forEach((dateKey) => {
      if (!backup.logs[dateKey]) {
        sync.markLogDeleted(dateKey);
      }
    });
    const importedAt = sync.prepareImportedLogs(Object.keys(backup.logs));
    const importedLogs = Object.fromEntries(
      Object.entries(backup.logs).map(([dateKey, log]) => [dateKey, { ...log, updatedAt: importedAt }]),
    );
    setLogs(importedLogs);
    setProgram(backup.program);
    setPreferences(backup.preferences);
  };

  return (
    <div className="app-shell">
      <a
        className="skip-link"
        href="#main-content"
        onClick={(event) => {
          event.preventDefault();
          document.getElementById('main-content')?.focus();
        }}
      >
        Skip to Gym
      </a>

      <AppHeader
        activeTab={activeTab}
        sync={sync}
        theme={theme}
        mode={trainingMode}
        onModeChange={(mode) => {
          setTrainingMode(mode);
          saveTrainingMode(mode);
          navigate('logbook');
        }}
        onNavigate={navigate}
        onThemeToggle={() => setTheme((current) => (current === 'dark' ? 'light' : 'dark'))}
      />

      <main
        id="main-content"
        className={`app-main ${activeTab === 'logbook' && trainingMode === 'gym' ? 'has-workout' : ''}`}
        tabIndex={-1}
      >
        {activeTab === 'calendar' && (
          <CalendarView
            logs={logs}
            todayKey={todayKey}
            selectedDate={selectedDate}
            getExercises={getExercises}
            setSelectedDate={setSelectedDate}
            openLogbook={openLogbook}
          />
        )}
        {activeTab === 'milestones' && logbookStyle === 'diary' && Object.values(logs).some((entry) => !entry.daySkipped && hasTrainingActivity(entry)) && (
          <DiaryProgress logs={logs} todayKey={todayKey} getExercises={getExercises} preferences={preferences} />
        )}
        {activeTab === 'milestones' && (
          <MilestonesView
            logs={logs}
            preferences={preferences}
            todayKey={todayKey}
            getExercises={getExercises}
            openLogbook={openLogbook}
            library={exerciseLibrary}
          />
        )}
        {activeTab === 'logbook' && trainingMode === 'home' && <HomeView todayKey={todayKey} />}
        {activeTab === 'logbook' && trainingMode === 'gym' && logbookStyle === 'diary' && (
          <Diary
            logs={logs}
            preferences={preferences}
            setPreferences={setPreferences}
            todayKey={todayKey}
            selectedDate={selectedDate}
            setSelectedDate={setSelectedDate}
            getExercises={getExercises}
            updateLog={updateLog}
            updateExerciseOrder={updateExerciseOrder}
            clearLog={clearLog}
            library={exerciseLibrary}
            onShowGuide={setGuideExercise}
            onSwap={swapExerciseForDate}
          />
        )}
        {activeTab === 'logbook' && trainingMode === 'gym' && logbookStyle === 'classic' && (
          <div className="classic-mobility"><MobilityCard dateKey={selectedDate} /></div>
        )}
        {activeTab === 'logbook' && trainingMode === 'gym' && logbookStyle === 'classic' && (
          <LogbookView
            logs={logs}
            preferences={preferences}
            setPreferences={setPreferences}
            todayKey={todayKey}
            selectedDate={selectedDate}
            getExercises={getExercises}
            setSelectedDate={setSelectedDate}
            updateExerciseOrder={updateExerciseOrder}
            renameExercise={renameExerciseForDate}
            canRenameTemplate={canRenameTemplateForDate}
            updateLog={updateLog}
            clearLog={clearLog}
            onSwap={swapExerciseForDate}
          />
        )}
        {activeTab === 'search' && (
          <SearchView
            key={searchQuery}
            program={program}
            logs={logs}
            todayKey={todayKey}
            initialQuery={searchQuery}
          />
        )}
        {activeTab === 'settings' && (
          <SettingsView
            program={program}
            setProgram={setProgram}
            onRenameTemplate={renameTemplateExercise}
            preferences={preferences}
            setPreferences={setPreferences}
            sync={sync}
            onExport={exportBackup}
            onImport={importBackup}
            logbookStyle={logbookStyle}
            setLogbookStyle={setLogbookStyle}
          />
        )}
      </main>

      {guideExercise && (
        <ExerciseGuideDialog
          guide={resolvePersonalExerciseGuide(
            guideExercise.name,
            exerciseLibrary,
            getExerciseKind(guideExercise) === 'stretch' ? 'stretch' : 'strength',
          )}
          saved
          onClose={guideSheet.close}
        />
      )}

      <nav className="bottom-tabs" aria-label="Gym tabs">
        {TABS.map((tab) => (
          <TabButton
            key={tab.id}
            active={activeTab === tab.id}
            icon={tab.icon}
            label={tab.label}
            onClick={() => navigate(tab.id)}
          />
        ))}
      </nav>
      {(sync.configured || sync.misconfigured) && (
        <section className="settings-owner">
          {sync.user ? (
            <>
              <p>
                Signed in as {sync.user.displayName ?? sync.user.email}.
                {sync.lastSyncedAt ? ` Last synced ${new Date(sync.lastSyncedAt).toLocaleString()}.` : ''}
              </p>
              {(sync.status === 'error' || sync.status === 'offline') && (
                <button className="icon-text-button compact" type="button" onClick={sync.retry}>Retry sync</button>
              )}
              <button className="icon-text-button compact" type="button" onClick={() => void sync.signOut()}>Sign out</button>
            </>
          ) : (
            <>
              <p>Sync between devices is only set up for the site owner.</p>
              {sync.configured && (
                <button className="icon-text-button compact" type="button" onClick={() => void sync.signIn()}>Owner sign-in</button>
              )}
            </>
          )}
          {sync.error && <p className="sync-error" role="alert">{sync.error}</p>}
        </section>
      )}
    </div>
  );
}
