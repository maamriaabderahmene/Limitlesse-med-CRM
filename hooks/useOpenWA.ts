'use client';
import { useQuery, useMutation } from '@tanstack/react-query';

export function useOpenWA<T>(
  key: string[],
  fetcher: () => Promise<T>,
  options?: { enabled?: boolean; refetchInterval?: number }
) {
  return useQuery<T>({
    queryKey: key,
    queryFn: fetcher,
    enabled: options?.enabled,
    refetchInterval: options?.refetchInterval,
  });
}

export function useOpenWAMutation<T, V>(
  fetcher: (variables: V) => Promise<T>,
  options?: { onSuccess?: () => void; onError?: (err: Error) => void }
) {
  return useMutation<T, Error, V>({
    mutationFn: fetcher,
    onSuccess: options?.onSuccess,
    onError: options?.onError,
  });
}
