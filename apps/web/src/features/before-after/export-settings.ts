import { useEffect, useState } from 'react';
import type { Direction, ExportFormat, ExportTemplate, WatermarkMode } from './compose';

export interface ExportSettings {
  format: ExportFormat;
  template: ExportTemplate;
  direction: Direction;
  borderWidth: number;
  borderColor: string;
  showLabels: boolean;
  showBranding: boolean;
  title: string;
  watermark: { mode: WatermarkMode; opacity: number; white: boolean };
  fileType: 'png' | 'jpeg';
}

export const DEFAULT_EXPORT_SETTINGS: ExportSettings = {
  format: 'post-portrait',
  template: 'elegant',
  direction: 'horizontal',
  borderWidth: 8,
  borderColor: '#ffffff',
  showLabels: true,
  showBranding: true,
  title: '',
  watermark: { mode: 'corner', opacity: 0.55, white: true },
  fileType: 'png',
};

const STORAGE_KEY = 'clinifotos.export-settings';

function read(): ExportSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_EXPORT_SETTINGS;
    const saved = JSON.parse(raw) as Partial<ExportSettings>;
    return {
      ...DEFAULT_EXPORT_SETTINGS,
      ...saved,
      watermark: { ...DEFAULT_EXPORT_SETTINGS.watermark, ...saved.watermark },
      title: '',
    };
  } catch {
    return DEFAULT_EXPORT_SETTINGS;
  }
}

/** Export look is remembered per browser so the clinic keeps its visual standard across patients. */
export function useExportSettings() {
  const [settings, setSettings] = useState<ExportSettings>(read);

  useEffect(() => {
    try {
      // The title is patient-specific, so it is not remembered.
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...settings, title: '' }));
    } catch {
      // Storage may be unavailable (private mode); settings just won't persist.
    }
  }, [settings]);

  const update = (patch: Partial<ExportSettings>) => setSettings((current) => ({ ...current, ...patch }));
  return [settings, update] as const;
}
