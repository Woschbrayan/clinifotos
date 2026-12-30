import { GENDER_LABELS, initials, type PatientDto } from '@clinifotos/shared';
import { CalendarClock, Camera, ChevronRight, ImageIcon, ShieldAlert } from 'lucide-react';
import { Link } from 'react-router';
import { Avatar, Badge } from '@/components/ui/misc';
import { ageFrom, cn, daysUntil, formatDate, formatShortDate } from '@/lib/utils';

export function ReturnBadge({ date }: { date: string }) {
  const days = daysUntil(date);
  const tone = days < 0 ? 'red' : days <= 3 ? 'amber' : 'brand';
  const label =
    days < 0 ? `Atrasado ${-days}d` : days === 0 ? 'Retorno hoje' : `Retorno ${formatShortDate(date)}`;
  return (
    <Badge tone={tone}>
      <CalendarClock className="size-3" />
      {label}
    </Badge>
  );
}

function details(patient: PatientDto) {
  return [
    patient.birthDate && `${ageFrom(patient.birthDate)} anos`,
    patient.gender !== 'NOT_INFORMED' && GENDER_LABELS[patient.gender],
  ]
    .filter(Boolean)
    .join(' · ');
}

const plural = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;

/** Grid card: the latest photo is the cover, so the patient is recognizable at a glance. */
export function PatientCard({ patient }: { patient: PatientDto }) {
  const info = details(patient);
  return (
    <article className="group relative overflow-hidden rounded-2xl bg-white shadow-card transition hover:-translate-y-0.5 hover:shadow-lg">
      <Link to={`/pacientes/${patient.id}`} className="block" aria-label={`Abrir ${patient.fullName}`}>
        <div className="relative aspect-[4/3] overflow-hidden bg-gradient-to-br from-brand-100 via-brand-50 to-seashell">
          {patient.coverPhotoUrl ? (
            <img
              src={patient.coverPhotoUrl}
              alt=""
              loading="lazy"
              className="size-full object-cover object-[50%_30%] transition duration-500 group-hover:scale-[1.03]"
            />
          ) : (
            <span className="flex size-full items-center justify-center text-4xl font-light tracking-wide text-brand-600/70">
              {initials(patient.fullName)}
            </span>
          )}
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-midnight/60 to-transparent" />
          <div className="absolute top-3 left-3 flex flex-wrap gap-1.5">
            {!patient.hasConsent && (
              <span className="inline-flex items-center gap-1 rounded-full bg-white/95 px-2 py-0.5 text-[11px] font-medium text-amber-800 shadow-sm">
                <ShieldAlert className="size-3" /> Termo pendente
              </span>
            )}
          </div>
          <p className="absolute right-3 bottom-3 left-3 truncate text-lg font-semibold text-white drop-shadow">
            {patient.fullName}
          </p>
        </div>

        <div className="flex flex-col gap-3 p-4">
          <p className="truncate text-sm text-midnight/55">
            {[info, patient.phone].filter(Boolean).join(' · ') || 'Sem dados de contato'}
          </p>
          <dl className="grid grid-cols-3 divide-x divide-black/5 rounded-xl bg-seashell/70 text-center">
            <div className="py-2">
              <dt className="text-[10px] font-semibold tracking-wider text-midnight/45 uppercase">Sessões</dt>
              <dd className="text-sm font-semibold tabular-nums">{patient.sessionsCount}</dd>
            </div>
            <div className="py-2">
              <dt className="text-[10px] font-semibold tracking-wider text-midnight/45 uppercase">Fotos</dt>
              <dd className="text-sm font-semibold tabular-nums">{patient.photosCount}</dd>
            </div>
            <div className="py-2">
              <dt className="text-[10px] font-semibold tracking-wider text-midnight/45 uppercase">Última</dt>
              <dd className="text-sm font-semibold">
                {patient.lastSessionAt ? formatShortDate(patient.lastSessionAt) : '—'}
              </dd>
            </div>
          </dl>
          <div className="flex min-h-6 items-center justify-between gap-2">
            {patient.nextReturnAt ? (
              <ReturnBadge date={patient.nextReturnAt} />
            ) : (
              <span className="text-xs text-midnight/40">Sem retorno agendado</span>
            )}
          </div>
        </div>
      </Link>
      {/* Quick action outside the main link so both are reachable by keyboard. */}
      <Link
        to={`/pacientes/${patient.id}/antes-e-depois`}
        className="absolute top-3 right-3 inline-flex items-center gap-1.5 rounded-full bg-white/95 px-2.5 py-1 text-xs font-semibold text-brand-700 opacity-100 shadow-sm transition hover:bg-white sm:opacity-0 sm:group-focus-within:opacity-100 sm:group-hover:opacity-100"
      >
        <Camera className="size-3.5" /> Antes e depois
      </Link>
    </article>
  );
}

/** Compact row for the list view and for short lists. */
export function PatientRow({ patient, className }: { patient: PatientDto; className?: string }) {
  const info = details(patient);
  return (
    <Link
      to={`/pacientes/${patient.id}`}
      className={cn(
        'group flex items-center gap-4 rounded-2xl bg-white px-4 py-3 shadow-card transition hover:ring-2 hover:ring-brand-200',
        className,
      )}
    >
      <Avatar name={patient.fullName} src={patient.coverPhotoUrl} />
      <div className="min-w-0 flex-1">
        <p className="truncate font-medium">{patient.fullName}</p>
        <p className="flex items-center gap-3 truncate text-xs text-midnight/50">
          {info && <span>{info}</span>}
          {patient.phone && <span className="hidden sm:inline">{patient.phone}</span>}
          <span className="inline-flex items-center gap-1">
            <ImageIcon className="size-3" /> {plural(patient.photosCount, 'foto', 'fotos')} ·{' '}
            {plural(patient.sessionsCount, 'sessão', 'sessões')}
          </span>
        </p>
      </div>
      <div className="hidden items-center gap-2 md:flex">
        {patient.lastSessionAt && (
          <span className="text-xs text-midnight/45">Última sessão {formatDate(patient.lastSessionAt)}</span>
        )}
        {!patient.hasConsent && (
          <Badge tone="amber">
            <ShieldAlert className="size-3" /> Termo pendente
          </Badge>
        )}
        {patient.nextReturnAt && <ReturnBadge date={patient.nextReturnAt} />}
      </div>
      <ChevronRight className="size-4 text-midnight/30 transition group-hover:translate-x-0.5 group-hover:text-brand-600" />
    </Link>
  );
}

export function PatientCardSkeleton() {
  return (
    <div className="overflow-hidden rounded-2xl bg-white shadow-card">
      <div className="aspect-[4/3] animate-pulse bg-black/[0.05]" />
      <div className="flex flex-col gap-3 p-4">
        <div className="h-3 w-2/3 animate-pulse rounded bg-black/[0.06]" />
        <div className="h-12 animate-pulse rounded-xl bg-black/[0.04]" />
      </div>
    </div>
  );
}
