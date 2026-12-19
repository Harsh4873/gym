import { useEffect, useMemo, useRef, useState } from 'react';
import { FIGURES, figureShapes, figureViewBox, type Shape } from './figures';
import type { MoveVisual as MoveVisualSpec } from './homePlan';

const FRAME_MS = 1000;

function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState(() =>
    typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true);
  useEffect(() => {
    const query = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    if (!query) return undefined;
    const update = () => setReduced(query.matches);
    query.addEventListener?.('change', update);
    return () => query.removeEventListener?.('change', update);
  }, []);
  return reduced;
}

function ShapeEl({ shape }: { shape: Shape }) {
  if (shape.type === 'line') {
    return (
      <polyline
        className={`fig-${shape.tone}`}
        points={shape.points.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ')}
        strokeWidth={shape.width}
        fill="none"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    );
  }
  if (shape.type === 'circle') {
    return <circle className={`fig-${shape.tone} fig-fill`} cx={shape.c[0]} cy={shape.c[1]} r={shape.r} />;
  }
  return <rect className={`fig-${shape.tone} fig-fill`} x={shape.x} y={shape.y} width={shape.w} height={shape.h} rx={2} />;
}

function FigureVisual({ id, playing, label }: { id: string; playing: boolean; label: string }) {
  const spec = FIGURES[id];
  const reduced = usePrefersReducedMotion();
  const [cycle, setCycle] = useState(0.25);
  const start = useRef<number | null>(null);
  const viewBox = useMemo(() => figureViewBox(spec).map((value) => value.toFixed(1)).join(' '), [spec]);

  useEffect(() => {
    if (!playing || reduced) return undefined;
    let frame = 0;
    const tempo = (spec.tempo ?? 2) * 1000;
    const tick = (now: number) => {
      if (start.current === null) start.current = now;
      setCycle(((now - start.current) / tempo) % 1);
      frame = window.requestAnimationFrame(tick);
    };
    frame = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(frame);
  }, [playing, reduced, spec]);

  return (
    <svg className="move-figure" viewBox={viewBox} preserveAspectRatio="xMidYMid meet" role="img" aria-label={label}>
      {figureShapes(spec, reduced ? 0.25 : cycle).map((shape, index) => (
        <ShapeEl key={index} shape={shape} />
      ))}
    </svg>
  );
}

function PhotoVisual({ frames, playing, label }: { frames: string[]; playing: boolean; label: string }) {
  const reduced = usePrefersReducedMotion();
  const [frame, setFrame] = useState(0);
  useEffect(() => {
    if (!playing || reduced || frames.length < 2) return undefined;
    const timer = window.setInterval(() => setFrame((current) => (current + 1) % frames.length), FRAME_MS);
    return () => window.clearInterval(timer);
  }, [frames.length, playing, reduced]);

  return (
    <div className="move-photo" role="img" aria-label={label}>
      {frames.map((src, index) => (
        <img
          key={src}
          src={`${import.meta.env.BASE_URL}${src}`}
          alt=""
          loading="lazy"
          draggable={false}
          className={index === frame ? 'is-shown' : ''}
        />
      ))}
    </div>
  );
}

export function MoveVisual({
  visual,
  name,
  playing = true,
  className = '',
}: {
  visual: MoveVisualSpec;
  name: string;
  playing?: boolean;
  className?: string;
}) {
  return (
    <div className={`move-visual ${visual.kind === 'figure' ? 'is-figure' : 'is-photo'} ${className}`}>
      {visual.kind === 'figure'
        ? <FigureVisual id={visual.id} playing={playing} label={`${name} demonstration`} />
        : <PhotoVisual frames={visual.frames} playing={playing} label={`${name} demonstration`} />}
    </div>
  );
}
