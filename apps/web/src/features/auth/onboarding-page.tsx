import { zodResolver } from '@hookform/resolvers/zod';
import { completeOnboardingSchema, type CompleteOnboardingInput } from '@clinifotos/shared';
import { Camera, ShieldCheck, SplitSquareHorizontal } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { Logo } from '@/components/brand/logo';
import { Button } from '@/components/ui/button';
import { Field, Input } from '@/components/ui/form';
import { Card } from '@/components/ui/misc';
import { useClinic, useCompleteOnboarding } from '@/features/settings/api';
import { errorMessage } from '@/lib/api';
import { useAuth } from './auth-context';

const highlights = [
  { icon: Camera, title: 'Fotos padronizadas', text: 'Ângulos guiados para comparações fiéis.' },
  { icon: SplitSquareHorizontal, title: 'Antes e depois', text: 'Montagens prontas com o logo da clínica.' },
  { icon: ShieldCheck, title: 'LGPD', text: 'Consentimento, criptografia e trilha de auditoria.' },
];

export function OnboardingPage() {
  const { user, clinic } = useAuth();
  const { data: clinicData } = useClinic();
  const complete = useCompleteOnboarding();

  const form = useForm<CompleteOnboardingInput>({
    resolver: zodResolver(completeOnboardingSchema),
    values: {
      profile: { name: user?.name ?? '', professionalRegistry: user?.professionalRegistry ?? '' },
      clinic: {
        name: clinicData?.name ?? clinic?.name ?? '',
        phone: clinicData?.phone ?? '',
        document: clinicData?.document ?? '',
        instagram: clinicData?.instagram ?? '',
      },
    },
  });
  const { errors } = form.formState;

  const onSubmit = form.handleSubmit(async (values) => {
    try {
      await complete.mutateAsync(values);
      toast.success('Tudo pronto! Bem-vindo ao Clinifotos.');
    } catch (error) {
      toast.error(errorMessage(error));
    }
  });

  return (
    <div className="bg-splash flex min-h-dvh items-center justify-center p-4">
      <Card className="grid w-full max-w-4xl overflow-hidden md:grid-cols-[1fr_1.2fr]">
        <div className="flex flex-col gap-8 bg-brand-50 p-8">
          <Logo className="h-9" />
          <div>
            <h1 className="text-2xl font-semibold">Vamos configurar sua clínica</h1>
            <p className="mt-2 text-sm text-midnight/60">Leva menos de um minuto.</p>
          </div>
          <ul className="flex flex-col gap-5">
            {highlights.map(({ icon: Icon, title, text }) => (
              <li key={title} className="flex gap-3">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-white text-brand-600">
                  <Icon className="size-5" />
                </span>
                <span>
                  <span className="block text-sm font-semibold">{title}</span>
                  <span className="text-sm text-midnight/60">{text}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>

        <form onSubmit={onSubmit} className="flex flex-col gap-4 p-8" noValidate>
          <p className="text-xs font-semibold tracking-wider text-brand-600 uppercase">Você</p>
          <Field label="Nome completo" error={errors.profile?.name?.message}>
            <Input {...form.register('profile.name')} />
          </Field>
          <Field label="Registro profissional" hint="CRM, CRO, COREN, CRBM…">
            <Input {...form.register('profile.professionalRegistry')} />
          </Field>

          <p className="mt-2 text-xs font-semibold tracking-wider text-brand-600 uppercase">Clínica</p>
          <Field label="Nome da clínica" error={errors.clinic?.name?.message}>
            <Input {...form.register('clinic.name')} />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Telefone / WhatsApp">
              <Input {...form.register('clinic.phone')} />
            </Field>
            <Field label="CNPJ / CPF">
              <Input {...form.register('clinic.document')} />
            </Field>
          </div>
          <Field label="Instagram" hint="Usado na marca d'água das exportações">
            <Input placeholder="@suaclinica" {...form.register('clinic.instagram')} />
          </Field>
          <Button type="submit" size="lg" className="mt-2" loading={complete.isPending}>
            Começar agora
          </Button>
        </form>
      </Card>
    </div>
  );
}
