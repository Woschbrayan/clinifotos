import type { PatientDto } from '@clinifotos/shared';
import { Search } from 'lucide-react';
import { useDeferredValue, useId, useState, type KeyboardEvent } from 'react';
import { Avatar } from '@/components/ui/misc';
import { cn } from '@/lib/utils';
import { usePatients } from './api';

interface Props {
  onSelect: (patient: PatientDto) => void;
  /** Enter with no highlighted result (e.g. open the full search page). */
  onSubmit?: (term: string) => void;
  placeholder?: string;
  tone?: 'light' | 'dark';
  /** Inline list (inside a modal) instead of a floating dropdown. */
  inline?: boolean;
  autoFocus?: boolean;
}

/** Type-ahead patient search with keyboard navigation (↑ ↓ Enter Esc). */
export function PatientSearch({
  onSelect,
  onSubmit,
  placeholder = 'Buscar paciente por nome, CPF ou telefone',
  tone = 'light',
  inline = false,
  autoFocus,
}: Props) {
  const listId = useId();
  const [term, setTerm] = useState('');
  const [open, setOpen] = useState(inline);
  const [highlight, setHighlight] = useState(0);
  const deferred = useDeferredValue(term.trim());
  const showList = inline || (open && deferred.length > 0);
  const { data, isFetching } = usePatients({
    search: deferred || undefined,
    sort: deferred ? 'name' : 'recent',
    page: 1,
    pageSize: inline ? 8 : 6,
  });
  const results = showList ? (data?.items ?? []) : [];

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setHighlight((i) => Math.min(results.length - 1, i + 1));
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setHighlight((i) => Math.max(0, i - 1));
    } else if (event.key === 'Enter') {
      event.preventDefault();
      const selected = results[highlight];
      if (selected && deferred) onSelect(selected);
      else if (term.trim()) onSubmit?.(term.trim());
    } else if (event.key === 'Escape') {
      setOpen(false);
    }
  }

  return (
    <div className="relative">
      <Search
        className={cn(
          'pointer-events-none absolute top-6 left-4 size-[18px] -translate-y-1/2',
          tone === 'dark' ? 'text-white/50' : 'text-midnight/40',
        )}
      />
      <input
        value={term}
        autoFocus={autoFocus}
        onChange={(event) => {
          setTerm(event.target.value);
          setHighlight(0);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => !inline && window.setTimeout(() => setOpen(false), 150)}
        onKeyDown={onKeyDown}
        placeholder={placeholder}
        role="combobox"
        aria-expanded={showList}
        aria-controls={listId}
        aria-autocomplete="list"
        className={cn(
          'h-12 w-full rounded-2xl pr-4 pl-11 text-sm transition focus:outline-none',
          tone === 'dark'
            ? 'border border-white/15 bg-white/10 text-white placeholder:text-white/50 focus:border-white/40 focus:bg-white/15'
            : 'border border-black/10 bg-white text-midnight placeholder:text-midnight/40 focus:border-brand-400 focus:ring-4 focus:ring-brand-400/15',
        )}
      />

      {showList && (
        <ul
          id={listId}
          role="listbox"
          className={cn(
            'flex flex-col overflow-hidden',
            inline
              ? 'mt-3 gap-1'
              : 'absolute inset-x-0 top-full z-30 mt-2 rounded-2xl bg-white p-1.5 text-midnight shadow-2xl ring-1 ring-black/5',
          )}
        >
          {results.map((patient, index) => (
            <li key={patient.id} role="option" aria-selected={index === highlight}>
              <button
                type="button"
                onMouseDown={(event) => event.preventDefault()}
                onMouseEnter={() => setHighlight(index)}
                onClick={() => onSelect(patient)}
                className={cn(
                  'flex w-full cursor-pointer items-center gap-3 rounded-xl px-3 py-2 text-left',
                  index === highlight ? 'bg-brand-50' : 'hover:bg-black/[0.03]',
                )}
              >
                <Avatar name={patient.fullName} src={patient.coverPhotoUrl} size="sm" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium">{patient.fullName}</span>
                  <span className="block truncate text-xs text-midnight/50">
                    {[patient.phone, `${patient.photosCount} fotos`].filter(Boolean).join(' · ')}
                  </span>
                </span>
              </button>
            </li>
          ))}
          {results.length === 0 && (
            <li className="px-3 py-4 text-center text-sm text-midnight/50">
              {isFetching
                ? 'Buscando…'
                : deferred
                  ? 'Nenhum paciente encontrado'
                  : 'Nenhum paciente cadastrado'}
            </li>
          )}
        </ul>
      )}
    </div>
  );
}
