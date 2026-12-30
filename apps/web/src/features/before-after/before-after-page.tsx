import {
  ComparisonLayout,
  PHOTO_ANGLE_LABELS,
  PhotoAngle,
  type PhotoDto,
  type SessionDto,
} from '@clinifotos/shared';
import {
  ArrowLeft,
  ArrowLeftRight,
  Camera,
  Check,
  ChevronLeft,
  ChevronRight,
  Download,
  Ghost,
  Grid3x3,
  Images,
  Save,
  Share2,
  ShieldAlert,
  Upload,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Checkbox, Field, Input, Select } from '@/components/ui/form';
import { Card, PageLoader } from '@/components/ui/misc';
import { ConsentModal } from '@/features/consents/consent-modal';
import { usePatient } from '@/features/patients/api';
import {
  useComparisons,
  useCreateComparison,
  usePatientPhotos,
  useSaveSession,
  useSessions,
  useUploadPhoto,
} from '@/features/sessions/api';
import { useClinic } from '@/features/settings/api';
import { errorMessage } from '@/lib/api';
import { cn, formatDate } from '@/lib/utils';
import {
  canvasToBlob,
  drawAligned,
  IDENTITY_TRANSFORM,
  isIdentity,
  loadFile,
  loadImage,
  renderAlignedCanvas,
  type AlignTransform,
} from './canvas-utils';
import { composeBeforeAfter, ensureFonts } from './compose';
import { ExportPanel } from './export-panel';
import { useExportSettings } from './export-settings';
import { GUIDE_TIPS } from './face-guide';
import { LiveCamera } from './live-camera';
import { PhotoAligner } from './photo-aligner';
import { PhotoPickerModal } from './photo-picker-modal';

type SlotKey = 'before' | 'after';

interface Slot {
  image: HTMLImageElement | null;
  transform: AlignTransform;
  /** Set when the photo comes from the patient's record (reused as-is if not re-aligned). */
  photo: PhotoDto | null;
  date: string;
  /** Target session for new uploads; empty = create a new session on save. */
  sessionId: string;
  /** Phone roll at capture time (live camera only), stored with the photo. */
  deviceTilt: number | null;
}

/** On phones the editor is a 3-step flow; on desktop everything is shown side by side. */
type Step = SlotKey | 'result';

const today = () => new Date().toISOString().slice(0, 10);
const emptySlot = (): Slot => ({
  image: null,
  transform: IDENTITY_TRANSFORM,
  photo: null,
  date: today(),
  sessionId: '',
  deviceTilt: null,
});

const SLOT_LABEL: Record<SlotKey, string> = { before: 'ANTES', after: 'DEPOIS' };
const ANGLES = Object.values(PhotoAngle);

/** Small aligned render used for the ghost overlay and the live result preview. */
function renderPreview(slot: Slot) {
  if (!slot.image) return null;
  const canvas = document.createElement('canvas');
  canvas.width = 400;
  canvas.height = 500;
  drawAligned(canvas.getContext('2d')!, slot.image, slot.transform, 400, 500);
  return canvas;
}

