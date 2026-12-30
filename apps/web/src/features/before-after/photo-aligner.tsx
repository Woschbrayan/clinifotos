import type { PhotoAngle } from '@clinifotos/shared';
import { Expand, FlipHorizontal2, Minimize2, Minus, Plus, RotateCcw } from 'lucide-react';
import { useEffect, useRef, type PointerEvent } from 'react';
import { Button } from '@/components/ui/button';
import {
  clampTransform,
  drawAligned,
  fitZoom,
  IDENTITY_TRANSFORM,
  MAX_ZOOM,
  MIN_ZOOM,
  type AlignTransform,
} from './canvas-utils';
import { FaceGuide } from './face-guide';

const PREVIEW_WIDTH = 800;
const PREVIEW_HEIGHT = 1000;

const clampZoom = (zoom: number) => Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, zoom));

interface Props {
  source: HTMLImageElement;
  transform: AlignTransform;
  onChange: (transform: AlignTransform) => void;
  angle: PhotoAngle;
  showGuide: boolean;
  ghostSrc?: string | null;
  ghostOpacity?: number;
}

/**
 * Lets the user drag, zoom (wheel / pinch / slider), rotate and mirror a photo inside the
 * standard 4:5 frame, with the face guide and an optional ghost of the reference photo on top.
 */
export function PhotoAligner({
  source,
  transform,
  onChange,
  angle,
  showGuide,
  ghostSrc,
  ghostOpacity = 0.35,
}: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const pinchDistance = useRef<number | null>(null);
  const latest = useRef(transform);
  latest.current = transform;
  const change = (next: AlignTransform) => onChange(clampTransform(source, next));
  const changeRef = useRef(change);
  changeRef.current = change;

  // React registers wheel listeners as passive, so preventDefault (to stop page scroll) needs a native one.
  useEffect(() => {
    const frame = frameRef.current;
    if (!frame) return;
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      const factor = event.deltaY < 0 ? 1.06 : 0.94;
      changeRef.current({ ...latest.current, zoom: clampZoom(latest.current.zoom * factor) });
    };
    frame.addEventListener('wheel', onWheel, { passive: false });
    return () => frame.removeEventListener('wheel', onWheel);
  }, []);

  useEffect(() => {
    const ctx = canvasRef.current?.getContext('2d');
    if (ctx) drawAligned(ctx, source, transform, PREVIEW_WIDTH, PREVIEW_HEIGHT);
  }, [source, transform]);

  function onPointerDown(event: PointerEvent<HTMLDivElement>) {
    event.currentTarget.setPointerCapture(event.pointerId);
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
  }

  function onPointerMove(event: PointerEvent<HTMLDivElement>) {
    const previous = pointers.current.get(event.pointerId);
    if (!previous) return;
    const rect = event.currentTarget.getBoundingClientRect();
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });

    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()];
      const distance = Math.hypot(a!.x - b!.x, a!.y - b!.y);
      if (pinchDistance.current) {
        change({
          ...latest.current,
          zoom: clampZoom(latest.current.zoom * (distance / pinchDistance.current)),
        });
      }
      pinchDistance.current = distance;
      return;
    }

    change({
      ...latest.current,
      x: latest.current.x + (event.clientX - previous.x) / rect.width,
      y: latest.current.y + (event.clientY - previous.y) / rect.height,
    });
  }

  function onPointerUp(event: PointerEvent<HTMLDivElement>) {
    pointers.current.delete(event.pointerId);
    if (pointers.current.size < 2) pinchDistance.current = null;
  }

  return (
    <div className="flex flex-col gap-3">
      <div
        ref={frameRef}
        className="relative aspect-[4/5] w-full cursor-grab touch-none overflow-hidden rounded-xl bg-midnight select-none active:cursor-grabbing"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
      >
        <canvas ref={canvasRef} width={PREVIEW_WIDTH} height={PREVIEW_HEIGHT} className="size-full" />
        {ghostSrc && (
          <img
            src={ghostSrc}
            alt=""
            className="pointer-events-none absolute inset-0 size-full"
            style={{ opacity: ghostOpacity }}
            draggable={false}
          />
        )}
        {showGuide && <FaceGuide angle={angle} />}
      </div>

      <div className="grid grid-cols-[auto_1fr_auto_3rem] items-center gap-x-2 gap-y-2 text-xs text-midnight/60">
        <button
          type="button"
          onClick={() => change({ ...transform, zoom: clampZoom(transform.zoom / 1.15) })}
          className="cursor-pointer rounded-md p-1 hover:bg-black/5"
          aria-label="Afastar"
        >
          <Minus className="size-4" />
        </button>
        {/* Logarithmic slider: zooming out to 30% and in to 500% feel equally precise. */}
        <input
          type="range"
          min={Math.log(MIN_ZOOM)}
          max={Math.log(MAX_ZOOM)}
          step={0.005}
          value={Math.log(transform.zoom)}
          onChange={(event) => change({ ...transform, zoom: Math.exp(Number(event.target.value)) })}
          className="accent-brand-600"
          aria-label="Zoom"
        />
        <button
          type="button"
          onClick={() => change({ ...transform, zoom: clampZoom(transform.zoom * 1.15) })}
          className="cursor-pointer rounded-md p-1 hover:bg-black/5"
          aria-label="Aproximar"
        >
          <Plus className="size-4" />
        </button>
        <span className="text-right tabular-nums">{Math.round(transform.zoom * 100)}%</span>

        <RotateCcw className="mx-1 size-4" />
        <input
          type="range"
          min={-20}
          max={20}
          step={0.5}
          value={transform.rotation}
          onChange={(event) => change({ ...transform, rotation: Number(event.target.value) })}
          onDoubleClick={() => change({ ...transform, rotation: 0 })}
          className="col-span-2 accent-brand-600"
          aria-label="Rotação"
        />
        <span className="text-right tabular-nums">{transform.rotation}°</span>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button
          size="sm"
          variant="outline"
          icon={<Minimize2 className="size-4" />}
          onClick={() => change({ ...transform, x: 0, y: 0, zoom: fitZoom(source) })}
        >
          Foto inteira
        </Button>
        <Button
          size="sm"
          variant="outline"
          icon={<Expand className="size-4" />}
          onClick={() => change({ ...transform, x: 0, y: 0, zoom: 1 })}
        >
          Preencher
        </Button>
        <Button
          size="sm"
          variant="outline"
          icon={<FlipHorizontal2 className="size-4" />}
          onClick={() => change({ ...transform, flip: !transform.flip })}
        >
          Espelhar
        </Button>
        <Button size="sm" variant="ghost" onClick={() => change(IDENTITY_TRANSFORM)}>
          Redefinir ajuste
        </Button>
      </div>
      <p className="text-xs text-midnight/50">
        Arraste para posicionar · role ou pince para aproximar/afastar até o rosto encaixar no guia. Áreas
        vazias são preenchidas com um fundo desfocado da própria foto.
      </p>
    </div>
  );
}
