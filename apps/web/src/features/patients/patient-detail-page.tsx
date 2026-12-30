import {
  GENDER_LABELS,
  PHOTO_ANGLE_LABELS,
  formatCpf,
  type PatientDto,
  type PhotoDto,
  type SessionDto,
} from '@clinifotos/shared';
import {
  ArrowLeft,
  ImagePlus,
  Images,
  MoreHorizontal,
  Pencil,
  Plus,
  ShieldAlert,
  ShieldCheck,
  SplitSquareHorizontal,
  Stethoscope,
  Trash2,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Avatar, Badge, Card, EmptyState, PageLoader } from '@/components/ui/misc';
import { BeforeAfterTab } from '@/features/before-after/before-after-tab';
import { ConsentModal } from '@/features/consents/consent-modal';
import { PhotoLightbox } from '@/features/photos/photo-lightbox';
import { PhotoUploadModal } from '@/features/photos/photo-upload-modal';
import {
  useConsents,
  useDeletePhoto,
  useDeleteSession,
  usePatientPhotos,
  useRevokeConsent,
  useSessions,
} from '@/features/sessions/api';
import { SessionFormModal } from '@/features/sessions/session-form-modal';
import { errorMessage } from '@/lib/api';
import { ageFrom, cn, formatDate } from '@/lib/utils';
import { useDeletePatient, usePatient } from './api';
import { ReturnBadge } from './patient-card';
import { PatientFormModal } from './patient-form-modal';

const TABS = [
  { key: 'sessoes', label: 'Sessões', icon: Stethoscope },
  { key: 'antes-depois', label: 'Antes e depois', icon: SplitSquareHorizontal },
  { key: 'fotos', label: 'Fotos', icon: Images },
  { key: 'consentimentos', label: 'Consentimentos', icon: ShieldCheck },
] as const;
type Tab = (typeof TABS)[number]['key'];

