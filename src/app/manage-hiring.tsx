import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ApiError } from '@/api/client';
import { datingService } from '@/api/services/catalog';
import { userService } from '@/api/services/users';
import {
  AppBar,
  Button,
  Chip,
  DetailSkeleton,
  ErrorView,
  InlineError,
  FLOAT_BAND_STYLE,
  SectionHeader,
  TextField,
  useToast,
} from '@/components/ui';
import { useAppRouter } from '@/hooks/useAppRouter';
import { useResponsive } from '@/hooks/useResponsive';
import { formatMinuteOfDay, groupByDay, WEEK_DAYS } from '@/features/hours/time';
import { formatNumber, parseAmount } from '@/lib/format';
import { hourlyPriceError } from '@/lib/formValidators';
import { queryKeys } from '@/lib/queryKeys';
import { useAuthStore } from '@/store/auth';
import { colors, fonts, radius, spacing, touchTarget, type } from '@/theme';

const MAX_HOUR_OPTIONS = [1, 2, 3, 4, 5];

export default function ManageHiringScreen() {
  const router = useAppRouter();
  const toast = useToast();
  const queryClient = useQueryClient();
  const { gutter, contentStyle } = useResponsive();
  const user = useAuthStore((state) => state.user);
  const refreshUser = useAuthStore((state) => state.refreshUser);
  const userId = user?.id ?? '';

  const [draft, setDraft] = useState<{
    isPlayer: boolean;
    maxHourHire: number;
    priceText: string;
  } | null>(null);
  const [priceError, setPriceError] = useState<string | null>(null);
  const [skillError, setSkillError] = useState<string | null>(null);

  const serviceQuery = useQuery({
    queryKey: queryKeys.userService(userId),
    enabled: Boolean(userId),
    queryFn: async () => (await userService.getUserService(userId)).content,
  });

  const gamesQuery = useQuery({
    queryKey: queryKeys.gamesOfUser(userId),
    enabled: Boolean(userId),
    queryFn: async () => (await userService.getGameOfUser(userId)).content,
  });

  const datingsQuery = useQuery({
    queryKey: queryKeys.datings(userId),
    enabled: Boolean(userId),
    queryFn: async () => (await datingService.getAll(userId)).content,
  });

  const service = serviceQuery.data;
  const isPlayer = draft?.isPlayer ?? service?.isPlayer ?? false;
  const maxHourHire = draft?.maxHourHire ?? (service?.maxHourHire || 1);
  const priceText =
    draft?.priceText ?? formatNumber(service?.pricePerHour || 10000);

  const updateDraft = (patch: Partial<NonNullable<typeof draft>>) =>
    setDraft({ isPlayer, maxHourHire, priceText, ...patch });

  useFocusEffect(
    useCallback(() => {
      if (!userId) return;
      void queryClient.invalidateQueries({
        queryKey: queryKeys.gamesOfUser(userId),
      });
      void queryClient.invalidateQueries({
        queryKey: queryKeys.datings(userId),
      });
    }, [queryClient, userId]),
  );

  const games = gamesQuery.data ?? [];
  const datingsByDay = useMemo(
    () => groupByDay(datingsQuery.data ?? []),
    [datingsQuery.data],
  );

  const [updatingService, setUpdatingService] = useState(false);

  const togglePlayer = (value: boolean) => {
    updateDraft({ isPlayer: value });
    // The switch itself is always usable; the missing skill is the field that
    // blocks saving, so its reason stays attached to that section.
    setSkillError(
      value && games.length === 0 && !gamesQuery.isLoading
        ? 'Thêm ít nhất một kỹ năng trước khi bật nhận yêu cầu thuê'
        : null,
    );
  };

  const submitService = async () => {
    if (updatingService) return;
    const amount = parseAmount(priceText);
    const validation = hourlyPriceError(priceText);
    const missingSkills =
      isPlayer && games.length === 0 && !gamesQuery.isLoading;
    const skillsValidation = missingSkills
      ? 'Thêm ít nhất một kỹ năng trước khi bật nhận yêu cầu thuê'
      : null;
    setPriceError(validation);
    setSkillError(skillsValidation);
    if (validation || skillsValidation) return;

    try {
      await userService.updateServiceInfo({
        isPlayer,
        pricePerHour: amount,
        maxHourHire,
      });
      toast.show('Đã lưu thay đổi', 'success');
      await Promise.all([
        refreshUser().catch(() => undefined),
        queryClient.invalidateQueries({
          queryKey: queryKeys.userService(userId),
        }),
        queryClient.invalidateQueries({
          queryKey: queryKeys.playerWork.root,
        }),
      ]);
      setDraft(null);
      setPriceError(null);
      setSkillError(null);
    } catch (error) {
      if (
        error instanceof ApiError &&
        error.code === 'player_mode_requirements' &&
        isPlayer &&
        games.length === 0
      ) {
        setSkillError(
          error.message ||
            'Thêm ít nhất một kỹ năng trước khi bật nhận yêu cầu thuê',
        );
      } else if (
        error instanceof ApiError &&
        (error.code === 'player_mode_requirements' ||
          error.status === 400 ||
          error.status === 422)
      ) {
        setPriceError(error.message || 'Chi phí mỗi giờ chưa hợp lệ.');
      } else {
        toast.show(
          error instanceof ApiError && error.message
            ? error.message
            : 'Cập nhật thất bại',
          'error',
        );
      }
    }
  };

  const onUpdatePress = async () => {
    setUpdatingService(true);
    try {
      await submitService();
    } finally {
      setUpdatingService(false);
    }
  };

  if (serviceQuery.isLoading) {
    return (
      <SafeAreaView style={styles.safe} edges={['top', 'left', 'right']}>
        <AppBar title="Quản lý nhận thuê" />
        <DetailSkeleton />
      </SafeAreaView>
    );
  }

  if (serviceQuery.isError) {
    return (
      <SafeAreaView style={styles.safe} edges={['top', 'left', 'right']}>
        <AppBar title="Quản lý nhận thuê" />
        <ErrorView error={serviceQuery.error} onRetry={() => serviceQuery.refetch()} />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'left', 'right']}>
      <AppBar title="Quản lý nhận thuê" />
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
            <View
              style={[
                styles.statusCard,
                isPlayer ? styles.statusCardOn : styles.statusCardOff,
              ]}
            >
              <View
                style={[
                  styles.statusDot,
                  { backgroundColor: isPlayer ? colors.success : colors.textFaint },
                ]}
              />
              <Text
                style={[
                  styles.status,
                  { color: isPlayer ? colors.success : colors.textSecondary },
                ]}
              >
                {isPlayer ? 'Sẵn sàng nhận yêu cầu thuê' : 'Ngừng nhận yêu cầu thuê'}
              </Text>
            </View>

            <View style={styles.card}>
              <View style={styles.row}>
                <View style={styles.rowText}>
                  <Text style={styles.rowTitle}>Nhận yêu cầu thuê</Text>
                  <Text style={styles.rowHint}>
                    {draft
                      ? 'Bản nháp chưa lưu. Bấm “Lưu thay đổi” ở cuối màn.'
                      : 'Các chỉnh sửa bên dưới chỉ được lưu khi bấm “Lưu thay đổi”.'}
                  </Text>
                </View>
                <Pressable
                  role="switch"
                  accessibilityRole="switch"
                  accessibilityLabel="Nhận yêu cầu thuê"
                  accessibilityState={{ checked: isPlayer }}
                  aria-checked={isPlayer}
                  onPress={() => togglePlayer(!isPlayer)}
                  style={styles.switchTarget}
                >
                  <View
                    style={[
                      styles.switchTrack,
                      isPlayer && styles.switchTrackOn,
                    ]}
                  >
                    <View
                      style={[
                        styles.switchThumb,
                        isPlayer && styles.switchThumbOn,
                      ]}
                    />
                  </View>
                </Pressable>
              </View>
              <View style={styles.divider} />

              <View style={styles.choiceRow}>
                <Text style={styles.rowTitle}>Số giờ tối đa</Text>
                <View style={styles.hourOptions}>
                  {MAX_HOUR_OPTIONS.map((hour) => (
                    <Chip
                      key={hour}
                      label={String(hour)}
                      selected={maxHourHire === hour}
                      onPress={() => updateDraft({ maxHourHire: hour })}
                    />
                  ))}
                </View>
              </View>
              <View style={styles.divider} />

              <View style={styles.priceRow}>
                <View style={styles.priceInput}>
                  <TextField
                    variant="floating"
                    label="Chi phí mỗi giờ"
                    value={priceText}
                    onChangeText={(value) => {
                      updateDraft({
                        priceText: parseAmount(value)
                          ? formatNumber(parseAmount(value))
                          : '',
                      });
                      if (priceError) setPriceError(null);
                    }}
                    keyboardType="number-pad"
                    placeholder="10.000"
                    maxLength={13}
                    error={priceError}
                  />
                </View>
                <Text style={styles.unit}>đ</Text>
              </View>

              <View style={styles.updateBlock}>
                <Button
                  label="Lưu thay đổi"
                  size="md"
                  onPress={() => void onUpdatePress()}
                  loading={updatingService}
                />
              </View>
            </View>

            <View style={styles.card}>
              <SectionHeader
                title="Kỹ năng"
                icon="game-controller-outline"
                actionLabel="Chỉnh sửa"
                onAction={() => router.push('/update-skills')}
              />
              {gamesQuery.isError ? (
                <InlineError error={gamesQuery.error} onRetry={() => gamesQuery.refetch()} />
              ) : gamesQuery.isLoading ? (
                <Text style={styles.empty}>Đang tải...</Text>
              ) : games.length === 0 ? (
                <Text style={styles.empty}>Chưa cập nhật kỹ năng</Text>
              ) : (
                games.map((item) => (
                  <View key={item.id} style={styles.lineRow}>
                    <View style={styles.lineDot} />
                    <Text style={styles.gameLine} numberOfLines={1}>
                      {item.game?.name}
                      {item.rankId !== 'None' && item.rank
                        ? ` : ${item.rank.name}`
                        : ''}
                    </Text>
                  </View>
                ))
              )}
              {skillError ? (
                <Text style={styles.fieldError} accessibilityRole="alert">
                  {skillError}
                </Text>
              ) : null}
            </View>

            <View style={styles.card}>
              <SectionHeader
                title="Giờ online"
                icon="time-outline"
                actionLabel="Chỉnh sửa"
                onAction={() => router.push('/update-hours')}
              />
              {datingsQuery.isLoading ? (
                <Text style={styles.dayEmpty}>Đang tải giờ online của bạn...</Text>
              ) : datingsQuery.isError ? (
                <InlineError
                  error={datingsQuery.error}
                  message="Không tải được giờ online của bạn."
                  onRetry={() => datingsQuery.refetch()}
                />
              ) : (datingsQuery.data ?? []).length === 0 ? (
                <Text style={styles.dayEmpty}>
                  Bạn chưa đặt giờ online. Người thuê chỉ thấy bạn trong khung giờ
                  đã đặt, hãy thêm giờ để xuất hiện nhiều hơn.
                </Text>
              ) : (
                WEEK_DAYS.map((day) => {
                  const items = datingsByDay[day.day] ?? [];
                  return (
                    <View key={day.day} style={styles.dayRow}>
                      <Text style={styles.dayLabel}>{day.label}</Text>
                      {items.length === 0 ? (
                        <Text style={styles.dayEmpty}>—</Text>
                      ) : (
                        <View style={styles.hourChips}>
                          {items.map((item) => (
                            <View key={item.id} style={styles.hourChip}>
                              <Text style={styles.hourText}>
                                {formatMinuteOfDay(item.fromHour)} -{' '}
                                {formatMinuteOfDay(item.toHour)}
                              </Text>
                            </View>
                          ))}
                        </View>
                      )}
                    </View>
                  );
                })
              )}
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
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
    gap: spacing.xxs,
  },
  statusCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    minHeight: touchTarget,
    borderRadius: radius.lg,
    borderWidth: 1,
    paddingHorizontal: spacing.md,
  },
  statusCardOn: {
    backgroundColor: colors.successSoft,
    borderColor: colors.success,
  },
  statusCardOff: {
    backgroundColor: colors.surfaceMuted,
    borderColor: colors.border,
  },
  statusDot: { width: 9, height: 9, borderRadius: radius.pill },
  status: {
    fontFamily: fonts.bold,
    fontSize: type.body.fontSize,
    letterSpacing: -0.2,
    textAlign: 'center',
    flexShrink: 1,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    minHeight: touchTarget,
  },
  rowPressed: { opacity: 0.7 },
  switchTarget: {
    width: 52,
    minHeight: touchTarget,
    alignItems: 'center',
    justifyContent: 'center',
  },
  switchTrack: {
    width: 48,
    height: 28,
    borderRadius: radius.pill,
    padding: 2,
    backgroundColor: colors.borderStrong,
  },
  switchTrackOn: { backgroundColor: colors.primaryFill },
  switchThumb: {
    width: 24,
    height: 24,
    borderRadius: radius.pill,
    backgroundColor: colors.white,
  },
  switchThumbOn: { transform: [{ translateX: 20 }] },
  choiceRow: { gap: spacing.xs, paddingVertical: spacing.xs },
  hourOptions: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  rowText: { flex: 1, minWidth: 0, gap: 2 },
  rowTitle: {
    fontFamily: fonts.medium,
    fontSize: type.body.fontSize,
    color: colors.text,
  },
  rowHint: {
    fontFamily: fonts.regular,
    fontSize: type.caption.fontSize,
    color: colors.textMuted,
    lineHeight: 17,
  },
  priceRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    paddingVertical: spacing.xs,
  },
  priceInput: { flex: 1, minWidth: 0 },
  unit: {
    ...FLOAT_BAND_STYLE,
    fontFamily: fonts.medium,
    fontSize: type.body.fontSize,
    color: colors.textSecondary,
  },
  updateBlock: { marginTop: spacing.sm, maxWidth: 320, alignSelf: 'center' },
  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: colors.border,
    marginVertical: spacing.xs,
  },
  lineRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingVertical: 3,
  },
  lineDot: {
    width: 5,
    height: 5,
    borderRadius: radius.pill,
    backgroundColor: colors.primaryMuted,
  },
  empty: {
    fontFamily: fonts.regular,
    fontSize: type.bodySmall.fontSize,
    color: colors.textMuted,
    paddingVertical: spacing.xs,
  },
  fieldError: {
    fontFamily: fonts.medium,
    fontSize: type.caption.fontSize,
    lineHeight: type.caption.lineHeight,
    color: colors.danger,
  },
  gameLine: {
    flex: 1,
    minWidth: 0,
    fontFamily: fonts.regular,
    fontSize: type.bodySmall.fontSize,
    color: colors.text,
  },
  dayRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: 5,
  },
  dayLabel: {
    width: 62,
    fontFamily: fonts.medium,
    fontSize: type.bodySmall.fontSize,
    color: colors.textSecondary,
  },
  dayEmpty: {
    fontFamily: fonts.regular,
    fontSize: type.bodySmall.fontSize,
    color: colors.textFaint,
  },
  hourChips: {
    flex: 1,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    minWidth: 0,
  },
  hourChip: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
    borderRadius: radius.pill,
    backgroundColor: colors.primaryFaint,
    borderWidth: 1,
    borderColor: colors.primaryBorder,
  },
  hourText: {
    fontFamily: fonts.medium,
    fontSize: type.caption.fontSize,
    color: colors.primaryInk,
  },
});
