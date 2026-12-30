import { zodResolver } from '@hookform/resolvers/zod';
import {
  GENDER_LABELS,
  createPatientSchema,
  type CreatePatientInput,
  type PatientDto,
} from '@clinifotos/shared';
import { useForm } from 'react-hook-form';
import { useNavigate } from 'react-router';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Field, Input, Select, Textarea } from '@/components/ui/form';
import { Modal } from '@/components/ui/modal';
import { errorMessage } from '@/lib/api';
import { toDateInput } from '@/lib/utils';
import { useSavePatient } from './api';

interface Props {
  open: boolean;
  onClose: () => void;
  patient?: PatientDto;
}

export function PatientFormModal({ open, onClose, patient }: Props) {
  const navigate = useNavigate();
  const save = useSavePatient(patient?.id);
  const form = useForm<CreatePatientInput>({
    resolver: zodResolver(createPatientSchema),
    values: {
      fullName: patient?.fullName ?? '',
      cpf: patient?.cpf ?? '',
      birthDate: toDateInput(patient?.birthDate),
      gender: patient?.gender ?? 'NOT_INFORMED',
      phone: patient?.phone ?? '',
      email: patient?.email ?? '',
      notes: patient?.notes ?? '',
      nextReturnAt: toDateInput(patient?.nextReturnAt),
    },
  });
  const { errors } = form.formState;

  const onSubmit = form.handleSubmit(async (values) => {
    try {
      const saved = await save.mutateAsync(values);
      toast.success(patient ? 'Paciente atualizado' : 'Paciente cadastrado');
      onClose();
      form.reset();
      if (!patient) navigate(`/pacientes/${saved.id}`);
    } catch (error) {
      toast.error(errorMessage(error));
    }
  });

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={patient ? 'Editar paciente' : 'Novo paciente'}
      size="lg"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit" form="patient-form" loading={save.isPending}>
            Salvar
          </Button>
        </>
      }
    >
      <form id="patient-form" onSubmit={onSubmit} className="grid gap-4 sm:grid-cols-2" noValidate>
        <Field label="Nome completo *" error={errors.fullName?.message} className="sm:col-span-2">
          <Input autoFocus {...form.register('fullName')} />
        </Field>
        <Field label="CPF" error={errors.cpf?.message}>
          <Input inputMode="numeric" placeholder="000.000.000-00" {...form.register('cpf')} />
        </Field>
        <Field label="Data de nascimento" error={errors.birthDate?.message}>
          <Input type="date" {...form.register('birthDate')} />
        </Field>
        <Field label="Gênero">
          <Select {...form.register('gender')}>
            {Object.entries(GENDER_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Telefone / WhatsApp" error={errors.phone?.message}>
          <Input inputMode="tel" {...form.register('phone')} />
        </Field>
        <Field label="E-mail" error={errors.email?.message}>
          <Input type="email" {...form.register('email')} />
        </Field>
        <Field label="Próximo retorno" error={errors.nextReturnAt?.message}>
          <Input type="date" {...form.register('nextReturnAt')} />
        </Field>
        <Field label="Observações" className="sm:col-span-2">
          <Textarea placeholder="Alergias, histórico, preferências…" {...form.register('notes')} />
        </Field>
      </form>
    </Modal>
  );
}
