import { useMutation, useQuery } from '@tanstack/react-query';
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {
  SafeAreaView,
  useSafeAreaInsets,
} from 'react-native-safe-area-context';
import { ApiError } from '@/api/client';
import { orderService } from '@/api/services/orders';
import { OrderParties } from '@/components/orders/OrderParties';
import {
  AppBar,
  Button,
  DetailSkeleton,
  EmptyState,
  ErrorView,
  SectionHeader,
  TextField,
  useToast,
} from '@/components/ui';
import { useAppRouter } from '@/hooks/useAppRouter';
import { useResponsive } from '@/hooks/useResponsive';
import { apiValidationField } from '@/lib/formValidators';
import { formatVnd } from '@/lib/format';
import { queryKeys } from '@/lib/queryKeys';
import { useAuthStore } from '@/store/auth';
import { colors, control, fonts, radius, spacing, touchTarget, type } from '@/theme';

const OTHER_REASON = 'other';

const REASONS = [
  'Có việc bận đột xuất',
  'Thông tin không chính xác',
  'Ngôn ngữ lăng mạ',
  'Cố tình AFK',
];

export default function EndOrderEarlyScreen() {
  const router = useAppRouter();
  const toast = useToast();
  const insets = useSafeAreaInsets();
  const { gutter, contentStyle, type } = useResponsive();
  const params = useLocalSearchParams<{ orderId?: string }>();
  const orderId = typeof params.orderId === 'string' ? params.orderId : '';
  const currentUser = useAuthStore((state) => state.user);

  const [selected, setSelected] = useState<string | null>(null);
  const [customReason, setCustomReason] = useState('');
  const [reasonError, setReasonError] = useState<string | null>(null);
  const [customReasonError, setCustomReasonError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const orderQuery = useQuery({
    queryKey: queryKeys.order(orderId),
    enabled: Boolean(orderId),
    queryFn: async () => (await orderService.getById(orderId)).content,
  });

  const finishMutation = useMutation({
    mutationFn: (reason: string) =>
      orderService.finishSoon(order!.id, { reason }),
    onSuccess: async () => {
      const updated = (await orderService.getById(order!.id)).content;
      router.replace({
        pathname: '/end-order/[orderId]',
        params: { orderId: updated.id },
      });
    },
    onError: (error) => {
      if (
        error instanceof ApiError &&
        (error.code === 'early_end_too_soon' ||
          error.code === 'invalid_order_state')
      ) {
        toast.show(error.message, 'error');
      } else if (
        error instanceof ApiError &&
        (error.code === 'validation_failed' ||
          error.status === 400 ||
          error.status === 422)
      ) {
        const field = apiValidationField(error, ['reason']);
        if (field && selected === OTHER_REASON) {
          setCustomReasonError('Lý do không được dài quá 500 ký tự');
        } else if (field) {
          setReasonError('Lý do đã chọn chưa hợp lệ.');
        } else {
          setSubmitError(
            error.message || 'Thông tin kết thúc sớm chưa hợp lệ.',
          );
        }
      } else {
        toast.show(
          error instanceof ApiError && error.message
            ? error.message
            : 'Không thể kết thúc lượt thuê.',
          'error',
        );
      }
    },
  });

  if (!orderId) {
    return (
      <SafeAreaView style={styles.safe} edges={['top', 'left', 'right']}>
        <AppBar title="Kết thúc thuê sớm" />
        <EmptyState
          icon="time-outline"
          title="Không xác định được lượt thuê"
          description="Đường dẫn thiếu mã lượt thuê, nên không thể gửi yêu cầu kết thúc sớm."
          actionLabel="Quay lại"
          onAction={() => router.back()}
        />
      </SafeAreaView>
    );
  }

  if (orderQuery.isError) {
    return (
      <SafeAreaView style={styles.safe} edges={['top', 'left', 'right']}>
        <AppBar title="Kết thúc thuê sớm" />
        <ErrorView error={orderQuery.error} onRetry={() => orderQuery.refetch()} />
      </SafeAreaView>
    );
  }

  if (orderQuery.isLoading || !orderQuery.data) {
    return (
      <SafeAreaView style={styles.safe} edges={['top', 'left', 'right']}>
        <AppBar title="Kết thúc thuê sớm" />
        <DetailSkeleton />
      </SafeAreaView>
    );
  }

  const order = orderQuery.data;
  const isHirer = order.user?.id === currentUser?.id;
  const left = isHirer ? order.user : order.toUser;
  const right = isHirer ? order.toUser : order.user;

  const submit = () => {
    const isOther = selected === OTHER_REASON;
    const missingSelection = selected === null
      ? 'Vui lòng chọn một lý do'
      : null;
    const missingCustom = isOther && !customReason.trim()
      ? 'Vui lòng nhập lý do khác'
      : null;
    setReasonError(missingSelection);
    setCustomReasonError(missingCustom);
    setSubmitError(null);
    if (missingSelection || missingCustom) return;

    finishMutation.mutate(isOther ? customReason.trim() : selected!);
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'left', 'right']}>
      <AppBar title="Kết thúc thuê sớm" />
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={[styles.scroll, { paddingHorizontal: gutter }]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={[styles.column, contentStyle]}>
            <OrderParties left={left} right={right} />

            <View style={styles.summaryRow}>
              <Text style={styles.summaryText}>
                {order.totalTimes} giờ
              </Text>
              <Text style={styles.summaryDot}>·</Text>
              <Text style={styles.summaryValue}>
                {formatVnd(order.totalPrices)}
              </Text>
            </View>

            <View style={styles.card}>
              <SectionHeader title="Lý do kết thúc sớm" icon="help-circle-outline" />
              <View
                style={styles.reasons}
                accessibilityRole="radiogroup"
                accessibilityLabel="Lý do kết thúc sớm"
              >
                {REASONS.map((reason) => (
                  <ReasonRow
                    key={reason}
                    label={reason}
                    selected={selected === reason}
                    onPress={() => {
                      setSelected(reason);
                      setSubmitError(null);
                      if (reasonError) setReasonError(null);
                      if (customReasonError) setCustomReasonError(null);
                    }}
                  />
                ))}
                <ReasonRow
                  label="Lý do khác"
                  selected={selected === OTHER_REASON}
                  onPress={() => {
                    setSelected(OTHER_REASON);
                    setSubmitError(null);
                    if (reasonError) setReasonError(null);
                  }}
                />
                {selected === OTHER_REASON ? (
                  <TextField
                    variant="floating"
                    label="Lý do"
                    value={customReason}
                    onChangeText={(value) => {
                      setCustomReason(value);
                      setSubmitError(null);
                      if (customReasonError) setCustomReasonError(null);
                    }}
                    error={customReasonError}
                    placeholder="Nhập lý do của bạn"
                    multiline
                    maxLength={500}
                  />
                ) : null}
                {reasonError ? (
                  <Text style={[styles.fieldError, type.bodySmall]} accessibilityRole="alert">
                    {reasonError}
                  </Text>
                ) : null}
                {submitError ? (
                  <Text style={[styles.fieldError, type.bodySmall]} accessibilityRole="alert">
                    {submitError}
                  </Text>
                ) : null}
              </View>
            </View>
          </View>
        </ScrollView>

        <View
          style={[
            styles.footer,
            {
              paddingHorizontal: gutter,
              paddingBottom: insets.bottom + spacing.sm,
            },
          ]}
        >
          <View style={styles.footerRow}>
            <Button
              label="Kết thúc"
              variant="danger"
              size="md"
              onPress={submit}
              loading={finishMutation.isPending}
            />
          </View>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function ReasonRow({
  label,
  selected,
  onPress,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityLabel={label}
      accessibilityState={{ checked: selected }}
      aria-checked={selected}
      onPress={onPress}
      style={({ pressed }) => [
        styles.reasonRow,
        pressed && styles.pressed,
        selected && styles.reasonRowSelected,
      ]}
    >
      <View style={[styles.radio, selected && styles.radioSelected]}>
        {selected ? <View style={styles.radioDot} /> : null}
      </View>
      <Text style={[styles.reasonLabel, selected && styles.reasonLabelActive]}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  flex: { flex: 1 },
  scroll: { paddingVertical: spacing.sm, gap: spacing.sm },
  column: { gap: spacing.sm },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
  },
  summaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
  },
  summaryText: {
    fontFamily: fonts.medium,
    fontSize: type.bodySmall.fontSize,
    color: colors.textSecondary,
  },
  summaryDot: { fontFamily: fonts.regular, fontSize: type.bodySmall.fontSize, color: colors.textFaint },
  summaryValue: {
    fontFamily: fonts.bold,
    fontSize: type.bodySmall.fontSize,
    color: colors.primaryInk,
  },
  reasons: { gap: spacing.xxs, marginTop: spacing.xxs },
  reasonRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: touchTarget,
    paddingHorizontal: spacing.xs,
    borderRadius: radius.sm,
  },
  reasonRowSelected: { backgroundColor: colors.primaryFaint },
  pressed: { opacity: 0.7 },
  radio: {
    width: 22,
    height: 22,
    borderRadius: radius.pill,
    borderWidth: 2,
    borderColor: colors.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioSelected: { borderColor: colors.primaryAction },
  radioDot: {
    width: 10,
    height: 10,
    borderRadius: radius.pill,
    backgroundColor: colors.primaryAction,
  },
  reasonLabel: {
    flex: 1,
    fontFamily: fonts.regular,
    fontSize: type.body.fontSize,
    color: colors.text,
  },
  reasonLabelActive: { fontFamily: fonts.semibold, color: colors.primaryInk },
  fieldError: { color: colors.danger },
  input: {
    marginTop: spacing.xs,
    marginLeft: spacing.xs,
    minHeight: control.inputHeight,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.sm,
    fontFamily: fonts.regular,
    fontSize: type.bodySmall.fontSize,
    color: colors.text,
    backgroundColor: colors.background,
  },
  footer: {
    paddingTop: spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
    backgroundColor: colors.surface,
  },
  footerRow: { maxWidth: 420, width: '100%', alignSelf: 'center' },
});
