import { PHOTO_ANGLE_LABELS, formatBytes, type DashboardCounts, type DashboardDto } from '@clinifotos/shared';
import { ArrowRight, Camera, Plus } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link, useNavigate } from 'react-router';
import { Avatar, Card, PageLoader } from '@/components/ui/misc';
import { useAuth } from '@/features/auth/auth-context';
import { usePatients } from '@/features/patients/api';
import { usePatientActions } from '@/features/patients/patient-actions';
import { PatientSearch } from '@/features/patients/patient-search';
import { cn, formatDate } from '@/lib/utils';
import { useDashboard } from './api';

const longDate = new Intl.DateTimeFormat('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' });

function greeting() {
  const hour = new Date().getHours();
  return hour < 12 ? 'Bom dia' : hour < 18 ? 'Boa tarde' : 'Boa noite';
}

/** One-line summary of the clinic's recent activity, written like a person would say it. */
function summary(data: DashboardDto) {
  const recent = data.last30Days.comparisons;
  if (recent) return `Você criou ${recent} antes e depois nos últimos 30 dias.`;
  if (data.totals.patients) return 'Que tal registrar um novo antes e depois hoje?';
  return 'Cadastre seu primeiro paciente para começar.';
}

export function DashboardPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const dashboard = useDashboard();
  const { openBeforeAfter, openNewPatient } = usePatientActions();
  const firstName = user?.name.split(' ')[0] ?? '';

  if (dashboard.isLoading || !dashboard.data) return <PageLoader />;
  const data = dashboard.data;
  const latest = data.recentComparisons[0];

  return (
    <div className="flex flex-col gap-6 lg:gap-8">
      {/* Hero */}
      <section className="hero-beams relative overflow-hidden rounded-3xl bg-midnight text-white">
        <div className="relative grid gap-8 p-6 sm:p-8 lg:grid-cols-[1.25fr_1fr] lg:p-10">
          <div className="flex flex-col">
            <p className="text-xs font-medium tracking-[0.18em] text-brand-200 uppercase">
              {longDate.format(new Date())}
            </p>
            <h1 className="mt-3 text-3xl leading-tight font-light tracking-tight sm:text-4xl">
              {greeting()}, <span className="font-semibold">{firstName}</span>
            </h1>
            <p className="mt-2 max-w-md text-sm text-white/70 sm:text-base">{summary(data)}</p>

            {/* On desktop the sidebar search (⌘K) covers this. */}
            <div className="mt-6 max-w-lg lg:hidden">
              <PatientSearch
                tone="dark"
                onSelect={(patient) => navigate(`/pacientes/${patient.id}`)}
                onSubmit={(term) => navigate(`/pacientes?busca=${encodeURIComponent(term)}`)}
              />
            </div>

            <div className="mt-4 grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
              <button
                onClick={() => openBeforeAfter()}
                className="inline-flex h-11 cursor-pointer items-center justify-center gap-2 rounded-xl bg-white px-3 sm:px-4 text-sm font-semibold text-midnight transition hover:bg-brand-50"
              >
                <Camera className="size-4 text-brand-600" /> Antes e depois
              </button>
              <button
                onClick={() => openNewPatient()}
                className="inline-flex h-11 cursor-pointer items-center justify-center gap-2 rounded-xl border border-white/20 px-3 sm:px-4 text-sm font-medium text-white transition hover:bg-white/10"
              >
                <Plus className="size-4" /> Novo paciente
              </button>
            </div>
          </div>

          <LatestResult comparison={latest} onCreate={() => openBeforeAfter()} />
        </div>
      </section>

      {/* Numbers */}
      <Card className="grid grid-cols-2 divide-black/5 lg:grid-cols-4 lg:divide-x">
        <Metric label="Pacientes" total={data.totals.patients} recent={data.last30Days.patients} />
        <Metric label="Sessões" total={data.totals.sessions} recent={data.last30Days.sessions} />
        <Metric label="Fotos" total={data.totals.photos} recent={data.last30Days.photos} />
        <Metric label="Antes e depois" total={data.totals.comparisons} recent={data.last30Days.comparisons} />
      </Card>

      <section>
        <SectionTitle
          title="Resultados recentes"
          action={
            data.recentComparisons.length > 0 && (
              <Link to="/pacientes" className="text-sm font-medium text-brand-600 hover:underline">
                Ver pacientes
              </Link>
            )
          }
        />
        {data.recentComparisons.length ? (
          <div className="-mx-4 flex snap-x snap-mandatory gap-4 overflow-x-auto px-4 pb-2 [scrollbar-width:none] sm:mx-0 sm:grid sm:grid-cols-2 sm:overflow-visible sm:px-0 lg:grid-cols-3 2xl:grid-cols-4">
            {data.recentComparisons.map((comparison) => (
              <ResultCard key={comparison.id} comparison={comparison} />
            ))}
          </div>
        ) : (
          <Card className="flex flex-col items-center gap-3 px-6 py-10 text-center">
            <SplitPlaceholder className="w-40" />
            <p className="font-medium">Seus resultados aparecem aqui</p>
            <p className="max-w-sm text-sm text-midnight/60">
              Fotografe o antes e o depois com o guia de enquadramento e gere a montagem em segundos.
            </p>
            <button
              onClick={() => openBeforeAfter()}
              className="mt-1 inline-flex h-10 cursor-pointer items-center gap-2 rounded-xl bg-brand-600 px-4 text-sm font-medium text-white hover:bg-brand-700"
            >
              <Camera className="size-4" /> Criar o primeiro
            </button>
          </Card>
        )}
      </section>

      <div className="grid gap-6 lg:grid-cols-[1fr_340px] lg:gap-8">
        <RecentPatients />
        <StorageCard storage={data.storage} />
      </div>
    </div>
  );
}

