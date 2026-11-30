import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from './client';
import type { Dashboard, LoadInput, LocationsResponse, Movement, Pallet, Role, Shuttle, User } from './types';

/** Shared state is polled so changes from other sessions appear within the 5 s requirement. */
export const POLL_MS = 3000;

export const keys = {
  locations: ['locations'] as const,
  shuttles: ['shuttles'] as const,
  dashboard: ['dashboard'] as const,
  pallets: (q: string) => ['pallets', q] as const,
  movements: ['movements'] as const,
  users: ['users'] as const,
};

export const useLocations = () =>
  useQuery({ queryKey: keys.locations, queryFn: () => api<LocationsResponse>('/api/locations/'), refetchInterval: POLL_MS });

export const useShuttles = () =>
  useQuery({ queryKey: keys.shuttles, queryFn: () => api<Shuttle[]>('/api/shuttles/'), refetchInterval: POLL_MS });

export const useDashboard = () =>
  useQuery({ queryKey: keys.dashboard, queryFn: () => api<Dashboard>('/api/dashboard/'), refetchInterval: POLL_MS });

export const usePallets = (q: string) =>
  useQuery({
    queryKey: keys.pallets(q),
    queryFn: () => api<Pallet[]>(`/api/pallets/?status=in_stock&q=${encodeURIComponent(q)}`),
    refetchInterval: POLL_MS,
  });

export const useMovements = () =>
  useQuery({ queryKey: keys.movements, queryFn: () => api<Movement[]>('/api/movements/?limit=15'), refetchInterval: POLL_MS });

export const useUsers = () => useQuery({ queryKey: keys.users, queryFn: () => api<User[]>('/api/users/') });

function useInvalidateWarehouse() {
  const qc = useQueryClient();
  return () =>
    Promise.all(
      [keys.locations, keys.dashboard, keys.movements, keys.shuttles, ['pallets']].map((queryKey) =>
        qc.invalidateQueries({ queryKey }),
      ),
    );
}

export function useLoadPallet() {
  const invalidate = useInvalidateWarehouse();
  return useMutation({
    mutationFn: (input: LoadInput) => api<Pallet>('/api/operations/load/', { method: 'POST', body: input }),
    onSettled: invalidate,
  });
}

export function useUnloadPallet() {
  const invalidate = useInvalidateWarehouse();
  return useMutation({
    mutationFn: (input: { location: string; pallet_id: number }) =>
      api<Pallet>('/api/operations/unload/', { method: 'POST', body: input }),
    onSettled: invalidate,
  });
}

export function useCreateUser() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: { username: string; password: string; role: Role; first_name?: string; last_name?: string }) =>
      api<User>('/api/users/', { method: 'POST', body: input }),
    onSuccess: () => qc.invalidateQueries({ queryKey: keys.users }),
  });
}

export function useUpdateUser() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...changes }: { id: number; role?: Role; is_active?: boolean }) =>
      api<User>(`/api/users/${id}/`, { method: 'PATCH', body: changes }),
    onSettled: () => qc.invalidateQueries({ queryKey: keys.users }),
  });
}

export function useResetPassword() {
  return useMutation({
    mutationFn: ({ id, password }: { id: number; password: string }) =>
      api<void>(`/api/users/${id}/password/`, { method: 'POST', body: { password } }),
  });
}
