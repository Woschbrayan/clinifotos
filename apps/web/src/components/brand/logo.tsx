import { cn } from '@/lib/utils';
import { LOCKUP_VIEWBOX, MARK_PATH, MARK_VIEWBOX, WORDMARK_OFFSET, WORDMARK_PATH } from './brand-paths';

/** Official Clinifotos mark (camera frame + C), traced from the brand artwork. Uses `currentColor`. */
export function LogoMark({ className, title }: { className?: string; title?: string }) {
  return (
    <svg
      viewBox={MARK_VIEWBOX}
      className={cn('h-8 w-auto', className)}
      role={title ? 'img' : undefined}
      aria-hidden={title ? undefined : true}
      aria-label={title}
    >
      <path d={MARK_PATH} fill="currentColor" fillRule="evenodd" />
    </svg>
  );
}

/** Horizontal lockup: mark + "Clinifotos" wordmark, exactly as in the brand deck. */
export function Logo({ className, tone = 'dark' }: { className?: string; tone?: 'dark' | 'light' }) {
  return (
    <svg viewBox={LOCKUP_VIEWBOX} className={cn('h-8 w-auto', className)} role="img" aria-label="Clinifotos">
      <path
        d={MARK_PATH}
        fill="currentColor"
        fillRule="evenodd"
        className={tone === 'light' ? 'text-white' : 'text-brand-600'}
      />
      <path
        d={WORDMARK_PATH}
        transform={`translate(${WORDMARK_OFFSET} 0)`}
        fill="currentColor"
        fillRule="evenodd"
        className={tone === 'light' ? 'text-white' : 'text-midnight'}
      />
    </svg>
  );
}
