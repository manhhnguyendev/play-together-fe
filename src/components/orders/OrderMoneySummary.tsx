import { StyleSheet, Text, View } from 'react-native';
import type { OrderModel } from '@/api/types';
import {
  orderMoneyBreakdown,
  orderMoneyNote,
} from '@/features/orders/status';
import { formatVnd } from '@/lib/format';
import { colors, fonts, spacing, type } from '@/theme';

export function OrderMoneySummary({
  order,
  role,
}: {
  order: OrderModel;
  role: 'hirer' | 'player';
}) {
  const money = orderMoneyBreakdown(order);
  const feePercent = Math.round(order.percentSub * 100);
  const isRefunded = money.state === 'refunded';
  const hasNoCharge = money.isFinal && money.state === 'not_charged';

  return (
    <View style={styles.container}>
      <MoneyRow label="Giá đặt thuê" value={money.bookedAmount} />

      {isRefunded ? (
        <MoneyRow
          label="Đã hoàn lại"
          value={money.refundAmount}
          emphasis
          color={colors.success}
        />
      ) : hasNoCharge ? (
        <MoneyRow
          label="Chi phí thực tế"
          value={0}
          emphasis
          color={colors.textMuted}
        />
      ) : money.isFinal ? (
        <>
          <MoneyRow
            label={role === 'hirer' ? 'Chi phí dịch vụ thực tế' : 'Tiền dịch vụ thực tế'}
            value={money.serviceAmount}
            emphasis={role === 'hirer'}
            color={role === 'hirer' ? colors.danger : undefined}
          />
          <MoneyRow
            label={`Phí nền tảng (${feePercent}%)`}
            value={money.platformFee}
          />
          {money.refundAmount > 0 ? (
            <MoneyRow
              label="Hoàn lại phần chưa dùng"
              value={money.refundAmount}
              color={colors.success}
            />
          ) : null}
          <MoneyRow
            label="Người chơi nhận"
            value={money.playerPayout}
            emphasis={role === 'player'}
            color={colors.success}
          />
        </>
      ) : (
        <>
          <MoneyRow
            label={`Phí dự kiến (${feePercent}%)`}
            value={money.platformFee}
          />
          <MoneyRow
            label={role === 'hirer' ? 'Chi phí dự kiến' : 'Người chơi dự kiến nhận'}
            value={role === 'hirer' ? money.bookedAmount : money.playerPayout}
            emphasis
            color={role === 'player' ? colors.success : colors.primaryInk}
          />
        </>
      )}

      <Text style={styles.note}>{orderMoneyNote(money)}</Text>
    </View>
  );
}

function MoneyRow({
  label,
  value,
  emphasis = false,
  color,
}: {
  label: string;
  value: number;
  emphasis?: boolean;
  color?: string;
}) {
  return (
    <View style={styles.row}>
      <Text style={styles.label} numberOfLines={1}>
        {label}
      </Text>
      <Text
        style={[styles.value, emphasis && styles.emphasis, color ? { color } : null]}
        numberOfLines={1}
      >
        {formatVnd(value)}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 2 },
  row: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: spacing.md,
    paddingVertical: 8,
  },
  label: {
    flex: 1,
    fontFamily: fonts.regular,
    fontSize: type.bodySmall.fontSize,
    color: colors.textSecondary,
  },
  value: {
    flexShrink: 1,
    fontFamily: fonts.medium,
    fontSize: type.bodySmall.fontSize,
    color: colors.text,
    textAlign: 'right',
  },
  emphasis: { fontFamily: fonts.bold, color: colors.primaryInk },
  note: {
    marginTop: spacing.xs,
    fontFamily: fonts.regular,
    fontSize: type.caption.fontSize,
    lineHeight: type.caption.lineHeight,
    color: colors.textMuted,
  },
});
