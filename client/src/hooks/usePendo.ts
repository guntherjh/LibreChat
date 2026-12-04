import { useEffect } from 'react';
import { useGetUserBalance, useUserTermsQuery, useGetStartupConfig } from '~/data-provider';
import { useAuthContext } from '~/hooks/AuthContext';
import { identifyPendo } from '~/lib/pendo';

/** Sends the signed-in user's metadata to Pendo, and again whenever it changes. */
export default function usePendo(): void {
  const { user, isAuthenticated } = useAuthContext();
  const { data: config } = useGetStartupConfig();
  const signedIn = isAuthenticated && user?.id != null;
  /** Shares the cached readings the balance and terms surfaces use; adds no refetch cadence. */
  const { data: balance } = useGetUserBalance({
    enabled: signedIn && config?.balance?.enabled === true,
    staleTime: 30_000,
    refetchOnMount: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
  const { data: terms } = useUserTermsQuery({ enabled: signedIn });

  useEffect(() => {
    if (!isAuthenticated || user?.id == null) {
      return;
    }
    identifyPendo(user, terms, balance);
  }, [isAuthenticated, user, terms, balance]);
}
