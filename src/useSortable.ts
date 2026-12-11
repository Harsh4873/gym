import { useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from 'react';
import { dropIndexForPointer } from './layout';

interface DragState<T extends string> {
  id: T;
  from: number;
  to: number;
  dy: number;
  height: number;
}

const EDGE = 72;

/**
 * Pointer-based drag to reorder. Works with mouse, pen and touch because it uses
 * pointer capture on the handle instead of HTML5 drag and drop, which phones ignore.
 */
export function useSortable<T extends string>(ids: T[], onMove: (id: T, toIndex: number) => void) {
  const elements = useRef(new Map<T, HTMLElement>());
  const geometry = useRef<{ startY: number; startScroll: number; mids: number[] } | null>(null);
  const [drag, setDrag] = useState<DragState<T> | null>(null);
  const dragRef = useRef<DragState<T> | null>(null);
  const scrollTimer = useRef<number | null>(null);

  const update = (next: DragState<T> | null) => {
    dragRef.current = next;
    setDrag(next);
  };

  const stopScroll = () => {
    if (scrollTimer.current !== null) {
      window.clearInterval(scrollTimer.current);
      scrollTimer.current = null;
    }
  };

  const track = (clientY: number) => {
    const current = dragRef.current;
    const geo = geometry.current;
    if (!current || !geo) return;
    const scrollDelta = window.scrollY - geo.startScroll;
    const docY = clientY + window.scrollY;
    const to = dropIndexForPointer(docY, geo.mids, current.from);
    update({ ...current, dy: clientY - geo.startY + scrollDelta, to });
  };

  const register = (id: T) => (element: HTMLElement | null) => {
    if (element) elements.current.set(id, element);
    else elements.current.delete(id);
  };

  const finish = (commit: boolean) => {
    stopScroll();
    const current = dragRef.current;
    geometry.current = null;
    update(null);
    if (commit && current && current.to !== current.from) {
      onMove(current.id, current.to);
    }
  };

  const handleProps = (id: T) => ({
    onPointerDown: (event: PointerEvent<HTMLElement>) => {
      if (event.pointerType === 'mouse' && event.button !== 0) return;
      const element = elements.current.get(id);
      if (!element) return;
      event.preventDefault();
      event.stopPropagation();
      event.currentTarget.setPointerCapture?.(event.pointerId);
      const mids = ids.map((itemId) => {
        const rect = elements.current.get(itemId)?.getBoundingClientRect();
        return rect ? rect.top + window.scrollY + rect.height / 2 : 0;
      });
      const rect = element.getBoundingClientRect();
      const from = ids.indexOf(id);
      const next = ids[from + 1] ? elements.current.get(ids[from + 1])?.getBoundingClientRect() : undefined;
      const gap = next ? Math.max(0, next.top - rect.bottom) : 12;
      geometry.current = { startY: event.clientY, startScroll: window.scrollY, mids };
      update({ id, from, to: from, dy: 0, height: rect.height + gap });
    },
    onPointerMove: (event: PointerEvent<HTMLElement>) => {
      if (dragRef.current?.id !== id) return;
      event.preventDefault();
      track(event.clientY);
      stopScroll();
      const direction = event.clientY < EDGE ? -1 : event.clientY > window.innerHeight - EDGE ? 1 : 0;
      if (direction !== 0) {
        const clientY = event.clientY;
        scrollTimer.current = window.setInterval(() => {
          window.scrollBy(0, direction * 12);
          track(clientY);
        }, 16);
      }
    },
    onPointerUp: () => {
      if (dragRef.current?.id === id) finish(true);
    },
    onPointerCancel: () => {
      if (dragRef.current?.id === id) finish(false);
    },
    onLostPointerCapture: () => {
      if (dragRef.current?.id === id) finish(true);
    },
    onKeyDown: (event: KeyboardEvent<HTMLElement>) => {
      const index = ids.indexOf(id);
      if (event.key === 'ArrowUp' && index > 0) {
        event.preventDefault();
        onMove(id, index - 1);
      } else if (event.key === 'ArrowDown' && index < ids.length - 1) {
        event.preventDefault();
        onMove(id, index + 1);
      }
    },
    style: { touchAction: 'none' } as CSSProperties,
  });

  const itemStyle = (id: T): CSSProperties | undefined => {
    if (!drag) return undefined;
    const index = ids.indexOf(id);
    if (id === drag.id) {
      return { transform: `translateY(${drag.dy}px)`, zIndex: 30, transition: 'none', position: 'relative' };
    }
    if (drag.from < drag.to && index > drag.from && index <= drag.to) {
      return { transform: `translateY(${-drag.height}px)` };
    }
    if (drag.from > drag.to && index >= drag.to && index < drag.from) {
      return { transform: `translateY(${drag.height}px)` };
    }
    return { transform: 'translateY(0)' };
  };

  return { register, handleProps, itemStyle, draggingId: drag?.id ?? null };
}