function SectionTitle({ title, action }: { title: string; action?: ReactNode }) {
  return (
    <div className="mb-3 flex items-center justify-between gap-3">
      <h2 className="font-semibold">{title}</h2>
      {action}
    </div>
  );
}

function Metric({
  label,
  total,
  recent,
}: {
  label: string;
  total: number;
  recent: DashboardCounts[keyof DashboardCounts];
}) {
  return (
    <div className="border-black/5 p-5 odd:border-r even:border-r-0 [&:nth-child(-n+2)]:border-b sm:p-6 lg:border-0">
      <p className="text-[11px] font-semibold tracking-[0.14em] text-midnight/45 uppercase">{label}</p>
      <p className="mt-2 text-4xl font-light tracking-tight tabular-nums">{total}</p>
      <p className={cn('mt-1 text-xs', recent ? 'text-emerald-700' : 'text-midnight/40')}>
        {recent ? `+${recent} nos últimos 30 dias` : 'Nada novo em 30 dias'}
      </p>
    </div>
  );
}

/** Two 4:5 photos side by side, the same framing used by the exports. */
function SplitImage({
  beforeUrl,
  afterUrl,
  className,
}: {
  beforeUrl: string;
  afterUrl: string;
  className?: string;
}) {
  return (
    <div className={cn('relative grid grid-cols-2 gap-[3px] overflow-hidden bg-white', className)}>
      <img src={beforeUrl} alt="Antes" className="aspect-[4/5] w-full object-cover" loading="lazy" />
      <img src={afterUrl} alt="Depois" className="aspect-[4/5] w-full object-cover" loading="lazy" />
      <span className="absolute bottom-2 left-2 rounded-md bg-midnight/70 px-1.5 py-0.5 text-[10px] font-semibold tracking-wide text-white">
        ANTES
      </span>
      <span className="absolute right-2 bottom-2 rounded-md bg-white/90 px-1.5 py-0.5 text-[10px] font-semibold tracking-wide text-midnight">
        DEPOIS
      </span>
    </div>
  );
}

function SplitPlaceholder({ className }: { className?: string }) {
  return (
    <div className={cn('grid grid-cols-2 gap-[3px] overflow-hidden rounded-xl', className)} aria-hidden>
      {[0, 1].map((side) => (
        <div key={side} className={cn('relative aspect-[4/5]', side ? 'bg-brand-200/70' : 'bg-brand-100')}>
          <svg viewBox="0 0 40 50" className="absolute inset-0 size-full text-white/80">
            <ellipse cx="20" cy="22" rx="9" ry="12" fill="currentColor" />
            <path d="M6 50c1-9 6-13 14-13s13 4 14 13" fill="currentColor" />
          </svg>
        </div>
      ))}
    </div>
  );
}

