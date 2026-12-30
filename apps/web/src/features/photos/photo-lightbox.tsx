import { PHOTO_ANGLE_LABELS, type PhotoDto } from '@clinifotos/shared';
import { ChevronLeft, ChevronRight, Trash2, X } from 'lucide-react';
import { useEffect } from 'react';
import { formatDate } from '@/lib/utils';

interface Props {
  photos: PhotoDto[];
  index: number | null;
  onIndexChange: (index: number | null) => void;
  onDelete?: (photo: PhotoDto) => void;
}

export function PhotoLightbox({ photos, index, onIndexChange, onDelete }: Props) {
  const photo = index !== null ? photos[index] : undefined;

  useEffect(() => {
    if (index === null) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onIndexChange(null);
      if (event.key === 'ArrowRight') onIndexChange(Math.min(photos.length - 1, index + 1));
      if (event.key === 'ArrowLeft') onIndexChange(Math.max(0, index - 1));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [index, photos.length, onIndexChange]);

  if (!photo || index === null) return null;

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-midnight/95 text-white" role="dialog" aria-modal>
      <header className="flex items-center justify-between gap-4 px-5 py-4">
        <div>
          <p className="font-medium">{PHOTO_ANGLE_LABELS[photo.angle]}</p>
          <p className="text-sm text-white/60">
            {formatDate(photo.capturedAt)} · {index + 1} de {photos.length}
          </p>
        </div>
        <div className="flex gap-1">
          {onDelete && (
            <button
              onClick={() => onDelete(photo)}
              className="cursor-pointer rounded-lg p-2 text-white/70 hover:bg-white/10 hover:text-red-300"
              aria-label="Excluir foto"
            >
              <Trash2 className="size-5" />
            </button>
          )}
          <button
            onClick={() => onIndexChange(null)}
            className="cursor-pointer rounded-lg p-2 text-white/70 hover:bg-white/10"
            aria-label="Fechar"
          >
            <X className="size-5" />
          </button>
        </div>
      </header>
      <div className="relative flex min-h-0 flex-1 items-center justify-center px-14 pb-8">
        <img src={photo.url} alt="" className="max-h-full max-w-full rounded-lg object-contain" />
        {index > 0 && (
          <button
            onClick={() => onIndexChange(index - 1)}
            className="absolute left-3 cursor-pointer rounded-full bg-white/10 p-2 hover:bg-white/20"
            aria-label="Anterior"
          >
            <ChevronLeft className="size-6" />
          </button>
        )}
        {index < photos.length - 1 && (
          <button
            onClick={() => onIndexChange(index + 1)}
            className="absolute right-3 cursor-pointer rounded-full bg-white/10 p-2 hover:bg-white/20"
            aria-label="Próxima"
          >
            <ChevronRight className="size-6" />
          </button>
        )}
      </div>
    </div>
  );
}
