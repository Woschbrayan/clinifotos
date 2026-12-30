import { zodResolver } from '@hookform/resolvers/zod';
import {
  SUGGESTED_TREATED_AREAS,
  createSessionSchema,
  type CreateSessionInput,
  type SessionDto,
} from '@clinifotos/shared';
import { useId, useMemo } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Field, Input, Textarea } from '@/components/ui/form';
import { Modal } from '@/components/ui/modal';
import { TagInput } from '@/components/ui/tag-input';
import { errorMessage } from '@/lib/api';
import { toDateInput } from '@/lib/utils';
import { useCategories, useSaveSession, useTreatedAreas } from './api';

interface Props {
  open: boolean;
  onClose: () => void;
  patientId: string;
  session?: SessionDto;
  onCreated?: (session: SessionDto) => void;
}

export function SessionFormModal({ open, onClose, patientId, session, onCreated }: Props) {
  const categoriesListId = useId();
  const categories = useCategories();
  const usedAreas = useTreatedAreas();
  const save = useSaveSession(patientId, session?.id);
  const form = useForm<CreateSessionInput>({
    resolver: zodResolver(createSessionSchema),
    values: {
      title: session?.title ?? '',
      categoryName: session?.category?.name ?? '',
      performedAt: toDateInput(session?.performedAt) || new Date().toISOString().slice(0, 10),
      treatedAreas: session?.treatedAreas ?? [],
      notes: session?.notes ?? '',
    },
  });
  const { errors } = form.formState;

  // The clinic's own vocabulary first, then the built-in suggestions.
  const areaSuggestions = useMemo(
    () => [...new Set([...(usedAreas.data ?? []), ...SUGGESTED_TREATED_AREAS])],
    [usedAreas.data],
  );

  const onSubmit = form.handleSubmit(async (values) => {
    try {
      const saved = await save.mutateAsync(values);
      toast.success(session ? 'Sessão atualizada' : 'Sessão registrada');
      onClose();
      if (!session) onCreated?.(saved);
    } catch (error) {
      toast.error(errorMessage(error));
    }
  });

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={session ? 'Editar sessão' : 'Nova sessão'}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit" form="session-form" loading={save.isPending}>
            {session ? 'Salvar' : 'Salvar e adicionar fotos'}
          </Button>
        </>
      }
    >
      <form id="session-form" onSubmit={onSubmit} className="flex flex-col gap-4" noValidate>
        <Field label="Procedimento" error={errors.title?.message}>
          <Input autoFocus placeholder="Ex.: Toxina botulínica" {...form.register('title')} />
        </Field>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Data" error={errors.performedAt?.message}>
            <Input type="date" {...form.register('performedAt')} />
          </Field>
          <Field label="Categoria" hint="Digite ou escolha uma existente">
            <Input
              list={categoriesListId}
              placeholder="Ex.: Injetáveis"
              autoComplete="off"
              {...form.register('categoryName')}
            />
            <datalist id={categoriesListId}>
              {categories.data?.map((category) => (
                <option key={category.id} value={category.name} />
              ))}
            </datalist>
          </Field>
        </div>

        <div className="flex flex-col gap-1.5">
          <span className="text-sm font-medium text-midnight/80">Áreas tratadas</span>
          <Controller
            control={form.control}
            name="treatedAreas"
            render={({ field }) => (
              <TagInput
                value={field.value ?? []}
                onChange={field.onChange}
                suggestions={areaSuggestions}
                placeholder="Digite a área e pressione Enter"
              />
            )}
          />
        </div>

        <Field label="Anotações">
          <Textarea rows={3} placeholder="Produto, quantidade, observações…" {...form.register('notes')} />
        </Field>
      </form>
    </Modal>
  );
}