function LatestResult({
  comparison,
  onCreate,
}: {
  comparison: DashboardDto['recentComparisons'][number] | undefined;
  onCreate: () => void;
}) {
  if (!comparison) {
    return (
      <button
        onClick={onCreate}
        className="group hidden cursor-pointer flex-col items-center justify-center gap-4 rounded-2xl border border-dashed border-white/20 p-6 text-center transition hover:border-white/40 lg:flex"
      >
        <SplitPlaceholder className="w-44 opacity-80" />
        <span className="text-sm text-white/70 group-hover:text-white">
          Seu primeiro antes e depois aparece aqui
        </span>
      </button>
    );
  }
  return (
    <Link
      to={`/pacientes/${comparison.patientId}?aba=antes-depois`}
      className="group hidden items-center justify-center lg:flex"
    >
      <figure className="w-full max-w-sm -rotate-2 rounded-2xl bg-white p-2.5 shadow-2xl shadow-black/40 transition duration-300 group-hover:rotate-0">
        <SplitImage
          beforeUrl={comparison.before.thumbnailUrl}
          afterUrl={comparison.after.thumbnailUrl}
          className="rounded-xl"
        />
        <figcaption className="flex items-center justify-between gap-3 px-1.5 pt-2.5 pb-0.5 text-midnight">
          <span className="min-w-0">
            <span className="block text-[10px] font-semibold tracking-[0.14em] text-brand-600 uppercase">
              Último resultado
            </span>
            <span className="block truncate text-sm font-medium">{comparison.patientName}</span>
          </span>
          <ArrowRight className="size-4 shrink-0 text-midnight/40 transition group-hover:translate-x-0.5 group-hover:text-brand-600" />
        </figcaption>
      </figure>
    </Link>
  );
}

function ResultCard({ comparison }: { comparison: DashboardDto['recentComparisons'][number] }) {
  return (
    <Link
      to={`/pacientes/${comparison.patientId}?aba=antes-depois`}
      className="group w-[78%] shrink-0 snap-start overflow-hidden rounded-2xl bg-white shadow-card transition hover:-translate-y-0.5 hover:shadow-lg sm:w-auto"
    >
      <SplitImage beforeUrl={comparison.before.thumbnailUrl} afterUrl={comparison.after.thumbnailUrl} />
      <div className="px-4 py-3">
        <p className="truncate font-medium">{comparison.patientName}</p>
        <p className="truncate text-xs text-midnight/50">
          {PHOTO_ANGLE_LABELS[comparison.before.angle]} · {formatDate(comparison.before.capturedAt)} →{' '}
          {formatDate(comparison.after.capturedAt)}
        </p>
      </div>
    </Link>
  );
}

function StorageCard({ storage }: { storage: DashboardDto['storage'] }) {
  const percent = Math.min(100, (storage.usedBytes / storage.limitBytes) * 100);
  return (
    <Card className="p-5">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="font-semibold">Armazenamento</h2>
        <span className="text-xs font-medium text-midnight/50">Plano {storage.planName}</span>
      </div>
      <p className="mt-3 text-sm">
        <span className="text-2xl font-light tabular-nums">{formatBytes(storage.usedBytes)}</span>
        <span className="text-midnight/50"> de {formatBytes(storage.limitBytes)}</span>
      </p>
      <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-black/[0.06]">
        <div
          className={cn('h-full rounded-full', percent > 90 ? 'bg-red-500' : 'bg-brand-600')}
          style={{ width: `${Math.max(percent, 1.5)}%` }}
        />
      </div>
      <Link
        to="/configuracoes"
        className="mt-3 inline-block text-xs font-medium text-brand-600 hover:underline"
      >
        Gerenciar plano
      </Link>
    </Card>
  );
}

function RecentPatients() {
  const patients = usePatients({ sort: 'recent', page: 1, pageSize: 5 });
  if (!patients.data?.items.length) return null;
  return (
    <section>
      <SectionTitle
        title="Pacientes recentes"
        action={
          <Link to="/pacientes" className="text-sm font-medium text-brand-600 hover:underline">
            Ver todos
          </Link>
        }
      />
      <Card className="divide-y divide-black/5">
        {patients.data.items.map((patient) => (
          <Link
            key={patient.id}
            to={`/pacientes/${patient.id}`}
            className="flex items-center gap-3 px-4 py-3 transition first:rounded-t-2xl last:rounded-b-2xl hover:bg-black/[0.02] sm:px-5"
          >
            <Avatar name={patient.fullName} src={patient.coverPhotoUrl} size="sm" />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-medium">{patient.fullName}</span>
              <span className="block truncate text-xs text-midnight/50">
                {patient.sessionsCount} {patient.sessionsCount === 1 ? 'sessão' : 'sessões'} ·{' '}
                {patient.photosCount} {patient.photosCount === 1 ? 'foto' : 'fotos'}
                {patient.lastSessionAt && ` · última em ${formatDate(patient.lastSessionAt)}`}
              </span>
            </span>
            {!patient.hasConsent && (
              <span className="hidden rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-800 sm:inline">
                Termo pendente
              </span>
            )}
            <ArrowRight className="size-4 text-midnight/25" />
          </Link>
        ))}
      </Card>
    </section>
  );
}
