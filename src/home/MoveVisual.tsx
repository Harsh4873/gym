import { useEffect, useState } from 'react';
import type { CSSProperties } from 'react';
import type { MoveVisual as MoveVisualSpec } from './homePlan';

const FRAME_MS = 1100;

export function usePrefersReducedMotion(): boolean {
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

/** Which photo of the loop to show right now. Stays on the first one when paused or when motion is turned off. */
export function usePhotoLoop(count: number, playing: boolean): number {
  const reduced = usePrefersReducedMotion();
  const [frame, setFrame] = useState(0);
  useEffect(() => {
    if (!playing || reduced || count < 2) return undefined;
    const timer = window.setInterval(() => setFrame((current) => (current + 1) % count), FRAME_MS);
    return () => window.clearInterval(timer);
  }, [count, playing, reduced]);
  return frame % Math.max(1, count);
}

/** Zoom toward the focus point, and flip the frame when its photo was taken from the other side. */
function frameStyle(zoom: number | undefined, origin: string | undefined, mirror: boolean): CSSProperties | undefined {
  const transforms = [zoom && zoom !== 1 ? `scale(${zoom})` : '', mirror ? 'scaleX(-1)' : ''].filter(Boolean);
  if (!origin && transforms.length === 0) return undefined;
  return {
    ...(origin ? { objectPosition: origin, transformOrigin: origin } : {}),
    ...(transforms.length ? { transform: transforms.join(' ') } : {}),
  };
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
  const frame = usePhotoLoop(visual.frames.length, playing);
  const { focus, mirrored = [] } = visual;
  const origin = focus ? `${focus.x * 100}% ${focus.y * 100}%` : undefined;
  return (
    <div className={`move-visual ${className}`}>
      <div className="move-photo" role="img" aria-label={`${name} demonstration`}>
        {visual.frames.map((src, index) => (
          <img
            key={src}
            src={`${import.meta.env.BASE_URL}${src}`}
            alt=""
            loading="lazy"
            draggable={false}
            className={index === frame ? 'is-shown' : ''}
            style={frameStyle(focus?.zoom, origin, mirrored.includes(index))}
          />
        ))}
      </div>
    </div>
  );
}
