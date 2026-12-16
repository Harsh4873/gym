/** Logbook blocks the owner can drag into any order or hide. Kept in this browser only. */
export type BlockId = 'session' | 'timer' | 'cycle' | 'exercises' | 'notes' | 'recent';

export interface BlockDefinition {
  id: BlockId;
  label: string;
  /** Required blocks can move but never hide. */
  required?: boolean;
}

export const LOGBOOK_BLOCKS: BlockDefinition[] = [
  { id: 'session', label: 'Session', required: true },
  { id: 'cycle', label: 'Training cycle' },
  { id: 'timer', label: 'Rest timer' },
  { id: 'exercises', label: 'Exercises', required: true },
  { id: 'notes', label: 'Notes' },
  { id: 'recent', label: 'Recent days' },
];

export interface BoardLayout {
  order: BlockId[];
  hidden: BlockId[];
}

export const LAYOUT_STORAGE_KEY = 'harsh-gym-layout-v1';

export const DEFAULT_LAYOUT: BoardLayout = {
  order: LOGBOOK_BLOCKS.map((block) => block.id),
  hidden: [],
};

const KNOWN = new Set<BlockId>(LOGBOOK_BLOCKS.map((block) => block.id));
const REQUIRED = new Set<BlockId>(LOGBOOK_BLOCKS.filter((block) => block.required).map((block) => block.id));

function isBlockId(value: unknown): value is BlockId {
  return typeof value === 'string' && KNOWN.has(value as BlockId);
}

/** Drops unknown ids and duplicates, appends blocks added since the layout was saved. */
export function normalizeLayout(raw: unknown): BoardLayout {
  const source = raw && typeof raw === 'object' ? (raw as Partial<Record<keyof BoardLayout, unknown>>) : {};
  const order: BlockId[] = [];
  if (Array.isArray(source.order)) {
    for (const id of source.order) {
      if (isBlockId(id) && !order.includes(id)) order.push(id);
    }
  }
  for (const block of LOGBOOK_BLOCKS) {
    if (!order.includes(block.id)) order.push(block.id);
  }
  const hidden: BlockId[] = [];
  if (Array.isArray(source.hidden)) {
    for (const id of source.hidden) {
      if (isBlockId(id) && !REQUIRED.has(id) && !hidden.includes(id)) hidden.push(id);
    }
  }
  return { order, hidden };
}

export function moveBlock(layout: BoardLayout, id: BlockId, toIndex: number): BoardLayout {
  const from = layout.order.indexOf(id);
  if (from === -1) return layout;
  const target = Math.max(0, Math.min(layout.order.length - 1, toIndex));
  if (target === from) return layout;
  const order = layout.order.filter((item) => item !== id);
  order.splice(target, 0, id);
  return { ...layout, order };
}

export function toggleBlockHidden(layout: BoardLayout, id: BlockId): BoardLayout {
  if (REQUIRED.has(id)) return layout;
  return layout.hidden.includes(id)
    ? { ...layout, hidden: layout.hidden.filter((item) => item !== id) }
    : { ...layout, hidden: [...layout.hidden, id] };
}

export function loadLayout(storage: Pick<Storage, 'getItem'> | undefined = globalThis.localStorage): BoardLayout {
  try {
    const raw = storage?.getItem(LAYOUT_STORAGE_KEY);
    return raw ? normalizeLayout(JSON.parse(raw)) : normalizeLayout(DEFAULT_LAYOUT);
  } catch {
    return normalizeLayout(DEFAULT_LAYOUT);
  }
}

export function saveLayout(layout: BoardLayout, storage: Pick<Storage, 'setItem'> | undefined = globalThis.localStorage): void {
  try {
    storage?.setItem(LAYOUT_STORAGE_KEY, JSON.stringify(normalizeLayout(layout)));
  } catch {
    // Private mode or a full quota: the layout simply is not kept.
  }
}

/** Index a dragged block should land at, given the pointer's Y and each block's vertical midpoint. */
export function dropIndexForPointer(pointerY: number, midpoints: number[], fromIndex: number): number {
  let index = midpoints.findIndex((mid) => pointerY < mid);
  if (index === -1) index = midpoints.length;
  // Removing the dragged block shifts later slots up by one.
  return index > fromIndex ? index - 1 : index;
}
