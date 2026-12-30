import type { DashboardDto } from '@clinifotos/shared';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';

export function useDashboard() {
  // Lives under ['clinic'] so any write that invalidates clinic data refreshes the home screen too.
  return useQuery({ queryKey: ['clinic', 'dashboard'], queryFn: () => api.get<DashboardDto>('/dashboard') });
}
