import {
  MAX_STORAGE_ADDON_PACKS,
  PLAN_FEATURE_LABELS,
  STORAGE_ADDON_PACK,
  formatBytes,
  formatPrice,
  type ClinicUsageDto,
  type PlanDto,
} from '@clinifotos/shared';
import { Check, HardDrive, Minus, Plus } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Card, PageLoader } from '@/components/ui/misc';
import { Modal } from '@/components/ui/modal';
import { errorMessage } from '@/lib/api';
import { cn } from '@/lib/utils';
import { useChangePlan, useClinicUsage, usePlans, useUpdateStoragePacks } from './api';

type PendingChange =
  { kind: 'plan'; plan: PlanDto; newTotal: number } | { kind: 'packs'; packs: number; newTotal: number };

const packSize = formatBytes(STORAGE_ADDON_PACK.sizeBytes);
const packPrice = formatPrice(STORAGE_ADDON_PACK.priceCents);

export function PlanSection({ canManage }: { canManage: boolean }) {
  const usage = useClinicUsage();
  const plans = usePlans();
  const [pending, setPending] = useState<PendingChange | null>(null);

  if (!usage.data || !plans.data) return <PageLoader />;
  const data = usage.data;

  return (
    <div className="flex flex-col gap-6">
      <PlanSummary usage={data} />

      <section>
        <div className="mb-3 flex items-end justify-between gap-3">
          <div>
            <h2 className="font-semibold">Planos</h2>
            <p className="text-sm text-midnight/55">
              Mude quando quiser; o armazenamento extra continua com você.
            </p>
          </div>
        </div>
        <div className="grid gap-4 md:grid-cols-3">
          {plans.data.map((plan) => (
            <PlanCard
              key={plan.code}
              plan={plan}
              current={plan.code === data.plan.code}
              highlighted={plan.code === 'PRO'}
              canManage={canManage}
              onChoose={() =>
                setPending({
                  kind: 'plan',
                  plan,
                  newTotal: plan.priceCents + data.extraStoragePacks * STORAGE_ADDON_PACK.priceCents,
                })
              }
            />
          ))}
        </div>
      </section>

      <StorageAddons
        key={data.extraStoragePacks}
        usage={data}
        canManage={canManage}
        onConfirm={(packs) =>
          setPending({
            kind: 'packs',
            packs,
            newTotal: data.plan.priceCents + packs * STORAGE_ADDON_PACK.priceCents,
          })
        }
      />

      {!canManage && (
        <p className="text-sm text-midnight/55">
          Apenas o proprietário ou um administrador da clínica pode alterar o plano.
        </p>
      )}

      <ConfirmChange usage={data} pending={pending} onClose={() => setPending(null)} />
    </div>
  );
}

function PlanSummary({ usage }: { usage: ClinicUsageDto }) {
  const percent = Math.min(100, (usage.storageUsedBytes / usage.storageLimitBytes) * 100);
  const extraBytes = usage.extraStoragePacks * STORAGE_ADDON_PACK.sizeBytes;
  return (
    <section className="hero-beams relative overflow-hidden rounded-3xl bg-midnight text-white">
      <div className="relative grid gap-6 p-6 sm:p-8 md:grid-cols-2">
        <div>
          <p className="text-xs font-medium tracking-[0.18em] text-brand-200 uppercase">Plano atual</p>
          <p className="mt-2 text-3xl font-semibold">{usage.plan.name}</p>
          <p className="mt-4 text-sm text-white/60">Total mensal</p>
          <p className="text-4xl font-light tracking-tight tabular-nums">
            {formatPrice(usage.monthlyTotalCents)}
          </p>
          <ul className="mt-3 space-y-1 text-sm text-white/70">
            <li className="flex justify-between gap-6 sm:max-w-xs">
              <span>Plano {usage.plan.name}</span>
              <span className="tabular-nums">{formatPrice(usage.plan.priceCents)}</span>
            </li>
            {usage.extraStoragePacks > 0 && (
              <li className="flex justify-between gap-6 sm:max-w-xs">
                <span>
                  {usage.extraStoragePacks} × {packSize} extra
                </span>
                <span className="tabular-nums">
                  {formatPrice(usage.extraStoragePacks * STORAGE_ADDON_PACK.priceCents)}
                </span>
              </li>
            )}
          </ul>
        </div>
        <div className="flex flex-col justify-end rounded-2xl bg-white/10 p-5 backdrop-blur">
          <div className="flex items-center gap-2 text-sm text-white/70">
            <HardDrive className="size-4" /> Armazenamento
          </div>
          <p className="mt-2">
            <span className="text-2xl font-light tabular-nums">{formatBytes(usage.storageUsedBytes)}</span>
            <span className="text-white/60"> de {formatBytes(usage.storageLimitBytes)}</span>
          </p>
          <div className="mt-3 h-2 overflow-hidden rounded-full bg-white/15">
            <div
              className={cn('h-full rounded-full', percent > 90 ? 'bg-red-400' : 'bg-brand-300')}
              style={{ width: `${Math.max(percent, 1.5)}%` }}
            />
          </div>
          <p className="mt-2 text-xs text-white/55">
            {formatBytes(usage.plan.storageLimitBytes)} do plano
            {extraBytes > 0 && ` + ${formatBytes(extraBytes)} extras`} · {usage.patientsCount}{' '}
            {usage.patientsCount === 1 ? 'paciente' : 'pacientes'}
            {usage.plan.maxPatients ? ` de ${usage.plan.maxPatients}` : ''}
          </p>
        </div>
      </div>
    </section>
  );
}

