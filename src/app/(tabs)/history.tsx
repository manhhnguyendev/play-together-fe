import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { orderService } from '@/api/services/orders';
import type { OrderModel } from '@/api/types';
import { OrderHistoryCard } from '@/components/orders/OrderHistoryCard';
import {
  EmptyState,
  ErrorView,
  ListFooter,
  ListSkeleton,
  ScreenHeader,
} from '@/components/ui';
import { useAppRouter } from '@/hooks/useAppRouter';
import { usePullRefresh } from '@/hooks/usePullRefresh';
import { useResponsive } from '@/hooks/useResponsive';
import { queryKeys } from '@/lib/queryKeys';
import { openOrderById } from '@/navigation/deepLink';
import { useAuthStore } from '@/store/auth';
import { colors, fonts, radius, spacing, touchTarget, type } from '@/theme';

type HistoryTab = 'created' | 'received';

export default function HistoryScreen() {
  const router = useAppRouter();
  const { gutter, contentStyle } = useResponsive();
  const currentUser = useAuthStore((state) => state.user);
  const [tab, setTab] = useState<HistoryTab>('created');
  const [pageSize, setPageSize] = useState(10);

  const ordersQuery = useQuery({
    queryKey:
      tab === 'created'
        ? queryKeys.history.created(pageSize)
        : queryKeys.history.received(pageSize),
    enabled: Boolean(currentUser?.id),
    refetchOnMount: 'always',
    // Growing pageSize is a different key. Without this the list would unmount to a skeleton on every
    // "Tải thêm", and a failed page would replace the records the reader already has with an error.
    placeholderData: keepPreviousData,
    queryFn: async () =>
      tab === 'created'
        ? orderService.getAllCreated(pageSize)
        : orderService.getAllReceived(pageSize),
  });

  const orders = ordersQuery.data?.content ?? [];
  const hasNext = ordersQuery.data?.hasNext ?? false;
  const refreshControl = usePullRefresh(ordersQuery);

  const switchTab = (next: HistoryTab) => {
    if (next === tab) return;
    setTab(next);
    setPageSize(10);
  };

  const openOrder = (order: OrderModel) => openOrderById(order.id, router);

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'left', 'right']}>
      <ScreenHeader title="Lịch sử hoạt động" subtitle="Đơn đã và đang diễn ra" />

      <View accessibilityRole="tablist" style={styles.tabs}>
        <TabButton
          label="Đi thuê"
          active={tab === 'created'}
          onPress={() => switchTab('created')}
        />
        <TabButton
          label="Được thuê"
          active={tab === 'received'}
          onPress={() => switchTab('received')}
        />
      </View>

      {orders.length === 0 && ordersQuery.isError ? (
        <ErrorView error={ordersQuery.error} onRetry={() => ordersQuery.refetch()} />
      ) : ordersQuery.isLoading ? (
        // isLoading, not isPending: the query is disabled until the session user lands, and a pending
        // disabled query would otherwise show a skeleton that never resolves.
        <ListSkeleton rows={4} style={{ paddingHorizontal: gutter }} />
      ) : (
        <FlatList
          data={orders}
          keyExtractor={(item) => item.id}
          style={contentStyle}
          contentContainerStyle={[styles.list, { paddingHorizontal: gutter }]}
          refreshControl={refreshControl}
          onEndReached={() => {
            if (hasNext && !ordersQuery.isFetching) setPageSize((value) => value + 10);
          }}
          onEndReachedThreshold={0.4}
          renderItem={({ item }) => (
            <OrderHistoryCard
              order={item}
              currentUserId={currentUser?.id ?? ''}
              onPress={() => openOrder(item)}
              onReorder={() =>
                router.push({
                  pathname: '/player/[id]',
                  params: { id: item.toUserId },
                })
              }
            />
          )}
          ListEmptyComponent={
            <EmptyState
              icon="receipt-outline"
              title={
                tab === 'created'
                  ? 'Bạn chưa đi thuê lần nào'
                  : 'Chưa ai thuê bạn'
              }
              description={
                tab === 'created'
                  ? 'Các lượt thuê bạn tạo sẽ xuất hiện tại đây.'
                  : 'Bật "Nhận yêu cầu thuê" và lên lịch hẹn để người chơi tìm thấy bạn.'
              }
              actionLabel={tab === 'created' ? 'Tìm người chơi' : 'Xem lịch hẹn'}
              onAction={() =>
                tab === 'created'
                  ? router.push('/search')
                  : router.push('/update-hours')
              }
            />
          }
          ListFooterComponent={
            <ListFooter
              loading={ordersQuery.isFetching && orders.length > 0}
              error={orders.length > 0 && ordersQuery.isError ? ordersQuery.error : undefined}
              end={!hasNext && orders.length > 0}
              onRetry={ordersQuery.isError ? () => ordersQuery.refetch() : undefined}
            />
          }
        />
      )}
    </SafeAreaView>
  );
}

function TabButton({
  label,
  active,
  onPress,
}: {
  label: string;
  active: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="tab"
      accessibilityLabel={label}
      accessibilityState={{ selected: active }}
      aria-selected={active}
      style={({ pressed }) => [styles.tab, pressed && { opacity: 0.7 }]}
    >
      <Text
        style={[styles.tabLabel, active && styles.tabLabelActive]}
        numberOfLines={1}
      >
        {label}
      </Text>
      <View style={[styles.tabIndicator, active && styles.tabIndicatorActive]} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  tabs: {
    flexDirection: 'row',
    backgroundColor: colors.surface,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  tab: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: touchTarget,
    paddingTop: spacing.xs,
  },
  tabLabel: {
    fontFamily: fonts.medium,
    fontSize: type.body.fontSize,
    color: colors.textMuted,
    paddingBottom: spacing.xs,
  },
  tabLabelActive: {
    fontFamily: fonts.bold,
    color: colors.primaryAction,
  },
  tabIndicator: {
    position: 'absolute',
    bottom: 0,
    height: 3,
    width: '46%',
    borderTopLeftRadius: radius.xs,
    borderBottomLeftRadius: radius.xs,
    backgroundColor: 'transparent',
  },
  tabIndicatorActive: { backgroundColor: colors.primaryAction },
  list: {
    flexGrow: 1,
    paddingTop: spacing.sm,
    paddingBottom: spacing.xxl,
  },
  footer: { paddingVertical: spacing.md },
});
