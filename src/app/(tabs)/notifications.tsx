import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import {
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { notificationService } from '@/api/services/content';
import type { NotificationModel } from '@/api/types';
import {
  EmptyState,
  ErrorView,
  ListSkeleton,
  ScreenHeader,
  useToast,
} from '@/components/ui';
import { useUnreadNotificationCount } from '@/features/notifications/useUnreadNotificationCount';
import { usePullRefresh } from '@/hooks/usePullRefresh';
import { useAppRouter } from '@/hooks/useAppRouter';
import { useResponsive } from '@/hooks/useResponsive';
import { formatDateTime } from '@/lib/format';
import { queryKeys } from '@/lib/queryKeys';
import { openOrderById, orderIdOfReference, routeOfReference } from '@/navigation/deepLink';
import { colors, fonts, radius, spacing, touchTarget, type } from '@/theme';

export default function NotificationsScreen() {
  const toast = useToast();
  const queryClient = useQueryClient();
  const router = useAppRouter();
  const { gutter, contentStyle } = useResponsive();
  const [pageSize, setPageSize] = useState(10);


  const notificationsQuery = useQuery({
    queryKey: queryKeys.notifications(pageSize),
    queryFn: async () => notificationService.getAll(pageSize),
  });

  const refreshControl = usePullRefresh(notificationsQuery);

  const unreadQuery = useUnreadNotificationCount();
  const unreadCount = unreadQuery.data;
  const unreadKnown = unreadCount !== undefined;

  const invalidate = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: ['notifications'] }),
    ]);

  const markRead = useMutation({
    mutationFn: (id: string) => notificationService.markRead(id),
    onSuccess: invalidate,
    onError: () => toast.show('Không thể đánh dấu đã đọc', 'error'),
  });

  const markAll = useMutation({
    mutationFn: () => notificationService.markAllRead(),
    onSuccess: async () => {
      await invalidate();
      toast.show('Đã đọc tất cả thông báo', 'success');
    },
    onError: () => toast.show('Không thể cập nhật thông báo', 'error'),
  });

  const removeRead = useMutation({
    mutationFn: () => notificationService.removeRead(),
    onSuccess: async () => {
      await invalidate();
      toast.show('Đã xoá thông báo đã đọc', 'success');
    },
    onError: () => toast.show('Không thể xoá thông báo', 'error'),
  });

  const notifications = notificationsQuery.data?.content ?? [];
  const hasNext = notificationsQuery.data?.hasNext ?? false;

  const loadMore = () => {
    if (!hasNext || notificationsQuery.isFetching) return;
    setPageSize((value) => value + 10);
  };

  const openNotification = (item: NotificationModel) => {
    if (item.status === 'UNREAD' && !markRead.isPending) {
      markRead.mutate(item.id);
    }

    const orderId = orderIdOfReference(item.referenceUrl);
    if (orderId) {
      void openOrderById(orderId, router);
      return;
    }
    const target = routeOfReference(item.referenceUrl);
    if (target) router.push(target);
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'left', 'right']}>
      <ScreenHeader
        title="Thông báo"
        subtitle={
          unreadKnown
            ? unreadCount > 0
              ? `${unreadCount} chưa đọc`
              : 'Tất cả đã đọc'
            : unreadQuery.isError
              ? 'Chưa tải được số thư chưa đọc'
              : 'Đang tải số thư chưa đọc…'
        }
      />

      {notifications.length > 0 ? (
        <View
          style={[styles.actions, { paddingHorizontal: gutter }, contentStyle]}
        >
          <View style={styles.actionButtons}>
            {unreadKnown ? (
              unreadCount === 0 ? (
                <Text style={styles.allRead} accessibilityRole="text">
                  Đã đọc tất cả
                </Text>
              ) : (
                <Pressable
                  onPress={() => {
                    if (!markAll.isPending && unreadCount > 0) markAll.mutate();
                  }}
                  accessibilityRole="button"
                  accessibilityLabel="Đọc tất cả thông báo"
                  accessibilityState={{ disabled: markAll.isPending, busy: markAll.isPending }}
                  aria-disabled={markAll.isPending}
                  aria-busy={markAll.isPending}
                  hitSlop={8}
                  style={({ pressed }) => [
                    styles.actionPill,
                    pressed && styles.pressed,
                  ]}
                >
                  <Text style={styles.actionText}>
                    {markAll.isPending ? 'Đang đọc…' : 'Đọc tất cả'}
                  </Text>
                </Pressable>
              )
            ) : unreadQuery.isError ? (
              <Pressable
                onPress={() => void unreadQuery.refetch()}
                accessibilityRole="button"
                accessibilityLabel="Thử tải lại số thông báo chưa đọc"
                hitSlop={8}
                style={({ pressed }) => [
                  styles.actionPill,
                  pressed && styles.pressed,
                ]}
              >
                <Text style={styles.actionText}>Thử lại</Text>
              </Pressable>
            ) : (
              <Text style={styles.allRead} accessibilityRole="text">
                Đang tải…
              </Text>
            )}
            <Pressable
              onPress={() => {
                if (!removeRead.isPending) removeRead.mutate();
              }}
              accessibilityRole="button"
              accessibilityLabel="Xoá tất cả thông báo đã đọc"
              accessibilityState={{ disabled: removeRead.isPending, busy: removeRead.isPending }}
              aria-disabled={removeRead.isPending}
              aria-busy={removeRead.isPending}
              hitSlop={8}
              style={({ pressed }) => [
                styles.actionPill,
                pressed && styles.pressed,
              ]}
            >
              <Text style={styles.actionText}>
                {removeRead.isPending ? 'Đang xoá…' : 'Xoá đã đọc'}
              </Text>
            </Pressable>
          </View>
        </View>
      ) : null}

      {notificationsQuery.isLoading ? (
        <ListSkeleton rows={4} />
      ) : notificationsQuery.isError ? (
        <ErrorView error={notificationsQuery.error} onRetry={() => notificationsQuery.refetch()} />
      ) : notifications.length === 0 ? (
        <EmptyState
          icon="notifications-outline"
          title="Không có thông báo"
          description="Bạn chưa có thông báo nào."
        />
      ) : (
        <FlatList
          data={notifications}
          keyExtractor={(item) => item.id}
          refreshControl={refreshControl}
          style={contentStyle}
          contentContainerStyle={[styles.list, { paddingHorizontal: gutter }]}
          onEndReached={loadMore}
          onEndReachedThreshold={0.4}
          renderItem={({ item }) => {
            const unread = item.status === 'UNREAD';
            const date = formatDateTime(item.createdDate);
            return (
              <Pressable
                onPress={() => openNotification(item)}
                accessibilityRole="button"
                accessibilityLabel={[
                  item.title,
                  unread ? 'Chưa đọc' : null,
                  item.body,
                  date,
                ].filter(Boolean).join(', ')}
                style={({ pressed }) => [
                  styles.item,
                  unread && styles.itemUnread,
                  pressed && styles.pressed,
                ]}
              >
                <View style={styles.itemHeader}>
                  {unread ? <View style={styles.dot} /> : null}
                  <Text
                    style={[styles.itemTitle, unread && styles.itemTitleUnread]}
                    numberOfLines={2}
                  >
                    {item.title}
                  </Text>
                </View>
                {item.body ? (
                  <Text style={styles.itemBody} numberOfLines={3}>{item.body}</Text>
                ) : null}
                <Text style={styles.itemDate} numberOfLines={1}>
                  {date}
                </Text>
              </Pressable>
            );
          }}
          ListFooterComponent={
            hasNext && notificationsQuery.isFetching ? (
              <Text style={styles.loadingMore}>Đang tải...</Text>
            ) : undefined
          }
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    gap: spacing.sm,
  },
  actionButtons: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  actionPill: {
    minHeight: touchTarget,
    paddingHorizontal: spacing.md,
    justifyContent: 'center',
    borderRadius: radius.pill,
    backgroundColor: colors.primaryFaint,
    borderWidth: 1,
    borderColor: colors.primaryBorder,
  },
  actionText: {
    fontFamily: fonts.semibold,
    fontSize: type.bodySmall.fontSize,
    color: colors.primaryAction,
  },
  allRead: {
    minHeight: touchTarget,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    fontFamily: fonts.medium,
    fontSize: type.bodySmall.fontSize,
    color: colors.textMuted,
    textAlignVertical: 'center',
  },
  pressed: { opacity: 0.7 },
  list: { paddingTop: spacing.xs, paddingBottom: spacing.xxl },
  item: {
    minHeight: touchTarget,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
    marginBottom: spacing.xs,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  itemUnread: { backgroundColor: colors.primaryFaint },
  itemHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.primaryAction,
  },
  itemTitle: {
    flex: 1,
    fontFamily: fonts.medium,
    fontSize: type.bodyLarge.fontSize,
    color: colors.text,
    lineHeight: type.bodyLarge.lineHeight,
  },
  itemTitleUnread: { fontFamily: fonts.bold },
  itemBody: {
    fontFamily: fonts.regular,
    fontSize: type.bodySmall.fontSize,
    lineHeight: type.bodySmall.lineHeight,
    color: colors.textSecondary,
    marginTop: 2,
  },
  itemDate: {
    fontFamily: fonts.regular,
    fontSize: type.caption.fontSize,
    color: colors.textFaint,
    marginTop: 6,
  },
  loadingMore: {
    fontFamily: fonts.medium,
    fontSize: type.caption.fontSize,
    color: colors.textMuted,
    textAlign: 'center',
    paddingVertical: spacing.md,
  },
});
