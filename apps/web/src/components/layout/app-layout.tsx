import { ROLE_LABELS, formatBytes } from '@clinifotos/shared';
import { Camera, House, LogOut, Plus, Search, Settings, Users, type LucideIcon } from 'lucide-react';
import { Link, NavLink, Outlet, useMatch } from 'react-router';
import { Logo } from '@/components/brand/logo';
import { Avatar } from '@/components/ui/misc';
import { useAuth } from '@/features/auth/auth-context';
import { PatientActionsProvider, usePatientActions } from '@/features/patients/patient-actions';
import { useClinicUsage } from '@/features/settings/api';
import { cn } from '@/lib/utils';

const navigation = [
  { to: '/', label: 'Início', icon: House, end: true },
  { to: '/pacientes', label: 'Pacientes', icon: Users, end: false },
  { to: '/configuracoes', label: 'Configurações', icon: Settings, end: false },
];

const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform);

export function AppLayout() {
  return (
    <PatientActionsProvider>
      <Shell />
    </PatientActionsProvider>
  );
}

function Shell() {
  const { user, logout } = useAuth();
  const { openNewPatient, openSearch } = usePatientActions();
  // The before/after editor has its own bottom action bar on phones.
  const inEditor = Boolean(useMatch('/pacientes/:id/antes-e-depois'));

  return (
    <div className="flex min-h-dvh">
      <Sidebar />

      <div className="flex min-w-0 flex-1 flex-col lg:pl-[264px]">
        {/* Phone header */}
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b border-black/5 bg-white/90 px-4 pt-[env(safe-area-inset-top)] backdrop-blur lg:hidden">
          <Link to="/" aria-label="Início">
            <Logo className="h-7" />
          </Link>
          <div className="flex items-center gap-1">
            <button
              onClick={openSearch}
              className="cursor-pointer rounded-xl p-2 text-midnight/60 hover:bg-black/5"
              aria-label="Buscar paciente"
            >
              <Search className="size-5" />
            </button>
            <Link to="/configuracoes?secao=perfil" aria-label="Seu perfil">
              <Avatar name={user?.name ?? ''} size="sm" />
            </Link>
            <button
              onClick={logout}
              className="cursor-pointer rounded-xl p-2 text-midnight/50 hover:bg-black/5"
              aria-label="Sair"
            >
              <LogOut className="size-4" />
            </button>
          </div>
        </header>

        <main
          className={cn(
            'mx-auto w-full max-w-7xl flex-1 px-4 py-5 sm:px-6 lg:px-10 lg:py-10',
            !inEditor && 'pb-28 lg:pb-10',
          )}
        >
          <Outlet />
        </main>
      </div>

      {/* Phone bottom navigation (matches the app mockup in the brand identity) */}
      {!inEditor && (
        <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-black/5 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden">
          <div className="mx-auto grid h-16 max-w-md grid-cols-4 items-center">
            {navigation.slice(0, 2).map(({ to, label, icon, end }) => (
              <BottomLink key={to} to={to} end={end} label={label} icon={icon} />
            ))}
            <div className="flex justify-center">
              <button
                onClick={openNewPatient}
                className="-mt-6 flex size-14 cursor-pointer items-center justify-center rounded-full bg-brand-600 text-white shadow-lg shadow-brand-600/40 active:scale-95"
                aria-label="Novo paciente"
              >
                <Plus className="size-6" />
              </button>
            </div>
            <BottomLink to="/configuracoes" end={false} label="Ajustes" icon={Settings} />
          </div>
        </nav>
      )}
    </div>
  );
}

