import { PHOTO_ANGLE_LABELS, type PhotoAngle, type PhotoDto } from '@clinifotos/shared';
import { Images } from 'lucide-react';
import { useState } from 'react';
import { Modal } from '@/components/ui/modal';
import { EmptyState } from '@/components/ui/misc';
import { cn, formatDate } from '@/lib/utils';

interface Props {
  open: boolean;
  onClose: () => void;
  photos: PhotoDto[];
  angle: PhotoAngle;
  onSelect: (photo: PhotoDto) => void;
}

/** Picks a photo already stored in the patient's record, filtered by the selected angle by default. */
export function PhotoPickerModal({ open, onClose, photos, angle, onSelect }: Props) {
  const [onlyAngle, setOnlyAngle] = useState(true);
  const visible = onlyAngle ? photos.filter((photo) => photo.angle === angle) : photos;

  return (
    <Modal open={open} onClose={onClose} title="Escolher do prontuário" size="lg">
      <div className="mb-4 flex gap-2 text-sm">
        {[true, false].map((value) => (
          <button
            key={String(value)}
            onClick={() => setOnlyAngle(value)}
            className={cn(
              'cursor-pointer rounded-full px-3 py-1',
              onlyAngle === value ? 'bg-brand-600 text-white' : 'bg-black/5 text-midnight/70',
            )}
          >
            {value ? PHOTO_ANGLE_LABELS[angle] : 'Todos os ângulos'}
          </button>
        ))}
      </div>
      {visible.length ? (
        <div className="grid grid-cols-3 gap-3 sm:grid-cols-4">
          {visible.map((photo) => (
            <button
              key={photo.id}
              onClick={() => {
                onSelect(photo);
                onClose();
              }}
              className="cursor-pointer overflow-hidden rounded-xl bg-seashell text-left ring-brand-400 hover:ring-2"
            >
              <img src={photo.thumbnailUrl} alt="" className="aspect-[4/5] w-full object-cover" />
              <span className="block px-2 py-1 text-[11px] text-midnight/60">
                {formatDate(photo.capturedAt)} · {PHOTO_ANGLE_LABELS[photo.angle]}
              </span>
            </button>
          ))}
        </div>
      ) : (
        <EmptyState icon={<Images className="size-6" />} title="Nenhuma foto encontrada" />
      )}
    </Modal>
  );
}
