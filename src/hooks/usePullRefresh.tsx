import { RefreshControl } from 'react-native';
import { colors } from '@/theme';

/**
 * One pull-to-refresh for every list in the app.
 *
 * A list that cannot be pulled is the mobile equivalent of a stale page: the only way to see whether a
 * payment or an order moved is to leave the screen and come back. The element is built here so no screen
 * has to remember the tint colour, and it keys off `isRefetching` so the spinner stops the moment the
 * response lands rather than waiting for the next render of the whole query.
 */
export function usePullRefresh(query: { refetch: () => unknown; isRefetching: boolean }) {
  return (
    <RefreshControl
      refreshing={query.isRefetching}
      onRefresh={() => {
        void query.refetch();
      }}
      tintColor={colors.primaryAction}
      colors={[colors.primaryAction]}
    />
  );
}
