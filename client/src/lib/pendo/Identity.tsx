import { useEffect } from 'react';
import { useGetStartupConfig, useUserTermsQuery } from '~/data-provider';
import useBalanceSummary from '~/hooks/useBalanceSummary';
import { useAuthContext } from '~/hooks/AuthContext';
import { identify } from './index';

/**
 * Registers the signed-in user with Pendo. Balance and terms come from the queries the app
 * already runs (the balance gauge and the terms modal), under the same keys and conditions,
 * so they add no requests of their own.
 */
export default function Identity() {
  const { user, isAuthenticated } = useAuthContext();
  const { data: config } = useGetStartupConfig();
  const { balance } = useBalanceSummary();
  const { data: terms } = useUserTermsQuery({
    enabled: isAuthenticated && config?.interface?.termsOfService?.modalAcceptance === true,
  });

  useEffect(() => {
    if (!isAuthenticated || !user?.id) {
      return;
    }
    identify(user, balance, terms);
  }, [user, isAuthenticated, balance, terms]);

  return null;
}
