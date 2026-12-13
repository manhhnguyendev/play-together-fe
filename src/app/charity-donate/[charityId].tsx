import { Ionicons } from '@expo/vector-icons';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { ApiError } from '@/api/client';
import { charityService } from '@/api/services/content';
import { userService } from '@/api/services/users';
import {
  AppBar,
  Button,
  DetailSkeleton,
  EmptyState,
  ErrorView,
  FLOAT_BAND_STYLE,
  TextField,
  useToast,
} from '@/components/ui';
import { useAppRouter } from '@/hooks/useAppRouter';
import { useResponsive } from '@/hooks/useResponsive';
import { formatNumber, formatVnd, parseAmount } from '@/lib/format';
import {
  apiValidationField,
  charityAmountError,
  requiredTextError,
} from '@/lib/formValidators';
import { queryKeys } from '@/lib/queryKeys';
import { useAuthStore } from '@/store/auth';
import { colors, fonts, radius, spacing, type } from '@/theme';

export default function CharityDonateScreen() {
  const router = useAppRouter();
  const toast = useToast();
  const queryClient = useQueryClient();
  const insets = useSafeAreaInsets();
  const { gutter, contentStyle, type } = useResponsive();
  const user = useAuthStore((state) => state.user);
  const userId = user?.id ?? '';
  const params = useLocalSearchParams<{ charityId?: string }>();
  const charityId =
    typeof params.charityId === 'string' ? params.charityId : '';

  const [moneyText, setMoneyText] = useState('');
  const [amountError, setAmountError] = useState<string | null>(null);
  const [message, setMessage] = useState('');
  const [messageError, setMessageError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const charityQuery = useQuery({
    queryKey: queryKeys.charity(charityId),
    enabled: Boolean(charityId),
    queryFn: async () => (await charityService.getById(charityId)).content,
  });

  const balanceQuery = useQuery({
    queryKey: queryKeys.userBalance(userId),
    enabled: Boolean(userId),
    queryFn: async () => (await userService.getUserBalance(userId)).content,
  });

  const activeBalance =
    balanceQuery.data?.activeBalance ?? user?.userBalance.activeBalance ?? 0;
  const charity = charityQuery.data;

  if (!charityId) {
    return (
      <SafeAreaView style={styles.safe} edges={['top', 'left', 'right']}>
        <AppBar title="Gửi tiền từ thiện" />
        <EmptyState
          icon="heart-outline"
          title="Không xác định được quỹ từ thiện"
          description="Đường dẫn thiếu mã quỹ, nên màn này không có nơi để gửi tiền."
          actionLabel="Về danh sách quỹ"
          onAction={() => router.replace('/(tabs)/charity')}
        />
      </SafeAreaView>
    );
  }

  const submit = async () => {
    if (submitting) return;
    const amount = parseAmount(moneyText);
    const validation = charityAmountError(moneyText, activeBalance);
    const messageValidation = requiredTextError(
      message,
      'Vui lòng nhập lời nhắn',
    );
    setAmountError(validation);
    setMessageError(messageValidation);
    setSubmitError(null);
    if (validation || messageValidation) return;

    setSubmitting(true);
    try {
      await userService.donate(charityId, {
        money: amount,
        message: message.trim(),
      });
      toast.show('Gửi từ thiện thành công', 'success');
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: queryKeys.userBalance(userId),
        }),
        queryClient.invalidateQueries({
          queryKey: queryKeys.charity(charityId),
        }),
        queryClient.invalidateQueries({
          queryKey: ['charities'] as const,
        }),
      ]);
      router.replace('/(tabs)/charity');
    } catch (error) {
      if (
        error instanceof ApiError &&
        (error.code === 'charity_inactive' || error.code === 'charity_not_found')
      ) {
        toast.show(error.message, 'error');
      } else if (
        error instanceof ApiError &&
        (error.code === 'donation_too_small' ||
          error.code === 'insufficient_balance')
      ) {
        setAmountError(error.message || 'Số tiền từ thiện chưa hợp lệ.');
      } else if (
        error instanceof ApiError &&
        (error.code === 'validation_failed' ||
          error.status === 400 ||
          error.status === 422)
      ) {
        const field = apiValidationField(error, ['amount', 'message']);
        if (field === 'amount') {
          setAmountError(error.message || 'Số tiền từ thiện chưa hợp lệ.');
        } else if (field === 'message') {
          setMessageError(error.message || 'Lời nhắn chưa hợp lệ.');
        } else {
          setSubmitError(
            error.message || 'Chưa thể gửi tiền từ thiện, vui lòng kiểm tra lại.',
          );
        }
      } else if (
        error instanceof ApiError &&
        error.status === 409
      ) {
        setSubmitError(
          error.message || 'Chưa thể gửi tiền từ thiện, vui lòng kiểm tra lại.',
        );
      } else {
        toast.show(
          error instanceof ApiError && error.message
            ? error.message
            : 'Gửi từ thiện thất bại',
          'error',
        );
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'left', 'right']}>
      <AppBar title={charity?.organizationName ?? 'Gửi tiền từ thiện'} />
      {charityQuery.isLoading || balanceQuery.isLoading ? (
        <DetailSkeleton />
      ) : charityQuery.isError || balanceQuery.isError ? (
        <ErrorView
          error={charityQuery.error ?? balanceQuery.error}
          onRetry={() => {
            void charityQuery.refetch();
            void balanceQuery.refetch();
          }}
        />
      ) : (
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
              <View style={[styles.card, styles.balanceCard]}>
                <Ionicons
                  name="cash-outline"
                  size={20}
                  color={colors.primaryAction}
                />
                <Text style={[styles.balanceLabel, type.bodySmall]}>
                  Số dư khả dụng:{' '}
                </Text>
                <Text style={[styles.balanceValue, type.title3]}>
                  {formatVnd(activeBalance)}
                </Text>
              </View>

              <View style={styles.card}>
                <View style={styles.amountRow}>
                  <TextField
                    value={moneyText}
                    accessibilityLabel="Nhập số tiền từ thiện"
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
                  <Text style={styles.unit}>đ</Text>
                </View>

                <TextField
                  label="Lời nhắn"
                  value={message}
                  accessibilityLabel="Nhập lời nhắn của bạn"
                  onChangeText={(value) => {
                    setMessage(value);
                    setSubmitError(null);
                    if (messageError) setMessageError(null);
                  }}
                  placeholder="Gửi một lời nhắn đến cộng đồng"
                  maxLength={1000}
                  multiline
                  variant="floating"
                  error={messageError}
                  containerStyle={styles.messageInput}
                />
                {submitError ? (
                  <Text style={[type.bodySmall, styles.fieldError]} accessibilityRole="alert">
                    {submitError}
                  </Text>
                ) : null}
              </View>
            </View>
          </ScrollView>
          <View
            style={[styles.footer, { paddingBottom: insets.bottom + spacing.sm }]}
          >
            <View style={styles.footerInner}>
              <Button
                label="Gửi tiền từ thiện"
                size="lg"
                loading={submitting}
                onPress={() => void submit()}
              />
            </View>
          </View>
        </KeyboardAvoidingView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  flex: { flex: 1 },
  scroll: { paddingVertical: spacing.sm },
  column: { gap: spacing.sm },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    gap: spacing.md,
  },
  balanceCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  balanceLabel: {
    color: colors.textSecondary,
    flexShrink: 0,
  },
  balanceValue: {
    color: colors.textStrong,
    flexShrink: 1,
  },
  amountRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
  },
  amountInput: { flex: 1, minWidth: 0 },
  unit: {
    ...FLOAT_BAND_STYLE,
    fontFamily: fonts.medium,
    fontSize: type.body.fontSize,
    color: colors.textSecondary,
    flexShrink: 0,
  },
  messageInput: { minHeight: 260 },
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
