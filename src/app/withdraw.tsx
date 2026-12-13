import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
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
import { userService } from '@/api/services/users';
import type { WithdrawalStatus } from '@/api/v2/types';
import {
  AppBar,
  Button,
  FLOAT_BAND_STYLE,
  InlineError,
  TextField,
  useToast,
} from '@/components/ui';
import { useResponsive } from '@/hooks/useResponsive';
import { formatDateTime, formatNumber, formatVnd, parseAmount } from '@/lib/format';
import { apiValidationField, momoPhoneError, walletAmountError } from '@/lib/formValidators';
import {
  MAX_WALLET_AMOUNT,
  MIN_WALLET_AMOUNT,
  WITHDRAWAL_STATUS_LABELS,
  withdrawalRequestMessage,
} from '@/lib/wallet';
import { queryKeys } from '@/lib/queryKeys';
import { useAuthStore } from '@/store/auth';
import { colors, fonts, radius, spacing, type } from '@/theme';

const WITHDRAWAL_PAGE_SIZE = 5;

const withdrawalStatus: Record<WithdrawalStatus, { label: string; color: string }> = {
  PENDING: { label: WITHDRAWAL_STATUS_LABELS.PENDING, color: colors.warning },
  PAID: { label: WITHDRAWAL_STATUS_LABELS.PAID, color: colors.success },
  REJECTED: { label: WITHDRAWAL_STATUS_LABELS.REJECTED, color: colors.danger },
  CANCELLED: { label: WITHDRAWAL_STATUS_LABELS.CANCELLED, color: colors.textMuted },
};

