import { zodResolver } from '@hookform/resolvers/zod';
import {
  changePasswordSchema,
  updateProfileSchema,
  type ChangePasswordInput,
  type UpdateProfileInput,
} from '@clinifotos/shared';
import { Building2, CreditCard, KeyRound, UserRound } from 'lucide-react';
import type { ReactNode } from 'react';
import { useForm } from 'react-hook-form';
import { useSearchParams } from 'react-router';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Field, Input } from '@/components/ui/form';
import { Avatar, Card } from '@/components/ui/misc';
import { useAuth } from '@/features/auth/auth-context';
import { errorMessage } from '@/lib/api';
import { cn } from '@/lib/utils';
import { useChangePassword, useUpdateProfile } from './api';
import { ClinicSection } from './clinic-section';
import { PlanSection } from './plan-section';

const SECTIONS = [
  { key: 'plano', label: 'Plano e armazenamento', short: 'Plano', icon: CreditCard, managersOnly: false },
  { key: 'clinica', label: 'Clínica', short: 'Clínica', icon: Building2, managersOnly: true },
  { key: 'perfil', label: 'Seu perfil', short: 'Perfil', icon: UserRound, managersOnly: false },
  { key: 'seguranca', label: 'Segurança', short: 'Segurança', icon: KeyRound, managersOnly: false },
] as const;
type SectionKey = (typeof SECTIONS)[number]['key'];

export function SettingsPage() {
  const { clinic } = useAuth();
  const canManage = clinic?.role === 'OWNER' || clinic?.role === 'ADMIN';
  const sections = SECTIONS.filter((section) => canManage || !section.managersOnly);
  // The section lives in the URL (?secao=) so it can be linked to directly.
  const [params, setParams] = useSearchParams();
  const active: SectionKey = sections.find((s) => s.key === params.get('secao'))?.key ?? 'plano';

  return (
    <>
      <div className="mb-5 lg:mb-6">
        <h1 className="text-2xl font-semibold tracking-tight">Configurações</h1>
        <p className="mt-1 text-sm text-midnight/55">Plano, dados da clínica, perfil e segurança.</p>
      </div>

      <div className="grid gap-6 lg:grid-cols-[220px_1fr] lg:gap-8">
        <nav
          className="-mx-4 flex gap-1.5 overflow-x-auto px-4 [scrollbar-width:none] lg:sticky lg:top-6 lg:mx-0 lg:flex-col lg:self-start lg:overflow-visible lg:px-0"
          aria-label="Seções das configurações"
        >
          {sections.map(({ key, label, short, icon: Icon }) => (
            <button
              key={key}
              onClick={() => setParams({ secao: key }, { replace: true })}
              aria-current={active === key ? 'page' : undefined}
              className={cn(
                'flex shrink-0 cursor-pointer items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium whitespace-nowrap transition lg:py-2.5',
                active === key
                  ? 'bg-white text-midnight shadow-card'
                  : 'text-midnight/55 hover:bg-white/60 hover:text-midnight',
              )}
            >
              <Icon className={cn('size-4', active === key ? 'text-brand-600' : '')} />
              <span className="lg:hidden">{short}</span>
              <span className="hidden lg:inline">{label}</span>
            </button>
          ))}
        </nav>

        <div className="min-w-0">
          {active === 'plano' && <PlanSection canManage={canManage} />}
          {active === 'clinica' && <ClinicSection />}
          {active === 'perfil' && <ProfileSection />}
          {active === 'seguranca' && <PasswordSection />}
        </div>
      </div>
    </>
  );
}

function FormCard({
  title,
  description,
  children,
  footer,
}: {
  title: string;
  description?: ReactNode;
  children: ReactNode;
  footer: ReactNode;
}) {
  return (
    <Card className="overflow-hidden">
      <div className="p-5 sm:p-6">
        <h2 className="font-semibold">{title}</h2>
        {description && <p className="mt-1 text-sm text-midnight/55">{description}</p>}
        <div className="mt-5">{children}</div>
      </div>
      <div className="flex justify-end border-t border-black/5 bg-seashell/50 px-5 py-4 sm:px-6">
        {footer}
      </div>
    </Card>
  );
}

function ProfileSection() {
  const { user, clinic } = useAuth();
  const update = useUpdateProfile();
  const form = useForm<UpdateProfileInput>({
    resolver: zodResolver(updateProfileSchema),
    values: { name: user?.name ?? '', professionalRegistry: user?.professionalRegistry ?? '' },
  });

  const onSubmit = form.handleSubmit(async (values) => {
    try {
      await update.mutateAsync(values);
      toast.success('Perfil atualizado');
    } catch (error) {
      toast.error(errorMessage(error));
    }
  });

  return (
    <form onSubmit={onSubmit} noValidate>
      <FormCard
        title="Seu perfil"
        description={
          <span className="flex items-center gap-2">
            <Avatar name={user?.name ?? ''} size="sm" /> {user?.email} · {clinic?.name}
          </span>
        }
        footer={
          <Button type="submit" loading={update.isPending}>
            Salvar perfil
          </Button>
        }
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Nome" error={form.formState.errors.name?.message}>
            <Input {...form.register('name')} />
          </Field>
          <Field label="Registro profissional" hint="CRM, CRO, COREN, CRBM…">
            <Input {...form.register('professionalRegistry')} />
          </Field>
        </div>
      </FormCard>
    </form>
  );
}

function PasswordSection() {
  const change = useChangePassword();
  const form = useForm<ChangePasswordInput>({ resolver: zodResolver(changePasswordSchema) });
  const { errors } = form.formState;

  const onSubmit = form.handleSubmit(async (values) => {
    try {
      await change.mutateAsync(values);
      form.reset({ currentPassword: '', newPassword: '' });
      toast.success('Senha alterada');
    } catch (error) {
      toast.error(errorMessage(error));
    }
  });

  return (
    <form onSubmit={onSubmit} noValidate>
      <FormCard
        title="Senha de acesso"
        description="Use ao menos 8 caracteres, com letras e números."
        footer={
          <Button type="submit" loading={change.isPending}>
            Alterar senha
          </Button>
        }
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Senha atual" error={errors.currentPassword?.message}>
            <Input type="password" autoComplete="current-password" {...form.register('currentPassword')} />
          </Field>
          <Field label="Nova senha" error={errors.newPassword?.message}>
            <Input type="password" autoComplete="new-password" {...form.register('newPassword')} />
          </Field>
        </div>
      </FormCard>
    </form>
  );
}
