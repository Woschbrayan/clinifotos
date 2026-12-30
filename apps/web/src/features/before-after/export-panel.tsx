import { Columns2, Download, Rows2, Save, Share2 } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { Button } from '@/components/ui/button';
import { Checkbox, Field, Input } from '@/components/ui/form';
import { Card } from '@/components/ui/misc';
import { cn } from '@/lib/utils';
import {
  EXPORT_FORMATS,
  EXPORT_TEMPLATES,
  type ExportFormat,
  type ExportTemplate,
  type WatermarkMode,
} from './compose';
import type { ExportSettings } from './export-settings';

interface Props {
  settings: ExportSettings;
  onChange: (patch: Partial<ExportSettings>) => void;
  previewUrl: string | null;
  ready: boolean;
  saving: boolean;
  exporting: boolean;
  hasLogo: boolean;
  onSave: () => void;
  onDownload: () => void;
  onShare: () => void;
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-2">
      <span className="text-xs font-semibold tracking-wider text-midnight/50 uppercase">{title}</span>
      {children}
    </div>
  );
}

function Choice({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'flex cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border px-2 py-2.5 text-xs transition',
        active ? 'border-brand-600 bg-brand-50 text-brand-700' : 'border-black/10 hover:border-brand-300',
      )}
    >
      {children}
    </button>
  );
}

/** Small box with the real aspect ratio of each format. */
function AspectIcon({ format }: { format: ExportFormat }) {
  const size = EXPORT_FORMATS[format].size ?? [8, 5];
  const ratio = size[0] / size[1];
  const h = 18;
  const w = Math.min(30, h * ratio);
  return <span className="rounded-[3px] border-2 border-current" style={{ width: w, height: w / ratio }} />;
}

const TEMPLATE_SWATCH: Record<ExportTemplate, string> = {
  classic: 'bg-white ring-1 ring-black/10',
  elegant: 'bg-brand-gradient',
  minimal: 'bg-white ring-1 ring-black/10',
};

const WATERMARKS: { value: WatermarkMode; label: string }[] = [
  { value: 'none', label: 'Sem marca' },
  { value: 'corner', label: 'No canto' },
  { value: 'center', label: 'Central' },
];

