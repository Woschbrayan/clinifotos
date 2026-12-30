import { Plus, X } from 'lucide-react';
import { useId, useState, type KeyboardEvent } from 'react';
import { cn } from '@/lib/utils';

interface Props {
  value: string[];
  onChange: (value: string[]) => void;
  /** Quick-add chips shown below the field (already selected ones are hidden). */
  suggestions?: readonly string[];
  placeholder?: string;
  max?: number;
}

const same = (a: string, b: string) => a.localeCompare(b, 'pt-BR', { sensitivity: 'base' }) === 0;

/** Free-text tags: type and press Enter or comma; Backspace on an empty field removes the last one. */
export function TagInput({ value, onChange, suggestions = [], placeholder, max = 20 }: Props) {
  const [draft, setDraft] = useState('');
  const listId = useId();

  function add(raw: string) {
    const tag = raw.trim().replace(/\s+/g, ' ');
    if (!tag || value.length >= max || value.some((item) => same(item, tag))) return setDraft('');
    onChange([...value, tag]);
    setDraft('');
  }

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'Enter' || event.key === ',') {
      event.preventDefault();
      add(draft);
    } else if (event.key === 'Backspace' && !draft && value.length) {
      onChange(value.slice(0, -1));
    }
  }

  const available = suggestions.filter((item) => !value.some((selected) => same(selected, item)));
  const filtered = draft
    ? available.filter((item) => item.toLocaleLowerCase('pt-BR').includes(draft.toLocaleLowerCase('pt-BR')))
    : available;

  return (
    <div className="flex flex-col gap-2">
      <div className="flex min-h-11 flex-wrap items-center gap-1.5 rounded-xl border border-black/10 bg-white px-2 py-1.5 transition focus-within:border-brand-400 focus-within:ring-4 focus-within:ring-brand-400/15">
        {value.map((tag) => (
          <span
            key={tag}
            className="inline-flex items-center gap-1 rounded-lg bg-brand-600 py-1 pr-1 pl-2.5 text-sm text-white"
          >
            {tag}
            <button
              type="button"
              onClick={() => onChange(value.filter((item) => item !== tag))}
              className="cursor-pointer rounded-md p-0.5 hover:bg-white/20"
              aria-label={`Remover ${tag}`}
            >
              <X className="size-3.5" />
            </button>
          </span>
        ))}
        <input
          value={draft}
          onChange={(event) => setDraft(event.target.value.replace(',', ''))}
          onKeyDown={onKeyDown}
          onBlur={() => add(draft)}
          placeholder={value.length ? '' : placeholder}
          list={listId}
          className="min-w-32 flex-1 bg-transparent px-1.5 py-1 text-sm placeholder:text-midnight/40 focus:outline-none"
        />
        <datalist id={listId}>
          {available.map((item) => (
            <option key={item} value={item} />
          ))}
        </datalist>
      </div>
      {filtered.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {filtered.slice(0, 14).map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => add(item)}
              className={cn(
                'inline-flex cursor-pointer items-center gap-1 rounded-full border border-dashed border-black/15 px-2.5 py-1 text-xs text-midnight/65 transition hover:border-brand-400 hover:bg-brand-50 hover:text-brand-700',
              )}
            >
              <Plus className="size-3" />
              {item}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
