import { X } from 'lucide-react';
import { useEffect, useRef, type ReactNode } from 'react';
import { cn } from '@/lib/utils';

interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  size?: 'md' | 'lg' | 'xl';
  children: ReactNode;
  footer?: ReactNode;
}

const sizes = { md: 'max-w-lg', lg: 'max-w-2xl', xl: 'max-w-5xl' };

/** Native <dialog>: focus trap, Esc to close and top-layer rendering for free. */
export function Modal({ open, onClose, title, description, size = 'md', children, footer }: ModalProps) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
      // showModal() moves focus to the first focusable element (the close button);
      // start on the first field instead so forms and searches can be typed into right away.
      dialog
        .querySelector<HTMLElement>('input:not([type=hidden]):not([type=file]), textarea, select')
        ?.focus();
    }
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(event) => event.target === ref.current && onClose()}
      className={cn(
        'm-auto w-[calc(100%-2rem)] rounded-2xl bg-white p-0 text-midnight shadow-2xl backdrop:bg-midnight/50 backdrop:backdrop-blur-sm',
        sizes[size],
      )}
    >
      {open && (
        <div className="flex max-h-[90vh] flex-col">
          <header className="flex items-start justify-between gap-4 border-b border-black/5 px-6 py-4">
            <div>
              <h2 className="text-lg font-semibold">{title}</h2>
              {description && <p className="mt-0.5 text-sm text-midnight/60">{description}</p>}
            </div>
            <button
              type="button"
              onClick={onClose}
              className="cursor-pointer rounded-lg p-1.5 text-midnight/50 hover:bg-black/5"
              aria-label="Fechar"
            >
              <X className="size-5" />
            </button>
          </header>
          <div className="overflow-y-auto px-6 py-5">{children}</div>
          {footer && (
            <footer className="flex justify-end gap-2 border-t border-black/5 px-6 py-4">{footer}</footer>
          )}
        </div>
      )}
    </dialog>
  );
}
