import type {
  CategoryDto,
  ComparisonDto,
  ConsentDto,
  CreateComparisonInput,
  CreateConsentInput,
  CreateSessionInput,
  PhotoDto,
  SessionDto,
  UpdateSessionInput,
  UploadPhotoFields,
} from '@clinifotos/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { patientKeys } from '@/features/patients/api';

export const sessionKeys = {
  byPatient: (patientId: string) => ['patients', 'detail', patientId, 'sessions'] as const,
  photos: (patientId: string) => ['patients', 'detail', patientId, 'photos'] as const,
  consents: (patientId: string) => ['patients', 'detail', patientId, 'consents'] as const,
  comparisons: (patientId: string) => ['patients', 'detail', patientId, 'comparisons'] as const,
  categories: ['categories'] as const,
  treatedAreas: ['treated-areas'] as const,
};

/** Every write inside a patient refreshes the whole patient subtree (counters, cover photo, lists). */
function useInvalidatePatient(patientId: string) {
  const queryClient = useQueryClient();
  return () => {
    queryClient.invalidateQueries({ queryKey: patientKeys.detail(patientId) });
    queryClient.invalidateQueries({ queryKey: ['patients', 'list'] });
    queryClient.invalidateQueries({ queryKey: ['clinic'] });
  };
}

export function useSessions(patientId: string) {
  return useQuery({
    queryKey: sessionKeys.byPatient(patientId),
    queryFn: () => api.get<SessionDto[]>(`/patients/${patientId}/sessions`),
  });
}

export function useSaveSession(patientId: string, sessionId?: string) {
  const invalidatePatient = useInvalidatePatient(patientId);
  const queryClient = useQueryClient();
  // Typed categories/areas may be new, so their suggestion lists are refreshed too.
  const invalidate = () => {
    invalidatePatient();
    queryClient.invalidateQueries({ queryKey: sessionKeys.categories });
    queryClient.invalidateQueries({ queryKey: sessionKeys.treatedAreas });
  };
  return useMutation({
    mutationFn: (input: CreateSessionInput | UpdateSessionInput) =>
      sessionId
        ? api.patch<SessionDto>(`/sessions/${sessionId}`, input)
        : api.post<SessionDto>(`/patients/${patientId}/sessions`, input),
    onSuccess: invalidate,
  });
}

export function useDeleteSession(patientId: string) {
  const invalidate = useInvalidatePatient(patientId);
  return useMutation({ mutationFn: (id: string) => api.delete(`/sessions/${id}`), onSuccess: invalidate });
}

export function usePatientPhotos(patientId: string) {
  return useQuery({
    queryKey: sessionKeys.photos(patientId),
    queryFn: () => api.get<PhotoDto[]>(`/patients/${patientId}/photos`),
  });
}

export function useUploadPhoto(patientId: string) {
  const invalidate = useInvalidatePatient(patientId);
  return useMutation({
    mutationFn: ({
      sessionId,
      file,
      fields,
    }: {
      sessionId: string;
      file: File;
      fields: UploadPhotoFields;
    }) => {
      const form = new FormData();
      for (const [key, value] of Object.entries(fields)) {
        if (value !== undefined && value !== '') form.append(key, String(value));
      }
      form.append('file', file);
      return api.post<PhotoDto>(`/sessions/${sessionId}/photos`, form);
    },
    onSuccess: invalidate,
  });
}

export function useDeletePhoto(patientId: string) {
  const invalidate = useInvalidatePatient(patientId);
  return useMutation({ mutationFn: (id: string) => api.delete(`/photos/${id}`), onSuccess: invalidate });
}

export function useConsents(patientId: string) {
  return useQuery({
    queryKey: sessionKeys.consents(patientId),
    queryFn: () => api.get<ConsentDto[]>(`/patients/${patientId}/consents`),
  });
}

export function useConsentTerms() {
  return useQuery({
    queryKey: ['consent-terms'],
    queryFn: () => api.get<{ version: string; text: string }>('/consent-terms'),
    staleTime: Infinity,
  });
}

export function useCreateConsent(patientId: string) {
  const invalidate = useInvalidatePatient(patientId);
  return useMutation({
    mutationFn: (input: CreateConsentInput) => api.post<ConsentDto>(`/patients/${patientId}/consents`, input),
    onSuccess: invalidate,
  });
}

export function useRevokeConsent(patientId: string) {
  const invalidate = useInvalidatePatient(patientId);
  return useMutation({
    mutationFn: (id: string) => api.post(`/consents/${id}/revoke`),
    onSuccess: invalidate,
  });
}

export function useComparisons(patientId: string) {
  return useQuery({
    queryKey: sessionKeys.comparisons(patientId),
    queryFn: () => api.get<ComparisonDto[]>(`/patients/${patientId}/comparisons`),
  });
}

export function useCreateComparison(patientId: string) {
  const invalidate = useInvalidatePatient(patientId);
  return useMutation({
    mutationFn: (input: CreateComparisonInput) =>
      api.post<ComparisonDto>(`/patients/${patientId}/comparisons`, input),
    onSuccess: invalidate,
  });
}

export function useDeleteComparison(patientId: string) {
  const invalidate = useInvalidatePatient(patientId);
  return useMutation({ mutationFn: (id: string) => api.delete(`/comparisons/${id}`), onSuccess: invalidate });
}

export function useCategories() {
  return useQuery({ queryKey: sessionKeys.categories, queryFn: () => api.get<CategoryDto[]>('/categories') });
}

export function useTreatedAreas() {
  return useQuery({
    queryKey: sessionKeys.treatedAreas,
    queryFn: () => api.get<string[]>('/sessions/treated-areas'),
  });
}