export function PatientDetailPage() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const patient = usePatient(id);
  const deletePatient = useDeletePatient();

  // The active tab lives in the URL (?aba=) so other pages can link straight to it.
  const [params, setParams] = useSearchParams();
  const tab: Tab = TABS.find((t) => t.key === params.get('aba'))?.key ?? 'sessoes';
  const setTab = (key: Tab) => setParams({ aba: key }, { replace: true });
  const [editing, setEditing] = useState(false);
  const [creatingSession, setCreatingSession] = useState(false);
  const [consentOpen, setConsentOpen] = useState(false);
  const [uploadSessionId, setUploadSessionId] = useState<string | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);

  if (patient.isLoading) return <PageLoader />;
  if (!patient.data) {
    return <EmptyState icon={<ShieldAlert className="size-6" />} title="Paciente não encontrado" />;
  }
  const data = patient.data;

  function requestUpload(sessionId: string) {
    if (!data.hasConsent) {
      toast.info('Registre o consentimento LGPD antes da primeira foto.');
      setConsentOpen(true);
      return;
    }
    setUploadSessionId(sessionId);
  }

  async function onDeletePatient() {
    setMenuOpen(false);
    if (!confirm(`Excluir ${data.fullName}? As fotos serão apagadas permanentemente.`)) return;
    try {
      await deletePatient.mutateAsync(data.id);
      toast.success('Paciente excluído');
      navigate('/pacientes');
    } catch (error) {
      toast.error(errorMessage(error));
    }
  }

  return (
    <>
      <Link
        to="/pacientes"
        className="mb-4 inline-flex items-center gap-1.5 text-sm text-midnight/60 hover:text-midnight"
      >
        <ArrowLeft className="size-4" /> Pacientes
      </Link>

      <Card className="mb-6 p-6">
        <div className="flex flex-wrap items-start gap-5">
          <Avatar name={data.fullName} src={data.coverPhotoUrl} size="lg" />
          <div className="min-w-0 flex-1">
            <h1 className="text-2xl font-semibold tracking-tight">{data.fullName}</h1>
            <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-sm text-midnight/60">
              {data.birthDate && <span>{ageFrom(data.birthDate)} anos</span>}
              {data.gender !== 'NOT_INFORMED' && <span>{GENDER_LABELS[data.gender]}</span>}
              {data.cpf && <span>CPF {formatCpf(data.cpf)}</span>}
              {data.phone && <span>{data.phone}</span>}
              {data.email && <span>{data.email}</span>}
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              {data.hasConsent ? (
                <Badge tone="green">
                  <ShieldCheck className="size-3" /> Consentimento LGPD
                </Badge>
              ) : (
                <Badge tone="amber">
                  <ShieldAlert className="size-3" /> Sem consentimento
                </Badge>
              )}
              {data.nextReturnAt && <ReturnBadge date={data.nextReturnAt} />}
              <Badge tone="gray">
                {data.sessionsCount} sessões · {data.photosCount} fotos
              </Badge>
            </div>
          </div>
          <div className="flex w-full gap-2 sm:w-auto">
            <Button
              className="flex-1 sm:flex-none"
              icon={<SplitSquareHorizontal className="size-4" />}
              onClick={() => navigate(`/pacientes/${data.id}/antes-e-depois`)}
            >
              <span className="sm:hidden">Antes/depois</span>
              <span className="hidden sm:inline">Antes e depois</span>
            </Button>
            <Button
              variant="secondary"
              className="flex-1 sm:flex-none"
              icon={<Plus className="size-4" />}
              onClick={() => setCreatingSession(true)}
            >
              <span className="sm:hidden">Sessão</span>
              <span className="hidden sm:inline">Nova sessão</span>
            </Button>
            <div className="relative">
              <Button
                variant="outline"
                size="icon"
                onClick={() => setMenuOpen((v) => !v)}
                aria-label="Mais ações"
              >
                <MoreHorizontal className="size-4" />
              </Button>
              {menuOpen && (
                <div className="absolute right-0 z-20 mt-2 w-44 rounded-xl bg-white p-1 shadow-xl ring-1 ring-black/5">
                  <button
                    className="flex w-full cursor-pointer items-center gap-2 rounded-lg px-3 py-2 text-sm hover:bg-black/5"
                    onClick={() => {
                      setMenuOpen(false);
                      setEditing(true);
                    }}
                  >
                    <Pencil className="size-4" /> Editar dados
                  </button>
                  <button
                    className="flex w-full cursor-pointer items-center gap-2 rounded-lg px-3 py-2 text-sm text-red-600 hover:bg-red-50"
                    onClick={onDeletePatient}
                  >
                    <Trash2 className="size-4" /> Excluir paciente
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
        {data.notes && (
          <p className="mt-5 rounded-xl bg-seashell p-4 text-sm whitespace-pre-line text-midnight/70">
            {data.notes}
          </p>
        )}
      </Card>

      {!data.hasConsent && (
        <div className="mb-6 flex flex-wrap items-center gap-4 rounded-2xl border border-amber-200 bg-amber-50 p-4">
          <ShieldAlert className="size-5 text-amber-600" />
          <p className="flex-1 text-sm text-amber-900">
            Pela LGPD, é necessário registrar o consentimento de imagem antes de capturar fotos deste
            paciente.
          </p>
          <Button size="sm" onClick={() => setConsentOpen(true)}>
            Registrar consentimento
          </Button>
        </div>
      )}

      <div className="mb-5 flex gap-1 overflow-x-auto border-b border-black/5">
        {TABS.map(({ key, label, icon: Icon }) => (
          <button
            key={key}
            onClick={() => setTab(key)}
            className={cn(
              '-mb-px flex shrink-0 cursor-pointer items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-medium whitespace-nowrap transition',
              tab === key
                ? 'border-brand-600 text-brand-700'
                : 'border-transparent text-midnight/50 hover:text-midnight',
            )}
          >
            <Icon className="size-4" /> {label}
          </button>
        ))}
      </div>

      {tab === 'sessoes' && (
        <SessionsTab patient={data} onNewSession={() => setCreatingSession(true)} onUpload={requestUpload} />
      )}
      {tab === 'antes-depois' && <BeforeAfterTab patientId={data.id} />}
      {tab === 'fotos' && <PhotosTab patientId={data.id} />}
      {tab === 'consentimentos' && <ConsentsTab patient={data} onNew={() => setConsentOpen(true)} />}

      <PatientFormModal open={editing} onClose={() => setEditing(false)} patient={data} />
      <SessionFormModal
        open={creatingSession}
        onClose={() => setCreatingSession(false)}
        patientId={data.id}
        onCreated={(session) => requestUpload(session.id)}
      />
      <ConsentModal open={consentOpen} onClose={() => setConsentOpen(false)} patient={data} />
      {uploadSessionId && (
        <PhotoUploadModal
          open
          onClose={() => setUploadSessionId(null)}
          patientId={data.id}
          sessionId={uploadSessionId}
        />
      )}
    </>
  );
}

function SessionsTab({
  patient,
  onNewSession,
  onUpload,
}: {
  patient: PatientDto;
  onNewSession: () => void;
  onUpload: (sessionId: string) => void;
}) {
  const sessions = useSessions(patient.id);
  const deleteSession = useDeleteSession(patient.id);
  const deletePhoto = useDeletePhoto(patient.id);
  const [editing, setEditing] = useState<SessionDto | null>(null);
  const [viewer, setViewer] = useState<{ photos: PhotoDto[]; index: number } | null>(null);

  if (sessions.isLoading) return <PageLoader />;
  if (!sessions.data?.length) {
    return (
      <Card>
        <EmptyState
          icon={<Stethoscope className="size-6" />}
          title="Nenhuma sessão registrada"
          description="Cada sessão agrupa o procedimento realizado e as fotos daquele dia."
          action={
            <Button icon={<Plus className="size-4" />} onClick={onNewSession}>
              Registrar primeira sessão
            </Button>
          }
        />
      </Card>
    );
  }

  async function removeSession(session: SessionDto) {
    if (!confirm(`Excluir a sessão "${session.title}" e suas ${session.photos.length} foto(s)?`)) return;
    try {
      await deleteSession.mutateAsync(session.id);
      toast.success('Sessão excluída');
    } catch (error) {
      toast.error(errorMessage(error));
    }
  }

  async function removePhoto(photo: PhotoDto) {
    if (!confirm('Excluir esta foto permanentemente?')) return;
    await deletePhoto.mutateAsync(photo.id);
    setViewer(null);
    toast.success('Foto excluída');
  }

  return (
    <ol className="relative flex flex-col gap-4 border-l-2 border-brand-100 pl-6">
      {sessions.data.map((session) => (
        <li key={session.id} className="relative">
          <span className="absolute top-6 -left-[33px] size-4 rounded-full border-4 border-seashell bg-brand-500" />
          <Card className="p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-xs font-medium text-brand-600">{formatDate(session.performedAt)}</p>
                <h3 className="mt-0.5 font-semibold">{session.title}</h3>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {session.category && (
                    <Badge tone="gray">
                      <span className="size-2 rounded-full" style={{ background: session.category.color }} />
                      {session.category.name}
                    </Badge>
                  )}
                  {session.treatedAreas.map((area) => (
                    <Badge key={area}>{area}</Badge>
                  ))}
                </div>
              </div>
              <div className="flex gap-1">
                <Button
                  size="sm"
                  variant="secondary"
                  icon={<ImagePlus className="size-4" />}
                  onClick={() => onUpload(session.id)}
                >
                  Fotos
                </Button>
                <Button
                  size="icon"
                  variant="ghost"
                  onClick={() => setEditing(session)}
                  aria-label="Editar sessão"
                >
                  <Pencil className="size-4" />
                </Button>
                <Button
                  size="icon"
                  variant="ghost"
                  onClick={() => removeSession(session)}
                  aria-label="Excluir sessão"
                >
                  <Trash2 className="size-4" />
                </Button>
              </div>
            </div>
            {session.notes && (
              <p className="mt-3 text-sm whitespace-pre-line text-midnight/70">{session.notes}</p>
            )}
            {session.photos.length > 0 ? (
              <div className="mt-4 grid grid-cols-3 gap-2 sm:grid-cols-5 lg:grid-cols-7">
                {session.photos.map((photo, index) => (
                  <button
                    key={photo.id}
                    onClick={() => setViewer({ photos: session.photos, index })}
                    className="group relative aspect-square cursor-zoom-in overflow-hidden rounded-xl bg-seashell"
                  >
                    <img
                      src={photo.thumbnailUrl}
                      alt=""
                      loading="lazy"
                      className="size-full object-cover transition group-hover:scale-105"
                    />
                    <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-midnight/70 to-transparent px-2 pt-4 pb-1 text-left text-[10px] text-white">
                      {PHOTO_ANGLE_LABELS[photo.angle]}
                    </span>
                  </button>
                ))}
              </div>
            ) : (
              <button
                onClick={() => onUpload(session.id)}
                className="mt-4 flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl border-2 border-dashed border-black/10 py-6 text-sm text-midnight/50 hover:border-brand-300 hover:text-brand-600"
              >
                <ImagePlus className="size-4" /> Adicionar fotos desta sessão
              </button>
            )}
          </Card>
        </li>
      ))}

      {editing && (
        <SessionFormModal open onClose={() => setEditing(null)} patientId={patient.id} session={editing} />
      )}
      <PhotoLightbox
        photos={viewer?.photos ?? []}
        index={viewer?.index ?? null}
        onIndexChange={(index) => setViewer(index === null || !viewer ? null : { ...viewer, index })}
        onDelete={removePhoto}
      />
    </ol>
  );
}

function PhotosTab({ patientId }: { patientId: string }) {
  const photos = usePatientPhotos(patientId);
  const [index, setIndex] = useState<number | null>(null);

  const grouped = useMemo(() => {
    const groups = new Map<string, { photo: PhotoDto; index: number }[]>();
    photos.data?.forEach((photo, i) => {
      const list = groups.get(photo.angle) ?? [];
      list.push({ photo, index: i });
      groups.set(photo.angle, list);
    });
    return [...groups.entries()];
  }, [photos.data]);

  if (photos.isLoading) return <PageLoader />;
  if (!photos.data?.length) {
    return (
      <Card>
        <EmptyState
          icon={<Images className="size-6" />}
          title="Nenhuma foto ainda"
          description="Adicione fotos a partir de uma sessão."
        />
      </Card>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      {grouped.map(([angle, items]) => (
        <section key={angle}>
          <h3 className="mb-2 text-sm font-semibold text-midnight/70">
            {PHOTO_ANGLE_LABELS[angle as PhotoDto['angle']]}{' '}
            <span className="font-normal text-midnight/40">· {items.length}</span>
          </h3>
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-5 lg:grid-cols-8">
            {items.map(({ photo, index: i }) => (
              <button
                key={photo.id}
                onClick={() => setIndex(i)}
                className="cursor-zoom-in overflow-hidden rounded-xl bg-white"
              >
                <img
                  src={photo.thumbnailUrl}
                  alt=""
                  loading="lazy"
                  className="aspect-square w-full object-cover"
                />
                <span className="block px-2 py-1 text-left text-[11px] text-midnight/50">
                  {formatDate(photo.capturedAt)}
                </span>
              </button>
            ))}
          </div>
        </section>
      ))}
      <PhotoLightbox photos={photos.data} index={index} onIndexChange={setIndex} />
    </div>
  );
}

function ConsentsTab({ patient, onNew }: { patient: PatientDto; onNew: () => void }) {
  const consents = useConsents(patient.id);
  const revoke = useRevokeConsent(patient.id);

  if (consents.isLoading) return <PageLoader />;

  return (
    <Card className="divide-y divide-black/5">
      <div className="flex items-center justify-between p-5">
        <p className="text-sm text-midnight/60">Histórico de aceites do termo de uso de imagem.</p>
        <Button size="sm" onClick={onNew}>
          Novo consentimento
        </Button>
      </div>
      {consents.data?.length ? (
        consents.data.map((consent) => (
          <div key={consent.id} className="flex flex-wrap items-center gap-4 p-5">
            <div className="flex-1">
              <p className="text-sm font-medium">
                Assinado por {consent.signedByName} · versão {consent.version}
              </p>
              <p className="text-xs text-midnight/50">
                {formatDate(consent.acceptedAt)} · coletado por {consent.collectedBy.name}
                {consent.allowMarketingUse && ' · autoriza divulgação'}
              </p>
            </div>
            {consent.revokedAt ? (
              <Badge tone="gray">Revogado em {formatDate(consent.revokedAt)}</Badge>
            ) : (
              <>
                <Badge tone="green">Ativo</Badge>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={async () => {
                    if (!confirm('Revogar este consentimento? Novas fotos ficarão bloqueadas.')) return;
                    await revoke.mutateAsync(consent.id);
                    toast.success('Consentimento revogado');
                  }}
                >
                  Revogar
                </Button>
              </>
            )}
          </div>
        ))
      ) : (
        <p className="p-5 text-sm text-midnight/50">Nenhum consentimento registrado.</p>
      )}
    </Card>
  );
}
