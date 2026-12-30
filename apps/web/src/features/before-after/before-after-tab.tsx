import { PHOTO_ANGLE_LABELS, type ComparisonDto } from '@clinifotos/shared';
import { Pencil, Plus, SplitSquareHorizontal, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Modal } from '@/components/ui/modal';
import { Card, EmptyState, PageLoader } from '@/components/ui/misc';
import { useComparisons, useDeleteComparison } from '@/features/sessions/api';
import { formatDate } from '@/lib/utils';
import { BeforeAfterSlider } from './before-after-slider';

/** Patient record tab: saved before/after montages, with an interactive viewer. */
export function BeforeAfterTab({ patientId }: { patientId: string }) {
  const navigate = useNavigate();
  const comparisons = useComparisons(patientId);
  const remove = useDeleteComparison(patientId);
  const [viewing, setViewing] = useState<ComparisonDto | null>(null);

  const openBuilder = (comparisonId?: string) =>
    navigate(`/pacientes/${patientId}/antes-e-depois${comparisonId ? `?comparacao=${comparisonId}` : ''}`);

  async function onDelete(comparison: ComparisonDto) {
    if (!confirm('Excluir esta montagem? As fotos continuam no prontuário.')) return;
    await remove.mutateAsync(comparison.id);
    toast.success('Montagem excluída');
  }

  if (comparisons.isLoading) return <PageLoader />;

  if (!comparisons.data?.length) {
    return (
      <Card>
        <EmptyState
          icon={<SplitSquareHorizontal className="size-6" />}
          title="Nenhum antes e depois ainda"
          description="Envie ou fotografe o antes e o depois com o guia de enquadramento e o fantasma da foto anterior."
          action={
            <Button icon={<Plus className="size-4" />} onClick={() => openBuilder()}>
              Criar antes e depois
            </Button>
          }
        />
      </Card>
    );
  }

  return (
    <>
      <div className="mb-4 flex justify-end">
        <Button icon={<Plus className="size-4" />} onClick={() => openBuilder()}>
          Novo antes e depois
        </Button>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {comparisons.data.map((comparison) => (
          <Card key={comparison.id} className="overflow-hidden">
            <button
              onClick={() => setViewing(comparison)}
              className="grid w-full cursor-zoom-in grid-cols-2 gap-1 bg-white p-1"
              aria-label="Visualizar"
            >
              {[comparison.before, comparison.after].map((photo, index) => (
                <span key={photo.id} className="relative">
                  <img
                    src={photo.thumbnailUrl}
                    alt=""
                    className="aspect-[4/5] w-full rounded-lg object-cover"
                  />
                  <span className="absolute top-2 left-2 rounded-md bg-midnight/70 px-1.5 py-0.5 text-[10px] font-semibold text-white">
                    {index === 0 ? 'ANTES' : 'DEPOIS'}
                  </span>
                </span>
              ))}
            </button>
            <div className="flex items-center gap-2 px-4 py-3">
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">{PHOTO_ANGLE_LABELS[comparison.before.angle]}</p>
                <p className="text-xs text-midnight/50">
                  {formatDate(comparison.before.capturedAt)} → {formatDate(comparison.after.capturedAt)}
                </p>
              </div>
              <Button
                size="icon"
                variant="ghost"
                onClick={() => openBuilder(comparison.id)}
                aria-label="Abrir no editor"
              >
                <Pencil className="size-4" />
              </Button>
              <Button size="icon" variant="ghost" onClick={() => onDelete(comparison)} aria-label="Excluir">
                <Trash2 className="size-4" />
              </Button>
            </div>
          </Card>
        ))}
      </div>

      <Modal
        open={viewing !== null}
        onClose={() => setViewing(null)}
        title="Antes e depois"
        description={
          viewing
            ? `${formatDate(viewing.before.capturedAt)} → ${formatDate(viewing.after.capturedAt)} · arraste para comparar`
            : undefined
        }
        footer={
          viewing && (
            <Button onClick={() => openBuilder(viewing.id)} icon={<Pencil className="size-4" />}>
              Abrir no editor / exportar
            </Button>
          )
        }
      >
        {viewing && (
          <div className="mx-auto max-w-sm">
            <BeforeAfterSlider
              beforeUrl={viewing.before.url}
              afterUrl={viewing.after.url}
              aspectRatio={viewing.before.width / viewing.before.height}
            />
          </div>
        )}
      </Modal>
    </>
  );
}