export function ExportPanel({
  settings,
  onChange,
  previewUrl,
  ready,
  saving,
  exporting,
  hasLogo,
  onSave,
  onDownload,
  onShare,
}: Props) {
  const fixedSize = EXPORT_FORMATS[settings.format].size;

  return (
    <Card className="grid gap-6 p-4 sm:p-5 lg:mt-6 lg:grid-cols-[1fr_340px] lg:p-6">
      <div className="min-w-0">
        <div className="mb-3 flex items-baseline justify-between gap-3">
          <h2 className="font-semibold">Resultado</h2>
          <span className="text-xs text-midnight/50">
            {fixedSize
              ? `${fixedSize[0] * 2} × ${fixedSize[1] * 2} px (alta definição)`
              : 'Resolução total das fotos'}
          </span>
        </div>
        <div className="flex min-h-64 items-center lg:sticky lg:top-4 justify-center rounded-xl bg-[repeating-conic-gradient(#f4f4f4_0_25%,#ffffff_0_50%)] bg-[length:20px_20px] p-4">
          {previewUrl ? (
            <img
              src={previewUrl}
              alt="Prévia do antes e depois"
              className="max-h-[70dvh] max-w-full rounded-md lg:max-h-[640px] shadow-xl shadow-midnight/15"
            />
          ) : (
            <p className="text-sm text-midnight/50">
              Adicione as fotos de antes e depois para gerar a montagem.
            </p>
          )}
        </div>
      </div>

      <div className="flex flex-col gap-5">
        <Section title="Formato">
          <div className="grid grid-cols-3 gap-2">
            {(Object.keys(EXPORT_FORMATS) as ExportFormat[]).map((format) => (
              <Choice
                key={format}
                active={settings.format === format}
                onClick={() => onChange({ format, direction: EXPORT_FORMATS[format].direction })}
              >
                <AspectIcon format={format} />
                <span className="font-medium">{EXPORT_FORMATS[format].label}</span>
                <span className="text-[10px] text-midnight/50">{EXPORT_FORMATS[format].hint}</span>
              </Choice>
            ))}
          </div>
        </Section>

        <Section title="Estilo">
          <div className="grid grid-cols-3 gap-2">
            {(Object.keys(EXPORT_TEMPLATES) as ExportTemplate[]).map((template) => (
              <Choice
                key={template}
                active={settings.template === template}
                onClick={() => onChange({ template })}
              >
                <span className={cn('flex h-6 w-10 gap-0.5 rounded p-0.5', TEMPLATE_SWATCH[template])}>
                  <span className="flex-1 rounded-sm bg-brand-200" />
                  <span className="flex-1 rounded-sm bg-brand-400" />
                </span>
                {EXPORT_TEMPLATES[template]}
              </Choice>
            ))}
          </div>
          <div className="grid grid-cols-2 gap-2">
            <Choice
              active={settings.direction === 'horizontal'}
              onClick={() => onChange({ direction: 'horizontal' })}
            >
              <Columns2 className="size-4" /> Lado a lado
            </Choice>
            <Choice
              active={settings.direction === 'vertical'}
              onClick={() => onChange({ direction: 'vertical' })}
            >
              <Rows2 className="size-4" /> Empilhado
            </Choice>
          </div>
          <Field label="Título (opcional)">
            <Input
              value={settings.title}
              placeholder="Ex.: Harmonização facial"
              onChange={(event) => onChange({ title: event.target.value })}
              maxLength={60}
            />
          </Field>
          {settings.template === 'classic' && (
            <>
              <Field label={`Borda: ${settings.borderWidth}px`}>
                <input
                  type="range"
                  min={0}
                  max={32}
                  value={settings.borderWidth}
                  onChange={(event) => onChange({ borderWidth: Number(event.target.value) })}
                  className="accent-brand-600"
                />
              </Field>
              <div className="flex items-center gap-2">
                {['#ffffff', '#efefef', '#0f022d', '#4e2bcd', '#905bf4'].map((color) => (
                  <button
                    key={color}
                    type="button"
                    onClick={() => onChange({ borderColor: color })}
                    className={cn(
                      'size-7 cursor-pointer rounded-full border border-black/10',
                      settings.borderColor === color && 'ring-2 ring-brand-600 ring-offset-2',
                    )}
                    style={{ background: color }}
                    aria-label={`Cor ${color}`}
                  />
                ))}
                <input
                  type="color"
                  value={settings.borderColor}
                  onChange={(event) => onChange({ borderColor: event.target.value })}
                  className="size-7 cursor-pointer rounded-full"
                  aria-label="Cor personalizada"
                />
              </div>
            </>
          )}
          <Checkbox
            label="Rótulos “Antes / Depois” com datas"
            checked={settings.showLabels}
            onChange={(event) => onChange({ showLabels: event.target.checked })}
          />
          <Checkbox
            label="Logo e Instagram no rodapé"
            checked={settings.showBranding}
            onChange={(event) => onChange({ showBranding: event.target.checked })}
          />
        </Section>

        <Section title="Marca d'água">
          <div className="grid grid-cols-3 gap-2">
            {WATERMARKS.map(({ value, label }) => (
              <Choice
                key={value}
                active={settings.watermark.mode === value}
                onClick={() => onChange({ watermark: { ...settings.watermark, mode: value } })}
              >
                {label}
              </Choice>
            ))}
          </div>
          {settings.watermark.mode !== 'none' && (
            <>
              <Field label={`Opacidade: ${Math.round(settings.watermark.opacity * 100)}%`}>
                <input
                  type="range"
                  min={0.1}
                  max={1}
                  step={0.05}
                  value={settings.watermark.opacity}
                  onChange={(event) =>
                    onChange({ watermark: { ...settings.watermark, opacity: Number(event.target.value) } })
                  }
                  className="accent-brand-600"
                />
              </Field>
              <Checkbox
                label="Logo em branco (melhor sobre fotos)"
                checked={settings.watermark.white}
                onChange={(event) =>
                  onChange({ watermark: { ...settings.watermark, white: event.target.checked } })
                }
              />
            </>
          )}
          {!hasLogo && (
            <p className="text-xs text-midnight/50">
              Sem logo cadastrado, usamos o Instagram/nome da clínica. Envie o logo em{' '}
              <Link to="/configuracoes" className="text-brand-600 hover:underline">
                Configurações
              </Link>
              .
            </p>
          )}
        </Section>

        <Section title="Arquivo">
          <div className="grid grid-cols-2 gap-2">
            <Choice active={settings.fileType === 'png'} onClick={() => onChange({ fileType: 'png' })}>
              PNG · sem perdas
            </Choice>
            <Choice active={settings.fileType === 'jpeg'} onClick={() => onChange({ fileType: 'jpeg' })}>
              JPG · menor (97%)
            </Choice>
          </div>
        </Section>

        {/* On phones these actions live in the page's bottom bar. */}
        <div className="hidden flex-col gap-2 lg:flex">
          <Button
            size="lg"
            icon={<Save className="size-4" />}
            disabled={!ready}
            loading={saving}
            onClick={onSave}
          >
            Salvar no prontuário
          </Button>
          <div className="grid grid-cols-2 gap-2">
            <Button
              variant="outline"
              icon={<Download className="size-4" />}
              disabled={!ready}
              loading={exporting}
              onClick={onDownload}
            >
              Baixar
            </Button>
            <Button
              variant="outline"
              icon={<Share2 className="size-4" />}
              disabled={!ready || !('share' in navigator)}
              onClick={onShare}
            >
              Compartilhar
            </Button>
          </div>
        </div>
      </div>
    </Card>
  );
}
