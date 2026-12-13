import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { OrderModel } from '@/api/types';
import {
  orderMoneyBreakdown,
  orderStatusColor,
  orderStatusLabel,
} from '@/features/orders/status';
import {
  formatDate,
  formatTime,
  formatVnd,
  isEmptyDate,
} from '@/lib/format';
import { colors, fonts, hitSlop, spacing, touchTarget, type } from '@/theme';

interface OrderHistoryCardProps {
  order: OrderModel;
  currentUserId: string;
  onPress: () => void;
  onReorder?: () => void;
}

export function OrderHistoryCard({
  order,
  currentUserId,
  onPress,
  onReorder,
}: OrderHistoryCardProps) {
  const isHirer = order.userId === currentUserId;
  const otherParty = isHirer ? order.toUser : order.user;
  const timeSource = isEmptyDate(order.timeStart)
    ? order.processExpired
    : order.timeStart;
  const canReorder =
    order.toUserId !== currentUserId &&
    !['Processing', 'Starting', 'Finish'].includes(order.status);
  const money = orderMoneyBreakdown(order);
  const amountText = !money.isFinal
    ? `Dự kiến ${formatVnd(isHirer ? money.bookedAmount : money.playerPayout)}`
    : money.state === 'refunded'
      ? isHirer
        ? `+ ${formatVnd(money.refundAmount)}`
        : formatVnd(0)
      : money.state === 'not_charged'
        ? formatVnd(0)
        : isHirer
          ? `− ${formatVnd(money.serviceAmount)}`
          : `+ ${formatVnd(money.playerPayout)}`;
  const amountColor = !money.isFinal
    ? colors.textSecondary
    : money.state === 'refunded'
      ? isHirer
        ? colors.success
        : colors.textMuted
      : money.state === 'not_charged'
        ? colors.textMuted
        : isHirer
          ? colors.danger
          : colors.success;

  return (
    <View style={styles.card}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Lượt thuê với ${
          otherParty?.name ?? 'người chơi'
        }, ${orderStatusLabel(order.status)}, ${amountText}`}
        onPress={onPress}
        style={({ pressed }) => pressed && { opacity: 0.75 }}
      >
        <View style={styles.topRow}>
          <View style={styles.nameBlock}>
            <Text style={styles.name} numberOfLines={1}>
              {otherParty?.name ?? 'Người chơi'}
            </Text>
            <Text style={styles.date} numberOfLines={1}>
              {formatDate(timeSource)}, {formatTime(timeSource)}
            </Text>
          </View>
          <Text
            style={[styles.amount, { color: amountColor }]}
            numberOfLines={2}
          >
            {amountText}
          </Text>
        </View>
      </Pressable>

      <View style={styles.bottomRow}>
        {canReorder && onReorder ? (
          <Pressable
            hitSlop={hitSlop.sm}
            accessibilityRole="button"
            accessibilityLabel={`Đặt lại lượt thuê với ${
              otherParty?.name ?? 'người chơi'
            }`}
            onPress={onReorder}
            style={({ pressed }) => [
              styles.reorder,
              pressed && { opacity: 0.6 },
            ]}
          >
            <Text style={styles.reorderText}>Đặt lại </Text>
            <Ionicons name="arrow-forward" size={16} color={colors.primaryAction} />
          </Pressable>
        ) : (
          <View />
        )}
        <Text
          style={[styles.status, { color: orderStatusColor(order.status) }]}
          numberOfLines={1}
        >
          {orderStatusLabel(order.status)}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    paddingVertical: spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
    gap: spacing.xs,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  nameBlock: { flex: 1, gap: 4 },
  name: {
    fontFamily: fonts.semibold,
    fontSize: type.title3.fontSize,
    color: colors.text,
  },
  date: {
    fontFamily: fonts.regular,
    fontSize: type.bodySmall.fontSize,
    color: colors.textMuted,
  },
  amount: {
    flexShrink: 1,
    fontFamily: fonts.semibold,
    fontSize: type.bodyLarge.fontSize,
    color: colors.text,
    textAlign: 'right',
  },
  bottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  reorder: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: touchTarget,
  },
  reorderText: {
    fontFamily: fonts.medium,
    fontSize: type.bodySmall.fontSize,
    color: colors.primaryAction,
  },
  status: {
    fontFamily: fonts.medium,
    fontSize: type.bodySmall.fontSize,
  },
});
