import type { ReactNode } from 'react';
import { Logo } from '@/components/brand/logo';

export function AuthLayout({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle?: string;
  children: ReactNode;
}) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-[1.1fr_1fr]">
      <section className="bg-splash relative hidden flex-col justify-between overflow-hidden p-12 text-white lg:flex">
        {/* The splash gradient is light at the top and bottom, dark violet in the middle. */}
        <Logo className="h-10 self-start" />
        <div className="max-w-md">
          <h2 className="text-4xl leading-tight font-light">
            Organize e compare seus resultados com <strong className="font-semibold">facilidade</strong>
          </h2>
          <p className="mt-4 text-white/80">
            Visualize as fotos de antes e depois de cada paciente em um só lugar, de forma prática, segura e
            profissional.
          </p>
        </div>
        <p className="text-xs font-medium text-midnight/60">Dados protegidos conforme a LGPD.</p>
      </section>

      <section className="flex items-center justify-center bg-white px-6 py-12">
        <div className="w-full max-w-sm">
          <Logo className="mb-10 h-9 lg:hidden" />
          <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
          {subtitle && <p className="mt-1.5 text-sm text-midnight/60">{subtitle}</p>}
          <div className="mt-8">{children}</div>
        </div>
      </section>
    </div>
  );
}
