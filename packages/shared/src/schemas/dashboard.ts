import type { ComparisonDto } from './photo.js';

export interface DashboardCounts {
  patients: number;
  sessions: number;
  photos: number;
  comparisons: number;
}

export interface DashboardDto {
  totals: DashboardCounts;
  /** Created in the last 30 days. */
  last30Days: DashboardCounts;
  storage: { usedBytes: number; limitBytes: number; planName: string };
  recentComparisons: (ComparisonDto & { patientName: string })[];
}
