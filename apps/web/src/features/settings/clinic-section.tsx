import { zodResolver } from '@hookform/resolvers/zod';
import { updateClinicSchema, type ClinicDto, type UpdateClinicInput } from '@clinifotos/shared';
import { AtSign, ImageUp, Trash2, Upload } from 'lucide-react';
import { useState, type DragEvent, type ReactNode } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Field, Input } from '@/components/ui/form';
import { Card, PageLoader } from '@/components/ui/misc';
import { errorMessage } from '@/lib/api';
import { cn } from '@/lib/utils';
import { useClinic, useRemoveLogo, useUpdateClinic, useUploadLogo } from './api';

const LOGO_TYPES = ['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml'];

/** 000.000.000-00 while it fits a CPF, then 00.000.000/0000-00 (CNPJ). */
function maskDocument(value: string) {
  const d = value.replace(/\D/g, '').slice(0, 14);
  if (d.length <= 11) {
    return d
      .replace(/(\d{3})(\d)/, '$1.$2')
      .replace(/(\d{3})(\d)/, '$1.$2')
      .replace(/(\d{3})(\d{1,2})$/, '$1-$2');
  }
  return d
    .replace(/(\d{2})(\d)/, '$1.$2')
    .replace(/(\d{3})(\d)/, '$1.$2')
    .replace(/(\d{3})(\d)/, '$1/$2')
    .replace(/(\d{4})(\d{1,2})$/, '$1-$2');
}

/** (00) 0000-0000 or (00) 00000-0000. */
function maskPhone(value: string) {
  const d = value.replace(/\D/g, '').slice(0, 11);
  if (d.length <= 2) return d.length ? `(${d}` : '';
  const area = `(${d.slice(0, 2)}) `;
  const rest = d.slice(2);
  const split = rest.length > 8 ? 5 : 4;
  return rest.length > split ? `${area}${rest.slice(0, split)}-${rest.slice(split)}` : `${area}${rest}`;
}

const handle = (value: string) => value.trim().replace(/^@+/, '').replace(/\s+/g, '');

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <fieldset className="grid gap-4 sm:grid-cols-2">
      <legend className="mb-3 text-[11px] font-semibold tracking-[0.14em] text-midnight/45 uppercase">
        {title}
      </legend>
      {children}
    </fieldset>
  );
}

export function ClinicSection() {
  const clinic = useClinic();
  if (!clinic.data) return <PageLoader />;
  return <ClinicForm clinic={clinic.data} />;
}