function Sidebar() {
  const { user, clinic, logout } = useAuth();
  const { openBeforeAfter, openSearch } = usePatientActions();
  const usage = useClinicUsage();
  const percent = usage.data
    ? Math.min(100, (usage.data.storageUsedBytes / usage.data.storageLimitBytes) * 100)
    : 0;

  return (
    <aside className="fixed inset-y-0 left-0 hidden w-[264px] flex-col border-r border-black/[0.06] bg-white lg:flex">
      <Link to="/" className="px-6 pt-7 pb-6" aria-label="Início">
        <Logo className="h-9" />
      </Link>

      <div className="flex flex-col gap-2 px-4">
        <button
          onClick={openSearch}
          className="group flex h-10 cursor-pointer items-center gap-2.5 rounded-xl border border-black/[0.08] bg-seashell/50 px-3 text-sm text-midnight/50 transition hover:border-black/15 hover:bg-white"
        >
          <Search className="size-4" />
          <span className="flex-1 text-left">Buscar paciente</span>
          <kbd className="rounded-md border border-black/10 bg-white px-1.5 py-0.5 font-sans text-[10px] font-medium text-midnight/45">
            {isMac ? '⌘K' : 'Ctrl K'}
          </kbd>
        </button>
        <button
          onClick={openBeforeAfter}
          className="flex h-10 cursor-pointer items-center justify-center gap-2 rounded-xl bg-brand-600 text-sm font-semibold text-white shadow-sm shadow-brand-600/25 transition hover:bg-brand-700"
        >
          <Camera className="size-4" /> Novo antes e depois
        </button>
      </div>

      <nav className="mt-7 flex flex-col gap-0.5 px-4" aria-label="Navegação principal">
        <p className="px-3 pb-2 text-[11px] font-semibold tracking-[0.14em] text-midnight/35 uppercase">
          Menu
        </p>
        {navigation.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) =>
              cn(
                'group relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors',
                isActive
                  ? 'bg-brand-50 text-brand-700'
                  : 'text-midnight/65 hover:bg-black/[0.03] hover:text-midnight',
              )
            }
          >
            {({ isActive }) => (
              <>
                {isActive && (
                  <span className="absolute top-1/2 -left-4 h-5 w-1 -translate-y-1/2 rounded-r-full bg-brand-600" />
                )}
                <Icon className={cn('size-[18px]', isActive ? 'text-brand-600' : 'text-midnight/45')} />
                <span className="flex-1">{label}</span>
                {to === '/pacientes' && usage.data && (
                  <span
                    className={cn(
                      'rounded-md px-1.5 py-0.5 text-[11px] font-semibold tabular-nums',
                      isActive ? 'bg-white text-brand-700' : 'bg-black/[0.04] text-midnight/50',
                    )}
                  >
                    {usage.data.patientsCount}
                  </span>
                )}
              </>
            )}
          </NavLink>
        ))}
      </nav>

      <div className="mt-auto flex flex-col gap-3 p-4">
        {usage.data && (
          <Link
            to="/configuracoes?secao=plano"
            className="rounded-2xl border border-black/[0.06] p-3.5 transition hover:border-brand-200 hover:bg-brand-50/40"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-midnight/55">Armazenamento</span>
              <span className="rounded-full bg-brand-50 px-2 py-0.5 text-[10px] font-semibold text-brand-700">
                {usage.data.plan.name}
              </span>
            </div>
            <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-black/[0.06]">
              <div
                className={cn('h-full rounded-full', percent > 90 ? 'bg-red-500' : 'bg-brand-600')}
                style={{ width: `${Math.max(percent, 2)}%` }}
              />
            </div>
            <p className="mt-2 text-[11px] text-midnight/50 tabular-nums">
              {formatBytes(usage.data.storageUsedBytes)} de {formatBytes(usage.data.storageLimitBytes)}
            </p>
          </Link>
        )}

        <div className="flex items-center gap-3 rounded-2xl px-2 py-1.5">
          <Link to="/configuracoes?secao=perfil" className="flex min-w-0 flex-1 items-center gap-3">
            <Avatar name={user?.name ?? ''} size="sm" />
            <span className="min-w-0">
              <span className="block truncate text-sm font-semibold">{user?.name}</span>
              <span className="block truncate text-xs text-midnight/50">
                {clinic?.name} · {clinic && ROLE_LABELS[clinic.role]}
              </span>
            </span>
          </Link>
          <button
            onClick={logout}
            className="cursor-pointer rounded-lg p-1.5 text-midnight/40 transition hover:bg-black/5 hover:text-midnight"
            aria-label="Sair"
            title="Sair"
          >
            <LogOut className="size-4" />
          </button>
        </div>
      </div>
    </aside>
  );
}

function BottomLink({
  to,
  end,
  label,
  icon: Icon,
}: {
  to: string;
  end: boolean;
  label: string;
  icon: LucideIcon;
}) {
  return (
    <NavLink
      to={to}
      end={end}
      className={({ isActive }) =>
        cn(
          'flex flex-col items-center gap-1 text-[11px] font-medium',
          isActive ? 'text-brand-600' : 'text-midnight/50',
        )
      }
    >
      <Icon className="size-5" />
      {label}
    </NavLink>
  );
}
