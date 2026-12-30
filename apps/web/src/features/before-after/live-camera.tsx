import { PHOTO_ANGLE_LABELS, PhotoAngle } from '@clinifotos/shared';
import { Check, Ghost, Grid3x3, ImageUp, RefreshCcw, RotateCcw, Timer, X, Zap, ZapOff } from 'lucide-react';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { cn } from '@/lib/utils';
import { drawAligned, FRAME_ASPECT, IDENTITY_TRANSFORM } from './canvas-utils';
import { FaceGuide, GUIDE_TIPS } from './face-guide';
import { useDeviceLevel } from './use-device-level';

const FACING_KEY = 'clinifotos.camera-facing';
const ANGLES = Object.values(PhotoAngle);
const LEVEL_TOLERANCE = 3;
const PITCH_TOLERANCE = 10;

type Facing = 'user' | 'environment';

interface Props {
  open: boolean;
  onClose: () => void;
  slotLabel: string;
  angle: PhotoAngle;
  onAngleChange: (angle: PhotoAngle) => void;
  ghostSrc?: string | null;
  onCapture: (canvas: HTMLCanvasElement, deviceTilt: number | null) => void;
  onPickFile: (file: File) => void;
}

function readFacing(): Facing {
  try {
    return localStorage.getItem(FACING_KEY) === 'user' ? 'user' : 'environment';
  } catch {
    return 'environment';
  }
}

/**
 * Full-screen live camera (mobile first): framing guide, ghost of the "before" photo,
 * level indicator from the phone's sensors, timer, flash and review before using the shot.
 */
