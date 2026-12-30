import { MoveHorizontal } from 'lucide-react';
import { useRef, useState, type PointerEvent } from 'react';

interface Props {
  beforeUrl: string;
  afterUrl: string;
  aspectRatio: number;
}

/** Interactive overlay comparison: drag the handle to reveal before vs after. */
export function BeforeAfterSlider({ beforeUrl, afterUrl, aspectRatio }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const [position, setPosition] = useState(50);
  const dragging = useRef(false);

  function update(event: PointerEvent) {
    const rect = ref.current?.getBoundingClientRect();
    if (!rect) return;
    setPosition(Math.min(100, Math.max(0, ((event.clientX - rect.left) / rect.width) * 100)));
  }

  return (
    <div
      ref={ref}
      className="relative w-full cursor-ew-resize touch-none overflow-hidden rounded-xl select-none"
      style={{ aspectRatio }}
      onPointerDown={(event) => {
        dragging.current = true;
        event.currentTarget.setPointerCapture(event.pointerId);
        update(event);
      }}
      onPointerMove={(event) => dragging.current && update(event)}
      onPointerUp={() => (dragging.current = false)}
      onKeyDown={(event) => {
        if (event.key === 'ArrowLeft') setPosition((p) => Math.max(0, p - 2));
        if (event.key === 'ArrowRight') setPosition((p) => Math.min(100, p + 2));
      }}
      role="slider"
      tabIndex={0}
      aria-valuenow={Math.round(position)}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label="Comparar antes e depois"
    >
      <img
        src={afterUrl}
        alt="Depois"
        className="absolute inset-0 size-full object-cover"
        draggable={false}
      />
      <img
        src={beforeUrl}
        alt="Antes"
        className="absolute inset-0 size-full object-cover"
        style={{ clipPath: `inset(0 ${100 - position}% 0 0)` }}
        draggable={false}
      />
      <span className="absolute top-3 left-3 rounded-lg bg-midnight/70 px-2.5 py-1 text-xs font-semibold text-white">
        ANTES
      </span>
      <span className="absolute top-3 right-3 rounded-lg bg-midnight/70 px-2.5 py-1 text-xs font-semibold text-white">
        DEPOIS
      </span>
      <div className="absolute inset-y-0 w-0.5 bg-white shadow" style={{ left: `${position}%` }}>
        <span className="absolute top-1/2 left-1/2 flex size-10 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-white text-brand-600 shadow-lg">
          <MoveHorizontal className="size-5" />
        </span>
      </div>
    </div>
  );
}
