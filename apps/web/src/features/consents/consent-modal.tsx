import { zodResolver } from '@hookform/resolvers/zod';
import { createConsentSchema, type CreateConsentInput, type PatientDto } from '@clinifotos/shared';
import { ShieldCheck } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Checkbox, Field, Input } from '@/components/ui/form';
import { Modal } from '@/components/ui/modal';
import { useConsentTerms, useCreateConsent } from '@/features/sessions/api';
import { errorMessage } from '@/lib/api';

interface Props {
  open: boolean;
  onClose: () => void;
  patient: PatientDto;
}

export function ConsentModal({ open, onClose, patient }: Props) {
  const terms = useConsentTerms();
  const create = useCreateConsent(patient.id);
  const form = useForm<CreateConsentInput>({
    resolver: zodResolver(createConsentSchema),
    values: { signedByName: patient.fullName, allowMarketingUse: false, version: terms.data?.version },
  });

  const onSubmit = form.handleSubmit(async (values) => {
    try {
      await create.mutateAsync(values);
      toast.success('Consentimento registrado');
      onClose();
    } catch (error) {
      toast.error(errorMessage(error));
    }
  });

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Termo de consentimento de imagem"
      description={`LGPD · versão ${terms.data?.version ?? ''}`}
      size="lg"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button
            type="submit"
            form="consent-form"
            loading={create.isPending}
            icon={<ShieldCheck className="size-4" />}
          >
            Registrar consentimento
          </Button>
        </>
      }
    >
      <form id="consent-form" onSubmit={onSubmit} className="flex flex-col gap-4" noValidate>
        <div className="rounded-xl bg-seashell p-4 text-sm leading-relaxed whitespace-pre-line text-midnight/80">
          {terms.data?.text.replace(/\n(?!\n)/g, ' ')}
        </div>
        <Checkbox
          label="O paciente também autoriza o uso das imagens em divulgação (redes sociais, site, WhatsApp)."
          {...form.register('allowMarketingUse')}
        />
        <Field label="Nome de quem assina" error={form.formState.errors.signedByName?.message}>
          <Input {...form.register('signedByName')} />
        </Field>
        <p className="text-xs text-midnight/50">
          Data, hora, IP e o profissional responsável serão registrados junto ao aceite.
        </p>
      </form>
    </Modal>
  );
}
