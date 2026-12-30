import type { ListPatientsQuery } from '@clinifotos/shared';
import { LayoutGrid, List, Plus, Search, Users, X } from 'lucide-react';
import { useDeferredValue, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/misc';
import { cn } from '@/lib/utils';
import { usePatients } from './api';
import { PatientCard, PatientCardSkeleton, PatientRow } from './patient-card';
import { PatientFormModal } from './patient-form-modal';

type Sort = NonNullable<ListPatientsQuery['sort']>;
type Filter = NonNullable<ListPatientsQuery['filter']>;
type View = 'grid' | 'list';

const SORTS: { value: Sort; label: string }[] = [
  { value: 'recent', label: 'Recentes' },
  { value: 'name', label: 'A–Z' },
  { value: 'nextReturn', label: 'Próximo retorno' },
];

const FILTERS: { value: Filter; label: string }[] = [
  { value: 'all', label: 'Todos' },
  { value: 'upcoming-return', label: 'Retorno em 30 dias' },
  { value: 'pending-consent', label: 'Termo pendente' },
];

const VIEW_KEY = 'clinifotos.patients-view';

function readView(): View {
  try {
    return localStorage.getItem(VIEW_KEY) === 'list' ? 'list' : 'grid';
  } catch {
    return 'grid';
  }
}

function Segmented<T extends string>({
  options,
  value,
  onChange,
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <div className="flex shrink-0 gap-1 rounded-xl bg-black/[0.04] p-1">
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          onClick={() => onChange(option.value)}
          className={cn(
            'cursor-pointer rounded-lg px-3 py-1.5 text-sm font-medium whitespace-nowrap transition',
            value === option.value
              ? 'bg-white text-midnight shadow-sm'
              : 'text-midnight/55 hover:text-midnight',
          )}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

export function PatientsPage() {
  const [params, setParams] = useSearchParams();
  const [search, setSearch] = useState(params.get('busca') ?? '');
  const [sort, setSort] = useState<Sort>('recent');
  const [filter, setFilter] = useState<Filter>('all');
  const [page, setPage] = useState(1);
  const [view, setView] = useState<View>(readView);
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    try {
      localStorage.setItem(VIEW_KEY, view);
    } catch {
      // Preference simply isn't remembered.
    }
  }, [view]);

  // Deferred value gives real-time search without a request per keystroke while typing fast.
  const deferredSearch = useDeferredValue(search.trim());
  const { data, isLoading, isFetching } = usePatients({
    search: deferredSearch || undefined,
    sort,
    filter,
    page,
    pageSize: 24,
  });

  const resetPage = () => setPage(1);
  const hasQuery = Boolean(deferredSearch) || filter !== 'all';

  return (
    <>
      <div className="mb-5 flex flex-wrap items-end justify-between gap-4 lg:mb-6">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Pacientes</h1>
          <p className="mt-1 text-sm text-midnight/55">
            {data
              ? hasQuery
                ? `${data.total} ${data.total === 1 ? 'resultado' : 'resultados'}`
                : `${data.total} ${data.total === 1 ? 'paciente cadastrado' : 'pacientes cadastrados'}`
              : ' '}
          </p>
        </div>
        {/* Phones use the + button in the bottom navigation. */}
        <div className="hidden sm:block">
          <Button icon={<Plus className="size-4" />} onClick={() => setCreating(true)}>
            Novo paciente
          </Button>
        </div>
      </div>

      <div className="sticky top-14 z-20 -mx-4 mb-5 flex flex-col gap-3 bg-seashell/95 px-4 py-2 backdrop-blur lg:static lg:mx-0 lg:bg-transparent lg:px-0 lg:py-0 lg:backdrop-blur-none">
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-4 size-[18px] -translate-y-1/2 text-midnight/40" />
          <input
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              resetPage();
              if (params.has('busca')) setParams({}, { replace: true });
            }}
            placeholder="Buscar por nome, CPF, telefone ou procedimento"
            aria-label="Buscar pacientes"
            className="h-12 w-full rounded-2xl border border-black/10 bg-white pr-11 pl-11 text-sm shadow-card transition placeholder:text-midnight/40 focus:border-brand-400 focus:ring-4 focus:ring-brand-400/15 focus:outline-none"
          />
          {search && (
            <button
              onClick={() => {
                setSearch('');
                resetPage();
              }}
              className="absolute top-1/2 right-3 -translate-y-1/2 cursor-pointer rounded-full p-1 text-midnight/40 hover:bg-black/5"
              aria-label="Limpar busca"
            >
              <X className="size-4" />
            </button>
          )}
        </div>
        <div className="-mx-4 flex items-center gap-2 overflow-x-auto px-4 [scrollbar-width:none] lg:mx-0 lg:px-0">
          <div className="flex shrink-0 gap-1.5">
            {FILTERS.map((option) => (
              <button
                key={option.value}
                onClick={() => {
                  setFilter(option.value);
                  resetPage();
                }}
                className={cn(
                  'cursor-pointer rounded-full border px-3 py-1.5 text-sm whitespace-nowrap transition',
                  filter === option.value
                    ? 'border-midnight bg-midnight text-white'
                    : 'border-black/10 bg-white text-midnight/70 hover:border-black/25',
                )}
              >
                {option.label}
              </button>
            ))}
          </div>
          <div className="ml-auto flex shrink-0 items-center gap-2 pl-2">
            <Segmented
              options={SORTS}
              value={sort}
              onChange={(value) => {
                setSort(value);
                resetPage();
              }}
            />
            <div className="hidden gap-1 rounded-xl bg-black/[0.04] p-1 sm:flex">
              {(
                [
                  ['grid', LayoutGrid, 'Grade'],
                  ['list', List, 'Lista'],
                ] as const
              ).map(([value, Icon, label]) => (
                <button
                  key={value}
                  onClick={() => setView(value)}
                  className={cn(
                    'cursor-pointer rounded-lg p-1.5 transition',
                    view === value
                      ? 'bg-white text-midnight shadow-sm'
                      : 'text-midnight/45 hover:text-midnight',
                  )}
                  aria-label={`Visualizar em ${label.toLowerCase()}`}
                  aria-pressed={view === value}
                >
                  <Icon className="size-4" />
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
          {Array.from({ length: 6 }, (_, index) => (
            <PatientCardSkeleton key={index} />
          ))}
        </div>
      ) : data && data.items.length > 0 ? (
        <div className={cn('transition-opacity', isFetching && 'opacity-70')}>
          {/* Phones always get compact rows; the grid/list toggle applies from `sm` up. */}
          {view === 'grid' && (
            <div className="hidden gap-4 sm:grid sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
              {data.items.map((patient) => (
                <PatientCard key={patient.id} patient={patient} />
              ))}
            </div>
          )}
          {
            <div className={cn('flex flex-col gap-2', view === 'grid' && 'sm:hidden')}>
              {data.items.map((patient) => (
                <PatientRow key={patient.id} patient={patient} />
              ))}
            </div>
          }
          {data.totalPages > 1 && (
            <div className="mt-6 flex items-center justify-center gap-3 text-sm">
              <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
                Anterior
              </Button>
              <span className="text-midnight/60 tabular-nums">
                {data.page} / {data.totalPages}
              </span>
              <Button
                variant="outline"
                size="sm"
                disabled={page >= data.totalPages}
                onClick={() => setPage((p) => p + 1)}
              >
                Próxima
              </Button>
            </div>
          )}
        </div>
      ) : (
        <div className="rounded-2xl bg-white shadow-card">
          <EmptyState
            icon={<Users className="size-6" />}
            title={hasQuery ? 'Nenhum paciente encontrado' : 'Nenhum paciente ainda'}
            description={
              hasQuery
                ? 'Tente outro termo ou remova o filtro.'
                : 'Cadastre o primeiro paciente para começar a registrar fotos.'
            }
            action={
              !hasQuery && (
                <Button icon={<Plus className="size-4" />} onClick={() => setCreating(true)}>
                  Cadastrar paciente
                </Button>
              )
            }
          />
        </div>
      )}

      <PatientFormModal open={creating} onClose={() => setCreating(false)} />
    </>
  );
}
