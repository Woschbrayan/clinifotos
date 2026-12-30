import {
  ACCEPTED_PHOTO_MIME_TYPES,
  MAX_PHOTO_SIZE_BYTES,
  PHOTO_ANGLE_LABELS,
  PhotoAngle,
  formatBytes,
} from '@clinifotos/shared';
import { ImagePlus, Trash2, UploadCloud } from 'lucide-react';
import { useState, type DragEvent } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/form';
import { Modal } from '@/components/ui/modal';
import { useUploadPhoto } from '@/features/sessions/api';
import { errorMessage } from '@/lib/api';
import { cn } from '@/lib/utils';

interface PendingFile {
  id: string;
  file: File;
  preview: string;
  angle: PhotoAngle;
}

interface Props {
  open: boolean;
  onClose: () => void;
  patientId: string;
  sessionId: string;
}

const ANGLE_ORDER = Object.values(PhotoAngle);

export function PhotoUploadModal({ open, onClose, patientId, sessionId }: Props) {
  const upload = useUploadPhoto(patientId);
  const [files, setFiles] = useState<PendingFile[]>([]);
  const [dragging, setDragging] = useState(false);
  const [progress, setProgress] = useState<number | null>(null);

  function removeFile(id: string) {
    setFiles((current) => {
      const removed = current.find((f) => f.id === id);
      if (removed) URL.revokeObjectURL(removed.preview);
      return current.filter((f) => f.id !== id);
    });
  }

  function addFiles(list: FileList | null) {
    if (!list) return;
    const accepted = Array.from(list).filter((file) => {
      if (!(ACCEPTED_PHOTO_MIME_TYPES as readonly string[]).includes(file.type)) {
        toast.error(`${file.name}: formato não suportado`);
        return false;
      }
      if (file.size > MAX_PHOTO_SIZE_BYTES) {
        toast.error(`${file.name}: maior que ${formatBytes(MAX_PHOTO_SIZE_BYTES)}`);
        return false;
      }
      return true;
    });
    // Suggest angles in the standard clinical order (frontal, oblique, profile…).
    setFiles((current) => [
      ...current,
      ...accepted.map((file, index) => ({
        id: crypto.randomUUID(),
        file,
        preview: URL.createObjectURL(file),
        angle: ANGLE_ORDER[(current.length + index) % 5] ?? PhotoAngle.OTHER,
      })),
    ]);
  }

  function onDrop(event: DragEvent) {
    event.preventDefault();
    setDragging(false);
    addFiles(event.dataTransfer.files);
  }

  function close() {
    files.forEach((item) => URL.revokeObjectURL(item.preview));
    setFiles([]);
    setProgress(null);
    onClose();
  }

  async function submit() {
    setProgress(0);
    let failed = 0;
    for (const [index, item] of files.entries()) {
      try {
        await upload.mutateAsync({
          sessionId,
          file: item.file,
          fields: { angle: item.angle, capturedAt: new Date(item.file.lastModified).toISOString() },
        });
      } catch (error) {
        failed += 1;
        toast.error(`${item.file.name}: ${errorMessage(error)}`);
      }
      setProgress(index + 1);
    }
    if (failed === 0) toast.success(`${files.length} foto(s) enviadas`);
    close();
  }

  const uploading = progress !== null;

  return (
    <Modal
      open={open}
      onClose={uploading ? () => undefined : close}
      title="Adicionar fotos"
      description="Indique o ângulo de cada foto para gerar comparações precisas."
      size="lg"
      footer={
        <>
          <Button variant="ghost" onClick={close} disabled={uploading}>
            Cancelar
          </Button>
          <Button
            onClick={submit}
            disabled={files.length === 0}
            loading={uploading}
            icon={<UploadCloud className="size-4" />}
          >
            {uploading ? `Enviando ${progress}/${files.length}` : `Enviar ${files.length || ''} foto(s)`}
          </Button>
        </>
      }
    >
      <label
        onDragOver={(event) => {
          event.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
        className={cn(
          'flex cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed px-6 py-10 text-center transition',
          dragging
            ? 'border-brand-400 bg-brand-50'
            : 'border-black/10 hover:border-brand-300 hover:bg-brand-50/50',
        )}
      >
        <ImagePlus className="size-8 text-brand-500" />
        <span className="text-sm font-medium">Arraste as fotos aqui ou clique para selecionar</span>
        <span className="text-xs text-midnight/50">
          JPG, PNG ou WEBP · até {formatBytes(MAX_PHOTO_SIZE_BYTES)}
        </span>
        <input
          type="file"
          accept={ACCEPTED_PHOTO_MIME_TYPES.join(',')}
          multiple
          className="sr-only"
          onChange={(event) => {
            addFiles(event.target.files);
            event.target.value = '';
          }}
        />
      </label>

      {files.length > 0 && (
        <ul className="mt-5 grid gap-3 sm:grid-cols-2">
          {files.map((item) => (
            <li key={item.id} className="flex gap-3 rounded-xl border border-black/5 p-2">
              <img src={item.preview} alt="" className="size-20 shrink-0 rounded-lg object-cover" />
              <div className="flex min-w-0 flex-1 flex-col gap-2">
                <p className="truncate text-xs text-midnight/60">{item.file.name}</p>
                <Select
                  value={item.angle}
                  disabled={uploading}
                  onChange={(event) =>
                    setFiles((current) =>
                      current.map((f) =>
                        f.id === item.id ? { ...f, angle: event.target.value as PhotoAngle } : f,
                      ),
                    )
                  }
                  className="h-9"
                  aria-label="Ângulo"
                >
                  {ANGLE_ORDER.map((angle) => (
                    <option key={angle} value={angle}>
                      {PHOTO_ANGLE_LABELS[angle]}
                    </option>
                  ))}
                </Select>
              </div>
              <button
                type="button"
                disabled={uploading}
                onClick={() => removeFile(item.id)}
                className="cursor-pointer self-start rounded-lg p-1.5 text-midnight/40 hover:bg-red-50 hover:text-red-600"
                aria-label="Remover"
              >
                <Trash2 className="size-4" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </Modal>
  );
}
