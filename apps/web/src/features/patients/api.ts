import type {
  CreatePatientInput,
  ListPatientsQuery,
  Paginated,
  PatientDto,
  UpdatePatientInput,
} from '@clinifotos/shared';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';

export const patientKeys = {
  all: ['patients'] as const,
  list: (query: ListPatientsQuery) => ['patients', 'list', query] as const,
  upcoming: ['patients', 'upcoming'] as const,
  detail: (id: string) => ['patients', 'detail', id] as const,
};

export function usePatients(query: ListPatientsQuery) {
  return useQuery({
    queryKey: patientKeys.list(query),
    queryFn: () => api.get<Paginated<PatientDto>>('/patients', { ...query }),
    placeholderData: keepPreviousData,
  });
}

export function useUpcomingReturns() {
  return useQuery({
    queryKey: patientKeys.upcoming,
    queryFn: () => api.get<PatientDto[]>('/patients/upcoming-returns'),
  });
}

export function usePatient(id: string) {
  return useQuery({
    queryKey: patientKeys.detail(id),
    queryFn: () => api.get<PatientDto>(`/patients/${id}`),
  });
}

export function useSavePatient(id?: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CreatePatientInput | UpdatePatientInput) =>
      id ? api.patch<PatientDto>(`/patients/${id}`, input) : api.post<PatientDto>('/patients', input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: patientKeys.all }),
  });
}

export function useDeletePatient() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.delete(`/patients/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: patientKeys.all });
      queryClient.invalidateQueries({ queryKey: ['clinic'] });
    },
  });
}