function ClinicForm({ clinic }: { clinic: ClinicDto }) {
  const update = useUpdateClinic();
  const defaults: UpdateClinicInput = {
    name: clinic.name,
    document: clinic.document ? maskDocument(clinic.document) : '',
    phone: clinic.phone ? maskPhone(clinic.phone) : '',
    email: clinic.email ?? '',
    address: clinic.address ?? '',
    // Stored as "@handle"; the field edits the bare handle and the "@" is added on save.
    instagram: handle(clinic.instagram ?? ''),
  };
  const form = useForm<UpdateClinicInput>({
    resolver: zodResolver(updateClinicSchema),
    defaultValues: defaults,
  });
  const { errors, isDirty } = form.formState;
  const name = form.watch('name');
  const instagram = form.watch('instagram');

  const onSubmit = form.handleSubmit(async (values) => {
    try {
      const saved = await update.mutateAsync({
        ...values,
        instagram: values.instagram ? `@${handle(values.instagram)}` : '',
      });
      form.reset({ ...values, instagram: handle(saved.instagram ?? '') });
      toast.success('Dados da clínica salvos');
    } catch (error) {
      toast.error(errorMessage(error));
    }
  });

  return (
    <div className="flex flex-col gap-6">
      <BrandCard clinic={clinic} name={name} instagram={instagram ? `@${handle(instagram)}` : ''} />

      <Card className="overflow-hidden">
        <form onSubmit={onSubmit} noValidate>
          <div className="flex flex-col gap-8 p-5 sm:p-6">
            <Group title="Dados da clínica">
              <Field label="Nome da clínica" error={errors.name?.message} className="sm:col-span-2">
                <Input {...form.register('name')} />
              </Field>
              <Field label="CNPJ ou CPF" error={errors.document?.message}>
                <Controller
                  control={form.control}
                  name="document"
                  render={({ field }) => (
                    <Input
                      inputMode="numeric"
                      placeholder="00.000.000/0000-00"
                      value={field.value ?? ''}
                      onChange={(event) => field.onChange(maskDocument(event.target.value))}
                      onBlur={field.onBlur}
                    />
                  )}
                />
              </Field>
            </Group>

            <Group title="Contato">
              <Field label="Telefone / WhatsApp" error={errors.phone?.message}>
                <Controller
                  control={form.control}
                  name="phone"
                  render={({ field }) => (
                    <Input
                      inputMode="tel"
                      placeholder="(00) 00000-0000"
                      value={field.value ?? ''}
                      onChange={(event) => field.onChange(maskPhone(event.target.value))}
                      onBlur={field.onBlur}
                    />
                  )}
                />
              </Field>
              <Field label="E-mail" error={errors.email?.message}>
                <Input type="email" placeholder="contato@suaclinica.com.br" {...form.register('email')} />
              </Field>
              <Field label="Instagram" hint="Aparece no rodapé e na marca d’água" className="sm:col-span-2">
                <Controller
                  control={form.control}
                  name="instagram"
                  render={({ field }) => (
                    <div className="relative">
                      <AtSign className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-midnight/40" />
                      <Input
                        className="pl-10"
                        placeholder="suaclinica"
                        value={handle(field.value ?? '')}
                        onChange={(event) => field.onChange(handle(event.target.value))}
                        onBlur={field.onBlur}
                      />
                    </div>
                  )}
                />
              </Field>
            </Group>

            <Group title="Endereço">
              <Field label="Endereço completo" className="sm:col-span-2">
                <Input placeholder="Rua, número, bairro, cidade — UF" {...form.register('address')} />
              </Field>
            </Group>
          </div>

          <div
            className={cn(
              'flex items-center justify-end gap-3 border-t border-black/5 px-5 py-4 transition sm:px-6',
              isDirty ? 'bg-brand-50/60' : 'bg-seashell/50',
            )}
          >
            <span className={cn('mr-auto text-sm', isDirty ? 'text-brand-800' : 'text-midnight/45')}>
              {isDirty ? 'Alterações não salvas' : 'Tudo salvo'}
            </span>
            {isDirty && (
              <Button variant="ghost" onClick={() => form.reset(defaults)}>
                Descartar
              </Button>
            )}
            <Button type="submit" disabled={!isDirty} loading={update.isPending}>
              Salvar alterações
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
}

/** Logo upload with a live preview of how the brand appears on exported before/after images. */
function BrandCard({ clinic, name, instagram }: { clinic: ClinicDto; name: string; instagram: string }) {
  const upload = useUploadLogo();
  const remove = useRemoveLogo();
  const [dragging, setDragging] = useState(false);

  async function send(file: File | undefined) {
    if (!file) return;
    if (!LOGO_TYPES.includes(file.type)) return toast.error('Envie PNG, JPG, WEBP ou SVG');
    try {
      await upload.mutateAsync(file);
      toast.success('Logo atualizado');
    } catch (error) {
      toast.error(errorMessage(error));
    }
  }

  function onDrop(event: DragEvent) {
    event.preventDefault();
    setDragging(false);
    void send(event.dataTransfer.files[0]);
  }

  return (
    <Card className="grid gap-6 p-5 sm:p-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
        <label
          onDragOver={(event) => {
            event.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={onDrop}
          className={cn(
            'group relative flex size-36 shrink-0 cursor-pointer items-center justify-center overflow-hidden rounded-2xl border-2 border-dashed bg-[repeating-conic-gradient(#f4f4f4_0_25%,#ffffff_0_50%)] bg-[length:16px_16px] transition',
            dragging
              ? 'border-brand-400'
              : clinic.logoUrl
                ? 'border-transparent'
                : 'border-black/10 hover:border-brand-300',
          )}
        >
          {clinic.logoUrl ? (
            <img src={clinic.logoUrl} alt="Logo da clínica" className="size-full object-contain p-4" />
          ) : (
            <span className="flex flex-col items-center gap-2 text-center text-xs text-midnight/50">
              <ImageUp className="size-6 text-brand-500" />
              Arraste ou clique
            </span>
          )}
          {clinic.logoUrl && (
            <span className="absolute inset-0 flex items-center justify-center bg-midnight/55 text-sm font-medium text-white opacity-0 transition group-hover:opacity-100">
              Trocar logo
            </span>
          )}
          {upload.isPending && (
            <span className="absolute inset-0 flex items-center justify-center bg-white/80 text-sm">
              Enviando…
            </span>
          )}
          <input
            type="file"
            accept={LOGO_TYPES.join(',')}
            className="sr-only"
            onChange={(event) => {
              void send(event.target.files?.[0]);
              event.target.value = '';
            }}
          />
        </label>
        <div className="min-w-0">
          <h2 className="font-semibold">Logo da clínica</h2>
          <p className="mt-1 text-sm text-midnight/55">
            Prefira PNG com fundo transparente, na horizontal. Até 5 MB.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <label className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-xl bg-brand-50 px-3 text-sm font-medium text-brand-700 hover:bg-brand-100">
              <Upload className="size-4" /> {clinic.logoUrl ? 'Trocar' : 'Enviar logo'}
              <input
                type="file"
                accept={LOGO_TYPES.join(',')}
                className="sr-only"
                onChange={(event) => {
                  void send(event.target.files?.[0]);
                  event.target.value = '';
                }}
              />
            </label>
            {clinic.logoUrl && (
              <Button
                size="sm"
                variant="ghost"
                icon={<Trash2 className="size-4" />}
                loading={remove.isPending}
                onClick={() => remove.mutate()}
              >
                Remover
              </Button>
            )}
          </div>
        </div>
      </div>

      <div>
        <p className="mb-2 text-[11px] font-semibold tracking-[0.14em] text-midnight/45 uppercase">
          Prévia nas exportações
        </p>
        <div className="bg-brand-gradient rounded-2xl p-3">
          <div className="grid grid-cols-2 gap-1.5">
            {['ANTES', 'DEPOIS'].map((label, index) => (
              <div
                key={label}
                className={cn(
                  'relative flex aspect-[4/3] items-end justify-center rounded-lg',
                  index ? 'bg-white/25' : 'bg-white/15',
                )}
              >
                <span className="mb-2 rounded-full bg-white/95 px-2 py-0.5 text-[9px] font-semibold text-midnight">
                  {label}
                </span>
              </div>
            ))}
          </div>
          <div className="mt-3 flex items-center justify-center gap-2 pb-1">
            {clinic.logoUrl ? (
              <span className="rounded-md bg-white/95 px-2 py-1">
                <img src={clinic.logoUrl} alt="" className="h-5 w-auto object-contain" />
              </span>
            ) : null}
            <span className="truncate text-sm font-medium text-white">{instagram || name}</span>
          </div>
        </div>
      </div>
    </Card>
  );
}