export function BeforeAfterPage() {
  const { id = '' } = useParams();
  const [params] = useSearchParams();
  const navigate = useNavigate();

  const patient = usePatient(id);
  const photos = usePatientPhotos(id);
  const sessions = useSessions(id);
  const comparisons = useComparisons(id);
  const clinic = useClinic();
  const uploadPhoto = useUploadPhoto(id);
  const createSession = useSaveSession(id);
  const createComparison = useCreateComparison(id);

  const [angle, setAngle] = useState<PhotoAngle>(PhotoAngle.FRONTAL);
  const [slots, setSlots] = useState<Record<SlotKey, Slot>>({ before: emptySlot(), after: emptySlot() });
  const [showGuide, setShowGuide] = useState(true);
  const [ghostEnabled, setGhostEnabled] = useState(true);
  const [ghostOpacity, setGhostOpacity] = useState(0.35);
  const [exportSettings, updateExport] = useExportSettings();
  const [logo, setLogo] = useState<HTMLImageElement | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [ghostUrl, setGhostUrl] = useState<string | null>(null);
  const [picker, setPicker] = useState<SlotKey | null>(null);
  const [camera, setCamera] = useState<SlotKey | null>(null);
  const [consentOpen, setConsentOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [step, setStep] = useState<Step>('before');
  const preloaded = useRef(false);

  const updateSlot = (key: SlotKey, patch: Partial<Slot>) =>
    setSlots((current) => ({ ...current, [key]: { ...current[key], ...patch } }));

  async function setFromPhoto(key: SlotKey, photo: PhotoDto) {
    try {
      const image = await loadImage(photo.url);
      updateSlot(key, {
        image,
        photo,
        transform: IDENTITY_TRANSFORM,
        date: photo.capturedAt.slice(0, 10),
        sessionId: photo.sessionId,
        deviceTilt: null,
      });
      setAngle(photo.angle);
    } catch (error) {
      toast.error(errorMessage(error));
    }
  }

  async function setFromFile(key: SlotKey, file: File) {
    try {
      const image = await loadFile(file);
      updateSlot(key, {
        image,
        photo: null,
        transform: IDENTITY_TRANSFORM,
        date: new Date(file.lastModified).toISOString().slice(0, 10),
        deviceTilt: null,
      });
    } catch (error) {
      toast.error(errorMessage(error));
    }
  }

  /** Live shots are already framed with the guide, so the phone flow moves straight to the next step. */
  async function setFromCamera(key: SlotKey, canvas: HTMLCanvasElement, deviceTilt: number | null) {
    const image = await loadImage(canvas.toDataURL('image/png'));
    updateSlot(key, { image, photo: null, transform: IDENTITY_TRANSFORM, date: today(), deviceTilt });
    setStep(key === 'before' ? 'after' : 'result');
    window.scrollTo({ top: 0 });
  }

  // Open a saved comparison (?comparacao=<id>) for re-export or adjustments.
  useEffect(() => {
    const comparisonId = params.get('comparacao');
    if (preloaded.current || !comparisonId || !comparisons.data) return;
    const comparison = comparisons.data.find((c) => c.id === comparisonId);
    if (!comparison) return;
    preloaded.current = true;
    updateExport({
      direction: comparison.layout === ComparisonLayout.STACKED ? 'vertical' : 'horizontal',
      borderWidth: comparison.borderWidth,
      borderColor: comparison.borderColor,
    });
    void setFromPhoto('before', comparison.before);
    void setFromPhoto('after', comparison.after);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params, comparisons.data]);

  useEffect(() => {
    if (!clinic.data?.logoUrl) return setLogo(null);
    loadImage(clinic.data.logoUrl).then(setLogo, () => setLogo(null));
  }, [clinic.data?.logoUrl]);

  // Ghost = the aligned "before", so the "after" can be matched to it pixel by pixel.
  useEffect(() => {
    const frame = requestAnimationFrame(() =>
      setGhostUrl(renderPreview(slots.before)?.toDataURL('image/png') ?? null),
    );
    return () => cancelAnimationFrame(frame);
  }, [slots.before]);

  /** Builds the montage straight from the original photos (preview uses a reduced scale). */
  function compose(scale = 1) {
    const brandingText = clinic.data?.instagram || clinic.data?.name || undefined;
    return composeBeforeAfter({
      before: {
        source: slots.before.image!,
        transform: slots.before.transform,
        label: SLOT_LABEL.before,
        caption: formatDate(slots.before.date),
      },
      after: {
        source: slots.after.image!,
        transform: slots.after.transform,
        label: SLOT_LABEL.after,
        caption: formatDate(slots.after.date),
      },
      format: exportSettings.format,
      template: exportSettings.template,
      direction: exportSettings.direction,
      borderWidth: exportSettings.borderWidth,
      borderColor: exportSettings.borderColor,
      showLabels: exportSettings.showLabels,
      title: exportSettings.title,
      branding: { enabled: exportSettings.showBranding, logo, text: brandingText },
      watermark: exportSettings.watermark,
      scale,
    });
  }

  useEffect(() => {
    if (!slots.before.image || !slots.after.image) return setPreviewUrl(null);
    const frame = requestAnimationFrame(() => {
      const canvas = compose(0.3);
      setPreviewUrl(canvas.toDataURL('image/jpeg', 0.9));
    });
    return () => cancelAnimationFrame(frame);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slots, exportSettings, logo, clinic.data]);

  // Re-render the preview once the brand font has loaded.
  useEffect(() => {
    void ensureFonts().then(() => setSlots((current) => ({ ...current })));
  }, []);

  const ready = Boolean(slots.before.image && slots.after.image);
  const datesReversed = ready && slots.after.date < slots.before.date;
  const needsUpload = (slot: Slot) => !slot.photo || !isIdentity(slot.transform);

  function swapSlots() {
    setSlots((current) => ({ before: current.after, after: current.before }));
  }

  async function exportBlob() {
    await ensureFonts();
    const canvas = compose(1);
    return exportSettings.fileType === 'png'
      ? canvasToBlob(canvas, 'image/png')
      : canvasToBlob(canvas, 'image/jpeg', 0.97);
  }

  const extension = exportSettings.fileType === 'png' ? 'png' : 'jpg';
  const fileName = `antes-depois-${patient.data?.fullName.toLowerCase().replace(/\s+/g, '-') ?? 'paciente'}-${exportSettings.format}.${extension}`;

  async function download() {
    setExporting(true);
    try {
      const blob = await exportBlob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = fileName;
      link.click();
      URL.revokeObjectURL(url);
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setExporting(false);
    }
  }

  async function share() {
    try {
      const blob = await exportBlob();
      const file = new File([blob], fileName, { type: blob.type });
      await navigator.share({ files: [file], title: 'Antes e depois' });
    } catch (error) {
      if ((error as Error).name !== 'AbortError') toast.error(errorMessage(error));
    }
  }

  /** Uploads new/re-aligned photos (creating sessions when needed) and stores the comparison. */
  async function save() {
    if (!ready || !patient.data) return;
    if ((needsUpload(slots.before) || needsUpload(slots.after)) && !patient.data.hasConsent) {
      toast.info('Registre o consentimento LGPD antes de salvar novas fotos.');
      setConsentOpen(true);
      return;
    }

    setSaving(true);
    try {
      const createdSessions = new Map<string, SessionDto>();

      async function persist(key: SlotKey): Promise<string> {
        const slot = slots[key];
        if (!needsUpload(slot)) return slot.photo!.id;

        let sessionId = slot.sessionId;
        if (!sessionId) {
          const existing = createdSessions.get(slot.date);
          const session =
            existing ??
            (await createSession.mutateAsync({
              title: 'Registro fotográfico',
              performedAt: slot.date,
              treatedAreas: [],
            }));
          createdSessions.set(slot.date, session);
          sessionId = session.id;
        }

        const blob = await canvasToBlob(renderAlignedCanvas(slot.image!, slot.transform));
        const file = new File([blob], `${key}.jpg`, { type: 'image/jpeg' });
        const photo = await uploadPhoto.mutateAsync({
          sessionId,
          file,
          fields: {
            angle,
            capturedAt: new Date(`${slot.date}T12:00:00`).toISOString(),
            deviceTilt: slot.deviceTilt ?? undefined,
          },
        });
        return photo.id;
      }

      const beforePhotoId = await persist('before');
      const afterPhotoId = await persist('after');
      await createComparison.mutateAsync({
        beforePhotoId,
        afterPhotoId,
        layout:
          exportSettings.direction === 'vertical' ? ComparisonLayout.STACKED : ComparisonLayout.SIDE_BY_SIDE,
        borderWidth: exportSettings.borderWidth,
        borderColor: exportSettings.borderColor,
      });
      toast.success('Antes e depois salvo no prontuário');
      navigate(`/pacientes/${id}?aba=antes-depois`);
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setSaving(false);
    }
  }

  const sessionOptions = useMemo(() => sessions.data ?? [], [sessions.data]);

  if (patient.isLoading) return <PageLoader />;

  const goTo = (next: Step) => {
    setStep(next);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };
  const steps: { key: Step; label: string; done: boolean }[] = [
    { key: 'before', label: 'Antes', done: Boolean(slots.before.image) },
    { key: 'after', label: 'Depois', done: Boolean(slots.after.image) },
    { key: 'result', label: 'Resultado', done: false },
  ];
  /** Mobile shows only the active step; from `lg` up every section is visible. */
  const visibleOn = (key: Step) => (step === key ? '' : 'hidden lg:flex');

  return (
    <div className="pb-28 lg:pb-0">
      <div className="mb-4 flex items-center justify-between gap-3 lg:mb-6 lg:items-end">
        <div className="min-w-0">
          <Link
            to={`/pacientes/${id}?aba=antes-depois`}
            className="mb-1 inline-flex max-w-full items-center gap-1.5 text-sm text-midnight/60 hover:text-midnight lg:mb-3"
          >
            <ArrowLeft className="size-4 shrink-0" />{' '}
            <span className="truncate">{patient.data?.fullName}</span>
          </Link>
          <h1 className="text-xl font-semibold tracking-tight lg:text-2xl">Antes e depois</h1>
          <p className="mt-1 hidden max-w-2xl text-sm text-midnight/60 lg:block">{GUIDE_TIPS[angle]}</p>
        </div>
        <Button
          variant={showGuide ? 'secondary' : 'outline'}
          size="sm"
          icon={<Grid3x3 className="size-4" />}
          onClick={() => setShowGuide((v) => !v)}
          aria-pressed={showGuide}
        >
          <span className="hidden sm:inline">{showGuide ? 'Ocultar guia' : 'Mostrar guia'}</span>
          <span className="sm:hidden">Guia</span>
        </Button>
      </div>

      {/* Phone stepper */}
      <nav className="sticky top-14 z-20 -mx-4 mb-4 bg-seashell/95 px-4 py-2 backdrop-blur lg:hidden">
        <ol className="grid grid-cols-3 gap-1 rounded-2xl bg-white p-1 shadow-card">
          {steps.map(({ key, label, done }, index) => (
            <li key={key}>
              <button
                onClick={() => goTo(key)}
                disabled={key === 'result' && !ready}
                className={cn(
                  'flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl py-2 text-sm font-medium transition disabled:cursor-not-allowed disabled:opacity-40',
                  step === key ? 'bg-brand-600 text-white' : 'text-midnight/60',
                )}
              >
                <span
                  className={cn(
                    'flex size-5 items-center justify-center rounded-full text-[11px]',
                    step === key ? 'bg-white/20' : done ? 'bg-emerald-500 text-white' : 'bg-black/5',
                  )}
                >
                  {done && step !== key ? <Check className="size-3" /> : index + 1}
                </span>
                {label}
              </button>
            </li>
          ))}
        </ol>
      </nav>

      <div
        className={cn(
          '-mx-4 mb-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] lg:mx-0 lg:mb-5 lg:flex-wrap lg:px-0',
          step === 'result' && 'hidden lg:flex',
        )}
      >
        {ANGLES.map((value) => (
          <button
            key={value}
            onClick={() => setAngle(value)}
            className={cn(
              'shrink-0 cursor-pointer rounded-full border px-3.5 py-1.5 text-sm whitespace-nowrap transition',
              angle === value
                ? 'border-brand-600 bg-brand-600 text-white'
                : 'border-black/10 bg-white text-midnight/70 hover:border-brand-300',
            )}
          >
            {PHOTO_ANGLE_LABELS[value]}
          </button>
        ))}
      </div>

      {patient.data && !patient.data.hasConsent && (
        <div className="mb-4 flex flex-wrap items-center gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900 lg:mb-5 lg:p-4">
          <ShieldAlert className="size-5 shrink-0 text-amber-600" />
          <span className="min-w-0 flex-1">
            Consentimento LGPD pendente. Ele é exigido para salvar as fotos.
          </span>
          <Button size="sm" onClick={() => setConsentOpen(true)}>
            Registrar
          </Button>
        </div>
      )}

      <div className="relative grid gap-5 lg:grid-cols-2">
        {(['before', 'after'] as const).map((key) => (
          <SlotCard
            key={key}
            className={visibleOn(key)}
            slotKey={key}
            slot={slots[key]}
            angle={angle}
            showGuide={showGuide}
            sessions={sessionOptions}
            ghostSrc={key === 'after' && ghostEnabled ? ghostUrl : null}
            ghostOpacity={ghostOpacity}
            onChange={(patch) => updateSlot(key, patch)}
            onClear={() => updateSlot(key, emptySlot())}
            onFile={(file) => setFromFile(key, file)}
            onPick={() => setPicker(key)}
            onCamera={() => setCamera(key)}
            hasRecordPhotos={(photos.data?.length ?? 0) > 0}
            ghostControls={
              key === 'after' && slots.before.image ? (
                <div className="flex flex-wrap items-center gap-3 rounded-xl bg-brand-50 px-3 py-2 text-xs text-brand-800">
                  <Checkbox
                    label={
                      <span className="inline-flex items-center gap-1">
                        <Ghost className="size-3.5" /> Fantasma do antes
                      </span>
                    }
                    checked={ghostEnabled}
                    onChange={(event) => setGhostEnabled(event.target.checked)}
                  />
                  <input
                    type="range"
                    min={0.05}
                    max={0.7}
                    step={0.05}
                    value={ghostOpacity}
                    disabled={!ghostEnabled}
                    onChange={(event) => setGhostOpacity(Number(event.target.value))}
                    className="flex-1 accent-brand-600"
                    aria-label="Opacidade do fantasma"
                  />
                </div>
              ) : null
            }
          />
        ))}
        {ready && (
          <button
            onClick={swapSlots}
            className="absolute top-1/2 left-1/2 z-10 hidden size-10 -translate-x-1/2 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full bg-white text-brand-600 shadow-lg ring-1 ring-black/5 hover:bg-brand-50 lg:flex"
            aria-label="Inverter antes e depois"
            title="Inverter antes e depois"
          >
            <ArrowLeftRight className="size-4" />
          </button>
        )}
      </div>

      {datesReversed && (
        <div className="mt-4 flex items-center gap-3 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900">
          A data do “depois” é anterior à do “antes”.
          <Button size="sm" variant="outline" onClick={swapSlots}>
            Inverter
          </Button>
        </div>
      )}

      <div className={cn('flex-col', visibleOn('result'))}>
        <ExportPanel
          settings={exportSettings}
          onChange={updateExport}
          previewUrl={previewUrl}
          ready={ready}
          saving={saving}
          exporting={exporting}
          hasLogo={Boolean(logo)}
          onSave={save}
          onDownload={download}
          onShare={share}
        />
      </div>

      {/* Phone action bar */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-black/5 bg-white/95 px-4 pt-3 pb-[max(env(safe-area-inset-bottom),12px)] backdrop-blur lg:hidden">
        {step === 'result' ? (
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="lg"
              className="px-3"
              onClick={() => goTo('after')}
              aria-label="Voltar"
            >
              <ChevronLeft className="size-5" />
            </Button>
            <Button
              variant="outline"
              size="lg"
              className="px-3"
              onClick={download}
              loading={exporting}
              aria-label="Baixar"
            >
              <Download className="size-5" />
            </Button>
            {'share' in navigator && (
              <Button
                variant="secondary"
                size="lg"
                className="px-3"
                onClick={share}
                aria-label="Compartilhar"
              >
                <Share2 className="size-5" />
              </Button>
            )}
            <Button
              size="lg"
              className="flex-1"
              icon={<Save className="size-4" />}
              onClick={save}
              loading={saving}
              disabled={!ready}
            >
              Salvar
            </Button>
          </div>
        ) : (
          <div className="flex gap-2">
            {step === 'after' && (
              <Button
                variant="outline"
                size="lg"
                className="px-3"
                onClick={() => goTo('before')}
                aria-label="Voltar"
              >
                <ChevronLeft className="size-5" />
              </Button>
            )}
            {slots[step].image ? (
              <Button
                size="lg"
                className="flex-1"
                disabled={step === 'after' && !ready}
                onClick={() => goTo(step === 'before' ? 'after' : 'result')}
              >
                {step === 'before' ? 'Próximo: depois' : 'Ver resultado'} <ChevronRight className="size-4" />
              </Button>
            ) : (
              <Button
                size="lg"
                className="flex-1"
                icon={<Camera className="size-5" />}
                onClick={() => setCamera(step)}
              >
                Tirar foto do {step === 'before' ? 'antes' : 'depois'}
              </Button>
            )}
          </div>
        )}
      </div>

      <PhotoPickerModal
        open={picker !== null}
        onClose={() => setPicker(null)}
        photos={photos.data ?? []}
        angle={angle}
        onSelect={(photo) => picker && setFromPhoto(picker, photo)}
      />
      <LiveCamera
        open={camera !== null}
        onClose={() => setCamera(null)}
        slotLabel={camera ? SLOT_LABEL[camera] : ''}
        angle={angle}
        onAngleChange={setAngle}
        ghostSrc={camera === 'after' && ghostEnabled ? ghostUrl : null}
        onCapture={(canvas, tilt) => camera && setFromCamera(camera, canvas, tilt)}
        onPickFile={(file) => camera && setFromFile(camera, file)}
      />
      {patient.data && (
        <ConsentModal open={consentOpen} onClose={() => setConsentOpen(false)} patient={patient.data} />
      )}
    </div>
  );
}

interface SlotCardProps {
  className?: string;
  slotKey: SlotKey;
  slot: Slot;
  angle: PhotoAngle;
  showGuide: boolean;
  sessions: SessionDto[];
  ghostSrc: string | null;
  ghostOpacity: number;
  ghostControls: ReactNode;
  hasRecordPhotos: boolean;
  onChange: (patch: Partial<Slot>) => void;
  onClear: () => void;
  onFile: (file: File) => void;
  onPick: () => void;
  onCamera: () => void;
}

function SlotCard({
  className,
  slotKey,
  slot,
  angle,
  showGuide,
  sessions,
  ghostSrc,
  ghostOpacity,
  ghostControls,
  hasRecordPhotos,
  onChange,
  onClear,
  onFile,
  onPick,
  onCamera,
}: SlotCardProps) {
  const [dragging, setDragging] = useState(false);
  const isBefore = slotKey === 'before';
  const fromRecordUnchanged = slot.photo !== null && isIdentity(slot.transform);

  return (
    <Card className={cn('flex flex-col gap-4 p-4 sm:p-5', className)}>
      <div className="flex items-center justify-between">
        <h2 className="flex items-center gap-2 font-semibold">
          <span
            className={cn(
              'rounded-lg px-2 py-0.5 text-xs font-bold tracking-wide',
              isBefore ? 'bg-midnight text-white' : 'bg-brand-600 text-white',
            )}
          >
            {SLOT_LABEL[slotKey]}
          </span>
          {slot.photo ? 'Foto do prontuário' : slot.image ? 'Nova foto' : 'Adicionar foto'}
        </h2>
        {slot.image && (
          <Button size="icon" variant="ghost" onClick={onClear} aria-label="Remover foto">
            <X className="size-4" />
          </Button>
        )}
      </div>

      {slot.image ? (
        <>
          <PhotoAligner
            source={slot.image}
            transform={slot.transform}
            onChange={(transform) => onChange({ transform })}
            angle={angle}
            showGuide={showGuide}
            ghostSrc={ghostSrc}
            ghostOpacity={ghostOpacity}
          />
          {ghostControls}
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Data da foto">
              <Input
                type="date"
                value={slot.date}
                disabled={fromRecordUnchanged}
                onChange={(event) => onChange({ date: event.target.value })}
              />
            </Field>
            <Field label="Sessão" hint={fromRecordUnchanged ? 'Foto já salva no prontuário' : undefined}>
              <Select
                value={slot.sessionId}
                disabled={fromRecordUnchanged}
                onChange={(event) => onChange({ sessionId: event.target.value })}
              >
                <option value="">Criar nova sessão nesta data</option>
                {sessions.map((session) => (
                  <option key={session.id} value={session.id}>
                    {formatDate(session.performedAt)} · {session.title}
                  </option>
                ))}
              </Select>
            </Field>
          </div>
        </>
      ) : (
        <div
          onDragOver={(event) => {
            event.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(event) => {
            event.preventDefault();
            setDragging(false);
            const file = event.dataTransfer.files[0];
            if (file) onFile(file);
          }}
          className={cn(
            'relative flex aspect-[4/5] w-full flex-col items-center justify-center gap-4 overflow-hidden rounded-xl border-2 border-dashed p-6 text-center transition',
            dragging ? 'border-brand-400 bg-brand-50' : 'border-black/10 bg-seashell',
          )}
        >
          {ghostSrc && (
            <img
              src={ghostSrc}
              alt=""
              className="pointer-events-none absolute inset-0 size-full opacity-20"
            />
          )}
          <div className="relative flex w-full max-w-xs flex-col items-center gap-3">
            <p className="text-sm text-midnight/60">
              {isBefore ? 'Foto inicial, antes do procedimento' : 'Foto de resultado, no mesmo ângulo'}
            </p>
            <Button size="lg" className="w-full" icon={<Camera className="size-5" />} onClick={onCamera}>
              Tirar foto agora
            </Button>
            <div className="grid w-full grid-cols-2 gap-2">
              <label className="inline-flex h-10 cursor-pointer items-center justify-center gap-2 rounded-xl border border-black/10 bg-white text-sm font-medium hover:bg-black/[0.03]">
                <Upload className="size-4" /> Galeria
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="sr-only"
                  onChange={(event) => {
                    const file = event.target.files?.[0];
                    event.target.value = '';
                    if (file) onFile(file);
                  }}
                />
              </label>
              <Button
                variant="outline"
                icon={<Images className="size-4" />}
                onClick={onPick}
                disabled={!hasRecordPhotos}
              >
                Prontuário
              </Button>
            </div>
            <p className="hidden text-xs text-midnight/40 lg:block">ou arraste a imagem aqui</p>
          </div>
        </div>
      )}
    </Card>
  );
}