export function LiveCamera({
  open,
  onClose,
  slotLabel,
  angle,
  onAngleChange,
  ghostSrc,
  onCapture,
  onPickFile,
}: Props) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const viewportRef = useRef<HTMLDivElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [frame, setFrame] = useState({ width: 0, height: 0 });
  const [facing, setFacing] = useState<Facing>(readFacing);
  const [error, setError] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const [torchAvailable, setTorchAvailable] = useState(false);
  const [torchOn, setTorchOn] = useState(false);
  const [showGuide, setShowGuide] = useState(true);
  const [ghostOpacity, setGhostOpacity] = useState(0.4);
  const [timer, setTimer] = useState<0 | 3 | 10>(0);
  const [countdown, setCountdown] = useState<number | null>(null);
  const [shot, setShot] = useState<{ canvas: HTMLCanvasElement; url: string; tilt: number | null } | null>(
    null,
  );
  const [flash, setFlash] = useState(false);
  const level = useDeviceLevel(open && !shot);
  const mirrored = facing === 'user';

  // Fit the largest 4:5 viewfinder in the space between the toolbars.
  useLayoutEffect(() => {
    if (!open) return;
    const element = viewportRef.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => {
      if (!entry) return;
      const { width, height } = entry.contentRect;
      const w = Math.min(width, height * FRAME_ASPECT);
      setFrame({ width: w, height: w / FRAME_ASPECT });
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previous;
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setError(null);
    setReady(false);
    setTorchOn(false);

    if (!navigator.mediaDevices?.getUserMedia) {
      setError(
        window.isSecureContext
          ? 'Este navegador não permite acesso à câmera.'
          : 'A câmera ao vivo exige conexão segura (HTTPS).',
      );
      return;
    }

    navigator.mediaDevices
      .getUserMedia({
        audio: false,
        video: { facingMode: { ideal: facing }, width: { ideal: 3840 }, height: { ideal: 2160 } },
      })
      .then((stream) => {
        if (cancelled) return stream.getTracks().forEach((track) => track.stop());
        streamRef.current = stream;
        // `torch` isn't in the DOM typings yet (Chrome/Android only).
        const capabilities = stream.getVideoTracks()[0]?.getCapabilities?.() as
          { torch?: boolean } | undefined;
        setTorchAvailable(Boolean(capabilities?.torch));
        if (videoRef.current) videoRef.current.srcObject = stream;
      })
      .catch(() =>
        setError('Não foi possível acessar a câmera. Permita o acesso nas configurações do navegador.'),
      );

    return () => {
      cancelled = true;
      streamRef.current?.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    };
  }, [open, facing]);

  useEffect(() => {
    if (!open) {
      setShot(null);
      setCountdown(null);
    }
  }, [open]);

  function switchCamera() {
    const next = facing === 'user' ? 'environment' : 'user';
    setFacing(next);
    try {
      localStorage.setItem(FACING_KEY, next);
    } catch {
      // Preference simply isn't remembered.
    }
  }

  async function toggleTorch() {
    const track = streamRef.current?.getVideoTracks()[0];
    if (!track) return;
    try {
      await track.applyConstraints({ advanced: [{ torch: !torchOn } as MediaTrackConstraintSet] });
      setTorchOn((on) => !on);
    } catch {
      setTorchAvailable(false);
    }
  }

  function takePicture() {
    const video = videoRef.current;
    if (!video?.videoWidth) return;
    // 4:5 cover-crop at the camera's native resolution: exactly what the viewfinder shows.
    const height = Math.round(Math.min(video.videoHeight, video.videoWidth / FRAME_ASPECT));
    const width = Math.round(height * FRAME_ASPECT);
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    drawAligned(canvas.getContext('2d')!, video, { ...IDENTITY_TRANSFORM, flip: mirrored }, width, height);
    navigator.vibrate?.(30);
    setFlash(true);
    window.setTimeout(() => setFlash(false), 180);
    setShot({
      canvas,
      url: canvas.toDataURL('image/jpeg', 0.9),
      tilt: level.status === 'active' ? Math.round(level.roll * 10) / 10 : null,
    });
  }

  function shutter() {
    if (countdown !== null) return;
    if (!timer) return takePicture();
    let remaining: number = timer;
    setCountdown(remaining);
    const interval = window.setInterval(() => {
      remaining -= 1;
      if (remaining <= 0) {
        window.clearInterval(interval);
        setCountdown(null);
        takePicture();
      } else {
        setCountdown(remaining);
      }
    }, 1000);
  }

  function acceptShot() {
    if (!shot) return;
    onCapture(shot.canvas, shot.tilt);
    onClose();
  }

  if (!open) return null;

  const isLevel = Math.abs(level.roll) <= LEVEL_TOLERANCE;
  const isVertical = Math.abs(level.pitch) <= PITCH_TOLERANCE;
  const toolButton =
    'flex size-10 cursor-pointer items-center justify-center rounded-full bg-white/10 text-white backdrop-blur transition hover:bg-white/20';

  return createPortal(
    <div
      className="fixed inset-0 z-[60] flex flex-col bg-black text-white select-none"
      role="dialog"
      aria-modal
    >
      {/* Top bar */}
      <div className="flex items-center gap-2 px-3 pt-[max(env(safe-area-inset-top),12px)] pb-2">
        <button onClick={onClose} className={toolButton} aria-label="Fechar câmera">
          <X className="size-5" />
        </button>
        <div className="min-w-0 flex-1 text-center">
          <p className="text-[11px] font-bold tracking-widest text-brand-300">{slotLabel}</p>
          <p className="truncate text-sm font-medium">{PHOTO_ANGLE_LABELS[angle]}</p>
        </div>
        {!shot && (
          <>
            <button
              onClick={() => setShowGuide((v) => !v)}
              className={cn(toolButton, showGuide && 'bg-brand-600 hover:bg-brand-600')}
              aria-label="Guia de enquadramento"
              aria-pressed={showGuide}
            >
              <Grid3x3 className="size-5" />
            </button>
            <button
              onClick={() => setTimer((t) => (t === 0 ? 3 : t === 3 ? 10 : 0))}
              className={cn(toolButton, 'relative', timer && 'bg-brand-600 hover:bg-brand-600')}
              aria-label={`Temporizador: ${timer ? `${timer}s` : 'desligado'}`}
            >
              <Timer className="size-5" />
              {timer > 0 && (
                <span className="absolute -right-1 -bottom-1 rounded-full bg-white px-1 text-[10px] font-bold text-midnight">
                  {timer}s
                </span>
              )}
            </button>
            {torchAvailable && (
              <button
                onClick={toggleTorch}
                className={toolButton}
                aria-label="Lanterna"
                aria-pressed={torchOn}
              >
                {torchOn ? <Zap className="size-5 text-amber-300" /> : <ZapOff className="size-5" />}
              </button>
            )}
          </>
        )}
      </div>

      {/* Viewfinder */}
      <div ref={viewportRef} className="relative flex min-h-0 flex-1 items-center justify-center px-2">
        <div
          className="relative overflow-hidden rounded-2xl bg-neutral-900"
          style={{ width: frame.width, height: frame.height }}
        >
          {error ? (
            <div className="flex size-full flex-col items-center justify-center gap-4 p-6 text-center">
              <p className="text-sm text-white/80">{error}</p>
              <label className="inline-flex h-11 cursor-pointer items-center gap-2 rounded-xl bg-brand-600 px-4 text-sm font-medium">
                <ImageUp className="size-4" /> Usar câmera do aparelho
                <input
                  type="file"
                  accept="image/*"
                  capture="environment"
                  className="sr-only"
                  onChange={(event) => {
                    const file = event.target.files?.[0];
                    if (file) {
                      onPickFile(file);
                      onClose();
                    }
                  }}
                />
              </label>
            </div>
          ) : (
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              onLoadedMetadata={() => setReady(true)}
              className={cn('size-full object-cover', shot && 'invisible')}
              style={{ transform: mirrored ? 'scaleX(-1)' : undefined }}
            />
          )}

          {shot ? (
            <img src={shot.url} alt="Foto capturada" className="absolute inset-0 size-full object-cover" />
          ) : (
            <>
              {ghostSrc && (
                <img
                  src={ghostSrc}
                  alt=""
                  className="pointer-events-none absolute inset-0 size-full"
                  style={{ opacity: ghostOpacity }}
                />
              )}
              {showGuide && <FaceGuide angle={angle} />}
            </>
          )}

          {!shot && !error && level.status === 'active' && (
            <div className="pointer-events-none absolute inset-x-0 top-3 flex justify-center">
              <span
                className={cn(
                  'flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium backdrop-blur',
                  isLevel && isVertical ? 'bg-emerald-500/85' : 'bg-amber-500/90',
                )}
              >
                {isLevel && isVertical ? (
                  <>
                    <Check className="size-3.5" /> Nivelado
                  </>
                ) : !isLevel ? (
                  `Endireite o aparelho · ${Math.round(Math.abs(level.roll))}°`
                ) : (
                  'Segure o aparelho na vertical'
                )}
              </span>
            </div>
          )}
          {!shot && !error && level.status === 'needs-permission' && (
            <button
              onClick={level.requestPermission}
              className="absolute inset-x-0 top-3 mx-auto w-fit cursor-pointer rounded-full bg-black/50 px-3 py-1 text-xs backdrop-blur"
            >
              Ativar nivelador
            </button>
          )}

          {countdown !== null && (
            <div className="absolute inset-0 flex items-center justify-center bg-black/20 text-8xl font-light">
              {countdown}
            </div>
          )}
          {flash && <div className="absolute inset-0 bg-white" />}
          {!ready && !error && !shot && (
            <div className="absolute inset-0 flex items-center justify-center text-sm text-white/60">
              Abrindo câmera…
            </div>
          )}
        </div>
      </div>

      {/* Bottom controls */}
      <div className="flex flex-col gap-3 px-4 pt-3 pb-[max(env(safe-area-inset-bottom),16px)]">
        {shot ? (
          <div className="grid grid-cols-2 gap-3">
            <button
              onClick={() => setShot(null)}
              className="flex h-12 cursor-pointer items-center justify-center gap-2 rounded-2xl bg-white/10 font-medium"
            >
              <RotateCcw className="size-4" /> Repetir
            </button>
            <button
              onClick={acceptShot}
              className="flex h-12 cursor-pointer items-center justify-center gap-2 rounded-2xl bg-brand-600 font-semibold"
            >
              <Check className="size-5" /> Usar foto
            </button>
          </div>
        ) : (
          <>
            <p className="text-center text-xs text-white/60">{GUIDE_TIPS[angle]}</p>
            {ghostSrc && (
              <label className="flex items-center gap-3 text-xs text-white/80">
                <Ghost className="size-4" />
                <input
                  type="range"
                  min={0}
                  max={0.8}
                  step={0.05}
                  value={ghostOpacity}
                  onChange={(event) => setGhostOpacity(Number(event.target.value))}
                  className="flex-1 accent-brand-400"
                  aria-label="Opacidade do fantasma"
                />
              </label>
            )}
            <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none]">
              {ANGLES.map((value) => (
                <button
                  key={value}
                  onClick={() => onAngleChange(value)}
                  className={cn(
                    'shrink-0 cursor-pointer rounded-full px-3 py-1 text-xs font-medium whitespace-nowrap',
                    angle === value ? 'bg-white text-midnight' : 'bg-white/10 text-white/80',
                  )}
                >
                  {PHOTO_ANGLE_LABELS[value]}
                </button>
              ))}
            </div>
            <div className="flex items-center justify-between px-4">
              <label className={cn(toolButton, 'size-12')} aria-label="Escolher da galeria">
                <ImageUp className="size-5" />
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="sr-only"
                  onChange={(event) => {
                    const file = event.target.files?.[0];
                    if (file) {
                      onPickFile(file);
                      onClose();
                    }
                  }}
                />
              </label>
              <button
                onClick={shutter}
                disabled={!ready || Boolean(error)}
                className="flex size-[76px] cursor-pointer items-center justify-center rounded-full border-4 border-white transition active:scale-95 disabled:opacity-40"
                aria-label="Tirar foto"
              >
                <span
                  className={cn(
                    'size-[60px] rounded-full transition',
                    isLevel || level.status !== 'active' ? 'bg-white' : 'bg-amber-200',
                  )}
                />
              </button>
              <button onClick={switchCamera} className={cn(toolButton, 'size-12')} aria-label="Trocar câmera">
                <RefreshCcw className="size-5" />
              </button>
            </div>
          </>
        )}
      </div>
    </div>,
    document.body,
  );
}