export default function WithdrawScreen() {
  const toast = useToast();
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const { gutter, contentStyle, type } = useResponsive();
  const user = useAuthStore((state) => state.user);
  const userId = user?.id ?? '';

  const [moneyText, setMoneyText] = useState('');
  const [amountError, setAmountError] = useState<string | null>(null);
  const [phone, setPhone] = useState('');
  const [phoneError, setPhoneError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const balanceQuery = useQuery({
    queryKey: queryKeys.userBalance(userId),
    enabled: Boolean(userId),
    queryFn: async () => (await userService.getUserBalance(userId)).content,
  });

  const withdrawalsQuery = useQuery({
    queryKey: queryKeys.withdrawals(WITHDRAWAL_PAGE_SIZE),
    enabled: Boolean(userId),
    queryFn: async () => (await userService.getWithdrawals(WITHDRAWAL_PAGE_SIZE)).items,
  });

  const activeBalance =
    balanceQuery.data?.activeBalance ?? user?.userBalance.activeBalance ?? 0;

  const submit = async () => {
    if (submitting) return;
    const amount = parseAmount(moneyText);
    const validation = walletAmountError(moneyText, 'rút');
    setAmountError(validation);
    setSubmitError(null);
    if (balanceQuery.isError) {
      toast.show('Không kiểm tra được số dư. Hãy thử tải lại.', 'error');
      return;
    }
    if (!validation && amount > activeBalance) {
      setAmountError(
        `Số tiền vượt quá ${formatVnd(activeBalance)} khả dụng`,
      );
      return;
    }

    const phoneValidation = momoPhoneError(phone);
    setPhoneError(phoneValidation);
    if (validation || phoneValidation) return;

    setSubmitting(true);
    try {
      const request = await userService.withdraw({
        moneyWithdraw: amount,
        phoneNumberMomo: phone.trim(),
      });
      await Promise.all([
        userId
          ? queryClient.invalidateQueries({
              queryKey: queryKeys.userBalance(userId),
            })
          : Promise.resolve(),
        queryClient.invalidateQueries({ queryKey: ['users', 'transactions'] }),
        queryClient.invalidateQueries({
          queryKey: queryKeys.withdrawals(WITHDRAWAL_PAGE_SIZE),
        }),
      ]);
      setMoneyText('');
      setAmountError(null);
      setPhone('');
      setPhoneError(null);
      setSubmitError(null);
      toast.show(withdrawalRequestMessage(request.status), 'success');
    } catch (error) {
      if (
        error instanceof ApiError &&
        error.code === 'pending_withdrawal_exists'
      ) {
        toast.show(error.message, 'error');
      } else if (
        error instanceof ApiError &&
        error.code === 'insufficient_balance'
      ) {
        setAmountError(error.message || 'Số dư không đủ để rút số tiền này.');
      } else if (
        error instanceof ApiError &&
        (error.code === 'validation_failed' ||
          error.status === 400 ||
          error.status === 422)
      ) {
        const field = apiValidationField(error, ['amount', 'note']);
        if (field === 'amount') {
          setAmountError(error.message || 'Số tiền rút chưa hợp lệ.');
        } else if (field === 'note') {
          setPhoneError(error.message || 'Số điện thoại nhận chưa hợp lệ.');
        } else {
          setSubmitError(
            error.message || 'Thông tin rút tiền chưa hợp lệ, vui lòng kiểm tra lại.',
          );
        }
      } else {
        toast.show(
          error instanceof ApiError && error.message
            ? error.message
            : 'Rút tiền thất bại',
          'error',
        );
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'left', 'right']}>
      <AppBar title="Rút tiền" />
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          style={contentStyle}
          contentContainerStyle={[styles.scroll, { paddingHorizontal: gutter }]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.card}>
            <View style={styles.amountRow}>
              <TextField
                value={moneyText}
                onChangeText={(value) => {
                  setMoneyText(
                    parseAmount(value) ? formatNumber(parseAmount(value)) : '',
                  );
                  if (amountError) setAmountError(null);
                  setSubmitError(null);
                }}
                keyboardType="number-pad"
                label="Số tiền"
                variant="floating"
                maxLength={13}
                error={amountError}
                containerStyle={styles.amountInput}
              />
              <Text style={[type.body, styles.unit]}>đ</Text>
            </View>
            <Text style={[styles.hint, type.caption]}>
              Rút tối thiểu {formatVnd(MIN_WALLET_AMOUNT)}, tối đa{' '}
              {formatVnd(MAX_WALLET_AMOUNT)}
            </Text>
          </View>

          <View style={styles.balancePanel}>
            <Text style={[styles.balanceLabel, type.overline]}>
              Số dư khả dụng
            </Text>
            <Text style={[styles.balance, type.bodyMedium]}>
              {formatNumber(activeBalance)} đ
            </Text>
            {balanceQuery.isError ? (
              <View style={styles.balanceNoticeRow}>
                <Text style={styles.balanceNotice}>
                  Không kiểm tra được số dư mới nhất.
                </Text>
                <Button
                  label="Thử lại"
                  variant="outline"
                  size="sm"
                  fullWidth={false}
                  onPress={() => void balanceQuery.refetch()}
                />
              </View>
            ) : null}
          </View>

          <View style={styles.card}>
            <Text style={[styles.methodLabel, type.overline]}>
              Nhận qua MoMo
            </Text>
            <TextField
              value={phone}
              onChangeText={(value) => {
                setPhone(value.replace(/[^0-9]/g, ''));
                setSubmitError(null);
                if (phoneError) setPhoneError(null);
              }}
              keyboardType="phone-pad"
              label="Số điện thoại nhận"
              variant="floating"
              maxLength={10}
              error={phoneError}
            />
            {submitError ? (
              <Text style={styles.fieldError} accessibilityRole="alert">
                {submitError}
              </Text>
            ) : null}
          </View>

          <View style={styles.historyCard}>
            <Text style={[styles.historyTitle, type.bodyMedium]}>
              Yêu cầu rút gần đây
            </Text>
            {withdrawalsQuery.isLoading ? (
              <Text style={[styles.hint, type.bodySmall]}>
                Đang tải lịch sử rút tiền…
              </Text>
            ) : withdrawalsQuery.isError ? (
              <InlineError
                error={withdrawalsQuery.error}
                onRetry={() => void withdrawalsQuery.refetch()}
              />
            ) : withdrawalsQuery.data?.length ? (
              withdrawalsQuery.data.map((item) => (
                <View key={item.id} style={styles.withdrawalRow}>
                  <View style={styles.withdrawalInfo}>
                    <Text style={styles.withdrawalAmount} numberOfLines={1}>
                      − {formatVnd(item.amount)}
                    </Text>
                    <Text style={styles.withdrawalDate} numberOfLines={1}>
                      {formatDateTime(item.createdAt)}
                    </Text>
                  </View>
                  <Text
                    style={[
                      styles.withdrawalStatus,
                      { color: withdrawalStatus[item.status].color },
                    ]}
                    numberOfLines={1}
                  >
                    {withdrawalStatus[item.status].label}
                  </Text>
                </View>
              ))
            ) : (
              <Text style={[styles.hint, type.bodySmall]}>
                Chưa có yêu cầu rút tiền nào.
              </Text>
            )}
          </View>
        </ScrollView>
        <View
          style={[styles.footer, { paddingBottom: insets.bottom + spacing.sm }]}
        >
          <View style={styles.footerInner}>
            <Button
              label="Rút tiền"
              size="lg"
              loading={submitting}
              onPress={() => void submit()}
            />
          </View>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  flex: { flex: 1 },
  scroll: {
    flexGrow: 1,
    paddingTop: spacing.md,
    paddingBottom: spacing.md,
    gap: spacing.sm,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    gap: spacing.xs,
  },
  amountRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
  },
  amountInput: { flex: 1, minWidth: 0 },
  unit: { ...FLOAT_BAND_STYLE, color: colors.text },
  hint: { color: colors.textMuted },
  historyCard: {
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  historyTitle: { color: colors.text },
  withdrawalRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: spacing.md,
    paddingTop: spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
  withdrawalInfo: { flex: 1, gap: 2, minWidth: 0 },
  withdrawalAmount: {
    fontFamily: fonts.semibold,
    fontSize: type.body.fontSize,
    color: colors.danger,
  },
  withdrawalDate: {
    fontFamily: fonts.regular,
    fontSize: type.caption.fontSize,
    lineHeight: type.caption.lineHeight,
    color: colors.textMuted,
  },
  withdrawalStatus: {
    fontFamily: fonts.medium,
    fontSize: type.bodySmall.fontSize,
    textAlign: 'right',
  },
  balancePanel: {
    alignItems: 'center',
    gap: spacing.xxs,
    padding: spacing.md,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.primaryBorder,
    backgroundColor: colors.primaryFaint,
  },
  balanceLabel: { color: colors.primaryAction },
  balance: { color: colors.primaryInk },
  balanceNoticeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
  balanceNotice: {
    fontFamily: fonts.regular,
    fontSize: type.caption.fontSize,
    lineHeight: type.caption.lineHeight,
    color: colors.danger,
  },
  methodLabel: { color: colors.textMuted },
  fieldError: { color: colors.danger },
  footer: {
    paddingHorizontal: spacing.md,
    paddingTop: spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
    backgroundColor: colors.surface,
  },
  footerInner: { maxWidth: 420, width: '100%', alignSelf: 'center' },
});
