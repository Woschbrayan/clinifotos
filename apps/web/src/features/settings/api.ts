import type {
  ChangePlanInput,
  PlanDto,
  UpdateStorageAddonsInput,
  AuthUserDto,
  ChangePasswordInput,
  ClinicDto,
  ClinicUsageDto,
  CompleteOnboardingInput,
  UpdateClinicInput,
  UpdateProfileInput,
} from '@clinifotos/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { useAuth } from '@/features/auth/auth-context';

export const clinicKeys = {
  detail: ['clinic', 'detail'] as const,
  usage: ['clinic', 'usage'] as const,
};

export function useClinic() {
  return useQuery({ queryKey: clinicKeys.detail, queryFn: () => api.get<ClinicDto>('/clinic') });
}

export function useClinicUsage() {
  return useQuery({ queryKey: clinicKeys.usage, queryFn: () => api.get<ClinicUsageDto>('/clinic/usage') });
}

export function useUpdateClinic() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: UpdateClinicInput) => api.put<ClinicDto>('/clinic', input),
    onSuccess: (clinic) => queryClient.setQueryData(clinicKeys.detail, clinic),
  });
}

export function useUploadLogo() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (file: File) => {
      const form = new FormData();
      form.append('file', file);
      return api.post<ClinicDto>('/clinic/logo', form);
    },
    onSuccess: (clinic) => queryClient.setQueryData(clinicKeys.detail, clinic),
  });
}

export function useRemoveLogo() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => api.delete<ClinicDto>('/clinic/logo'),
    onSuccess: (clinic) => queryClient.setQueryData(clinicKeys.detail, clinic),
  });
}

export function useUpdateProfile() {
  const { setUser } = useAuth();
  return useMutation({
    mutationFn: (input: UpdateProfileInput) => api.put<AuthUserDto>('/profile', input),
    onSuccess: setUser,
  });
}

export function useCompleteOnboarding() {
  const { setUser } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CompleteOnboardingInput) => api.post<AuthUserDto>('/onboarding/complete', input),
    onSuccess: (user) => {
      setUser(user);
      queryClient.invalidateQueries({ queryKey: ['clinic'] });
    },
  });
}

export function useChangePassword() {
  return useMutation({
    mutationFn: (input: ChangePasswordInput) => api.post('/auth/change-password', input),
  });
}

export function usePlans() {
  return useQuery({ queryKey: ['plans'], queryFn: () => api.get<PlanDto[]>('/plans'), staleTime: Infinity });
}

/** Billing changes return the new usage; every clinic-scoped view (home, limits) is refreshed. */
function useBillingMutation<T>(request: (input: T) => Promise<ClinicUsageDto>) {
  const queryClient = useQueryClient();
  const { refresh } = useAuth();
  return useMutation({
    mutationFn: request,
    onSuccess: (usage) => {
      queryClient.setQueryData(clinicKeys.usage, usage);
      queryClient.invalidateQueries({ queryKey: ['clinic'] });
      // The plan code is part of the auth session (shown in the sidebar).
      void refresh();
    },
  });
}

export function useChangePlan() {
  return useBillingMutation((input: ChangePlanInput) => api.post<ClinicUsageDto>('/clinic/plan', input));
}

export function useUpdateStoragePacks() {
  return useBillingMutation((input: UpdateStorageAddonsInput) =>
    api.put<ClinicUsageDto>('/clinic/storage-addons', input),
  );
}
