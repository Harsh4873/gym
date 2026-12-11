import { describe, expect, it } from 'vitest';
import {
  DEFAULT_LAYOUT,
  LAYOUT_STORAGE_KEY,
  LOGBOOK_BLOCKS,
  dropIndexForPointer,
  loadLayout,
  moveBlock,
  normalizeLayout,
  saveLayout,
  toggleBlockHidden,
} from './layout';

function memoryStorage(initial: Record<string, string> = {}) {
  const data = { ...initial };
  return {
    data,
    getItem: (key: string) => (key in data ? data[key] : null),
    setItem: (key: string, value: string) => {
      data[key] = value;
    },
  };
}

describe('logbook block layout', () => {
  it('starts with every block visible in the default order', () => {
    expect(loadLayout(memoryStorage())).toEqual({ order: LOGBOOK_BLOCKS.map((block) => block.id), hidden: [] });
  });

  it('drops unknown ids, removes duplicates and adds blocks that are new since the save', () => {
    const layout = normalizeLayout({ order: ['notes', 'bogus', 'notes', 'exercises'], hidden: ['bogus', 'timer'] });
    expect(layout.order.slice(0, 2)).toEqual(['notes', 'exercises']);
    expect(new Set(layout.order).size).toBe(LOGBOOK_BLOCKS.length);
    expect(layout.hidden).toEqual(['timer']);
  });

  it('never hides the session or exercise blocks', () => {
    expect(normalizeLayout({ hidden: ['session', 'exercises'] }).hidden).toEqual([]);
    expect(toggleBlockHidden(DEFAULT_LAYOUT, 'exercises')).toBe(DEFAULT_LAYOUT);
    expect(toggleBlockHidden(DEFAULT_LAYOUT, 'recent').hidden).toEqual(['recent']);
    expect(toggleBlockHidden({ ...DEFAULT_LAYOUT, hidden: ['recent'] }, 'recent').hidden).toEqual([]);
  });

  it('moves a block and clamps the target slot', () => {
    const moved = moveBlock(DEFAULT_LAYOUT, 'recent', 0);
    expect(moved.order[0]).toBe('recent');
    const last = moveBlock(DEFAULT_LAYOUT, 'session', 99).order;
    expect(last[last.length - 1]).toBe('session');
  });

  it('saves to its own key and reads back, and survives bad JSON', () => {
    const storage = memoryStorage();
    saveLayout(moveBlock(DEFAULT_LAYOUT, 'notes', 0), storage);
    expect(Object.keys(storage.data)).toEqual([LAYOUT_STORAGE_KEY]);
    expect(loadLayout(storage).order[0]).toBe('notes');
    expect(loadLayout(memoryStorage({ [LAYOUT_STORAGE_KEY]: '{oops' }))).toEqual(normalizeLayout(DEFAULT_LAYOUT));
  });

  it('works out the drop slot from the pointer position', () => {
    const mids = [50, 150, 250, 350];
    expect(dropIndexForPointer(10, mids, 2)).toBe(0);
    expect(dropIndexForPointer(200, mids, 0)).toBe(1);
    expect(dropIndexForPointer(400, mids, 0)).toBe(3);
    expect(dropIndexForPointer(260, mids, 2)).toBe(2);
  });
});