function PlanCard({
  plan,
  current,
  highlighted,
  canManage,
  onChoose,
}: {
  plan: PlanDto;
  current: boolean;
  highlighted: boolean;
  canManage: boolean;
  onChoose: () => void;
}) {
  const items = [
    `${formatBytes(plan.storageLimitBytes)} de armazenamento`,
    plan.maxPatients ? `Até ${plan.maxPatients} pacientes` : 'Pacientes ilimitados',
    'Câmera com guia e fantasma',
    ...plan.features.map((feature) => PLAN_FEATURE_LABELS[feature] ?? feature),
  ];
  return (
    <Card
      className={cn(
        'relative flex flex-col p-5',
        current ? 'ring-2 ring-brand-600' : highlighted && 'ring-1 ring-brand-200',
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <h3 className="font-semibold">{plan.name}</h3>
        {current ? (
          <span className="rounded-full bg-brand-600 px-2.5 py-0.5 text-[11px] font-semibold text-white">
            Plano atual
          </span>
        ) : (
          highlighted && (
            <span className="rounded-full bg-brand-50 px-2.5 py-0.5 text-[11px] font-semibold text-brand-700">
              Mais completo
            </span>
          )
        )}
      </div>
      <p className="mt-3">
        <span className="text-3xl font-light tracking-tight tabular-nums">
          {plan.priceCents ? formatPrice(plan.priceCents) : 'Grátis'}
        </span>
        {plan.priceCents > 0 && <span className="text-sm text-midnight/50">/mês</span>}
      </p>
      <ul className="mt-4 flex flex-1 flex-col gap-2 text-sm">
        {items.map((item) => (
          <li key={item} className="flex items-start gap-2 text-midnight/75">
            <Check className="mt-0.5 size-4 shrink-0 text-brand-600" />
            {item}
          </li>
        ))}
      </ul>
      {!current && canManage && (
        <Button className="mt-5" variant={highlighted ? 'primary' : 'outline'} onClick={onChoose}>
          Mudar para {plan.name}
        </Button>
      )}
    </Card>
  );
}

function StorageAddons({
  usage,
  canManage,
  onConfirm,
}: {
  usage: ClinicUsageDto;
  canManage: boolean;
  onConfirm: (packs: number) => void;
}) {
  const [packs, setPacks] = useState(usage.extraStoragePacks);
  const changed = packs !== usage.extraStoragePacks;
  const set = (value: number) => setPacks(Math.min(MAX_STORAGE_ADDON_PACKS, Math.max(0, value)));

  return (
    <Card className="grid gap-5 p-5 sm:p-6 md:grid-cols-[1fr_auto] md:items-center">
      <div>
        <h2 className="font-semibold">Armazenamento extra</h2>
        <p className="mt-1 text-sm text-midnight/55">
          Pacotes de <strong className="font-semibold text-midnight">{packSize}</strong> por{' '}
          <strong className="font-semibold text-midnight">{packPrice}/mês</strong>, somados a qualquer plano.
        </p>
        <p className="mt-3 text-sm">
          {packs > 0 ? (
            <>
              +{formatBytes(packs * STORAGE_ADDON_PACK.sizeBytes)} ·{' '}
              <span className="font-semibold tabular-nums">
                {formatPrice(packs * STORAGE_ADDON_PACK.priceCents)}/mês
              </span>
            </>
          ) : (
            <span className="text-midnight/50">Nenhum pacote extra contratado.</span>
          )}
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex items-center rounded-2xl border border-black/10 bg-white p-1">
          <button
            type="button"
            onClick={() => set(packs - 1)}
            disabled={!canManage || packs === 0}
            className="flex size-10 cursor-pointer items-center justify-center rounded-xl hover:bg-black/5 disabled:cursor-not-allowed disabled:opacity-30"
            aria-label="Remover pacote"
          >
            <Minus className="size-4" />
          </button>
          <span className="w-16 text-center">
            <span className="block text-lg font-semibold tabular-nums">{packs}</span>
            <span className="block text-[10px] text-midnight/45 uppercase">
              {packs === 1 ? 'pacote' : 'pacotes'}
            </span>
          </span>
          <button
            type="button"
            onClick={() => set(packs + 1)}
            disabled={!canManage || packs === MAX_STORAGE_ADDON_PACKS}
            className="flex size-10 cursor-pointer items-center justify-center rounded-xl hover:bg-black/5 disabled:cursor-not-allowed disabled:opacity-30"
            aria-label="Adicionar pacote"
          >
            <Plus className="size-4" />
          </button>
        </div>
        {canManage && (
          <Button disabled={!changed} onClick={() => onConfirm(packs)}>
            {packs > usage.extraStoragePacks ? 'Contratar' : 'Atualizar'}
          </Button>
        )}
      </div>
    </Card>
  );
}

function ConfirmChange({
  usage,
  pending,
  onClose,
}: {
  usage: ClinicUsageDto;
  pending: PendingChange | null;
  onClose: () => void;
}) {
  const changePlan = useChangePlan();
  const updatePacks = useUpdateStoragePacks();
  const loading = changePlan.isPending || updatePacks.isPending;

  async function confirm() {
    if (!pending) return;
    try {
      if (pending.kind === 'plan') {
        await changePlan.mutateAsync({ plan: pending.plan.code });
        toast.success(`Plano alterado para ${pending.plan.name}`);
      } else {
        await updatePacks.mutateAsync({ packs: pending.packs });
        toast.success('Armazenamento atualizado');
      }
      onClose();
    } catch (error) {
      toast.error(errorMessage(error));
    }
  }

  const difference = pending ? pending.newTotal - usage.monthlyTotalCents : 0;
  const title =
    pending?.kind === 'plan'
      ? `Mudar para o plano ${pending.plan.name}?`
      : pending && pending.packs > usage.extraStoragePacks
        ? 'Contratar armazenamento extra?'
        : 'Atualizar armazenamento extra?';

  return (
    <Modal
      open={pending !== null}
      onClose={onClose}
      title={title}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button onClick={confirm} loading={loading}>
            Confirmar
          </Button>
        </>
      }
    >
      {pending && (
        <div className="flex flex-col gap-4 text-sm">
          {pending.kind === 'packs' && (
            <p>
              {pending.packs === 0
                ? 'Os pacotes extras serão removidos.'
                : `${pending.packs} ${pending.packs === 1 ? 'pacote' : 'pacotes'} de ${packSize} (+${formatBytes(pending.packs * STORAGE_ADDON_PACK.sizeBytes)} no total).`}
            </p>
          )}
          <dl className="divide-y divide-black/5 rounded-2xl bg-seashell">
            <div className="flex justify-between px-4 py-3">
              <dt className="text-midnight/60">Valor atual</dt>
              <dd className="tabular-nums">{formatPrice(usage.monthlyTotalCents)}/mês</dd>
            </div>
            <div className="flex justify-between px-4 py-3">
              <dt className="font-medium">Novo valor</dt>
              <dd className="font-semibold tabular-nums">{formatPrice(pending.newTotal)}/mês</dd>
            </div>
          </dl>
          <p className="text-midnight/55">
            {difference > 0
              ? `Acréscimo de ${formatPrice(difference)} por mês.`
              : difference < 0
                ? `Redução de ${formatPrice(-difference)} por mês.`
                : 'Sem alteração no valor mensal.'}{' '}
            A mudança vale imediatamente.
          </p>
        </div>
      )}
    </Modal>
  );
}
