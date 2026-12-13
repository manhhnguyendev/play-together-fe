import { Ionicons } from '@expo/vector-icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { ApiError } from '@/api/client';
import { datingService } from '@/api/services/catalog';
import { orderService } from '@/api/services/orders';
import { userService } from '@/api/services/users';
import { StatusText } from '@/components/players/StatusText';
import {
  AppBar,
  Avatar,
  Button,
  Checkbox,
  Chip,
  DetailSkeleton,
  EmptyState,
  ErrorView,
  InlineError,
  SectionHeader,
  SelectField,
  TextField,
  useToast,
} from '@/components/ui';
import { buildBookableDays } from '@/features/hire/slots';
import { useAppRouter } from '@/hooks/useAppRouter';
import { useResponsive } from '@/hooks/useResponsive';
import { apiValidationField } from '@/lib/formValidators';
import { formatDateTime, formatNumber, formatVnd } from '@/lib/format';
import { queryKeys } from '@/lib/queryKeys';
import { MAX_MESSAGE_LENGTH } from '@/lib/validators';
import { useAuthStore } from '@/store/auth';
import { colors, fonts, hitSlop, radius, spacing, touchTarget, type } from '@/theme';

export default function SendHiringRequestScreen() {
  const router = useAppRouter();
  const toast = useToast();
  const queryClient = useQueryClient();
  const insets = useSafeAreaInsets();
  const { gutter, contentStyle, type } = useResponsive();
  const params = useLocalSearchParams<{ playerId?: string }>();
  const playerId = typeof params.playerId === 'string' ? params.playerId : '';
  const currentUser = useAuthStore((state) => state.user);

  const [durationChoice, setDurationChoice] = useState(1);
  const [durationError, setDurationError] = useState<string | null>(null);
  const [selectedGames, setSelectedGames] = useState<string[]>([]);
  const [gamesError, setGamesError] = useState<string | null>(null);
  const [message, setMessage] = useState('');
  const [messageError, setMessageError] = useState<string | null>(null);
  const [bookedSlot, setBookedSlot] = useState<string | null>(null);
  const [dayKey, setDayKey] = useState<string | null>(null);
  const [scheduleError, setScheduleError] = useState<string | null>(null);
  const [balanceError, setBalanceError] = useState<string | null>(null);
  const [requestError, setRequestError] = useState<string | null>(null);

  const playerQuery = useQuery({
    queryKey: queryKeys.player(playerId),
    enabled: Boolean(playerId),
    queryFn: async () => (await userService.getPlayerById(playerId)).content,
  });

  const hoursQuery = useQuery({
    queryKey: queryKeys.datings(playerId),
    enabled: Boolean(playerId),
    queryFn: async () => (await datingService.getAll(playerId)).content,
  });

  const gamesQuery = useQuery({
    queryKey: queryKeys.gamesOfUser(playerId),
    enabled: Boolean(playerId),
    queryFn: async () => (await userService.getGameOfUser(playerId)).content,
  });

  const balanceQuery = useQuery({
    queryKey: queryKeys.userBalance(currentUser?.id ?? ''),
    enabled: Boolean(currentUser?.id),
    queryFn: async () =>
      (await userService.getUserBalance(currentUser!.id)).content,
  });

  const player = playerQuery.data;
  const maxHour = Math.max(1, player?.maxHourHire ?? 1);
  const duration = Math.min(durationChoice, maxHour);
  const activeBalance =
    balanceQuery.data?.activeBalance ??
    currentUser?.userBalance?.activeBalance ??
    0;

  const bookableDays = useMemo(
    () => buildBookableDays(hoursQuery.data ?? [], duration),
    [hoursQuery.data, duration],
  );
  const canSchedule = bookableDays.length > 0;
  const activeDay =
    bookableDays.find((day) => day.key === dayKey) ?? bookableDays[0];
  // Lengthening the session can make the chosen start no longer fit, and a slot
  // that has slipped out of the list must never be sent.
  const selectedStart =
    bookedSlot &&
    bookableDays.some((day) => day.slots.some((slot) => slot.startsAt === bookedSlot))
      ? bookedSlot
      : null;

  const createMutation = useMutation({
    mutationFn: async () => {
      const result = await orderService.create(player!.id, {
        totalTimes: duration,
        message: message.trim(),
        games: selectedGames.map((gameId) => ({ gameId })),
        startsAt: selectedStart,
      });
      return result.content;
    },
    onSuccess: (order) => {
      void queryClient.invalidateQueries({
        queryKey: queryKeys.home.recentOrders,
      });
      router.replace({
        pathname: '/hiring-negotiating/[orderId]',
        params: { orderId: order.id },
      });
    },
    onError: (error) => {
      const reason = error instanceof ApiError ? error.message : undefined;
      if (error instanceof ApiError && error.code === 'insufficient_balance') {
        setBalanceError(reason || 'Số dư không đủ cho tổng chi phí.');
      } else if (
        error instanceof ApiError &&
        error.code === 'hours_out_of_range'
      ) {
        setDurationError(reason || 'Thời lượng thuê nằm ngoài khoảng cho phép.');
      } else if (
        error instanceof ApiError &&
        (error.code === 'slot_outside_availability' ||
          error.code === 'slot_conflict')
      ) {
        setScheduleError(reason || 'Khung giờ đã chọn không còn khả dụng.');
      } else if (
        error instanceof ApiError &&
        (error.code === 'game_not_in_player_skills' ||
          error.code === 'duplicate_games')
      ) {
        setGamesError(reason || 'Danh sách tựa game chưa hợp lệ.');
      } else if (
        error instanceof ApiError &&
        (error.code === 'player_mode_disabled' ||
          error.code === 'player_unavailable' ||
          error.code === 'self_hire_not_allowed' ||
          error.code === 'active_order_exists' ||
          error.code === 'invalid_order_state')
      ) {
        toast.show(reason || 'Không thể gửi yêu cầu thuê lúc này.', 'error');
      } else if (
        error instanceof ApiError &&
        (error.code === 'validation_failed' ||
          error.status === 400 ||
          error.status === 422)
      ) {
        const field = apiValidationField(error, [
          'hours',
          'startsAt',
          'gameIds',
          'message',
        ]);
        if (field === 'hours') {
          setDurationError(reason || 'Thời lượng thuê chưa hợp lệ.');
        } else if (field === 'startsAt') {
          setScheduleError(reason || 'Thời gian bắt đầu chưa hợp lệ.');
        } else if (field === 'gameIds') {
          setGamesError(reason || 'Danh sách tựa game chưa hợp lệ.');
        } else if (field === 'message') {
          setMessageError(reason || 'Lời nhắn chưa hợp lệ.');
        } else {
          setRequestError(
            reason || 'Yêu cầu thuê chưa hợp lệ, vui lòng kiểm tra giờ và lựa chọn.',
          );
        }
      } else {
        toast.show(reason || 'Không thể gửi yêu cầu thuê.', 'error');
      }
    },
  });

  // A missing id is not a failed request: the query never ran, so "Thử lại" would re-run nothing.
  if (!playerId) {
    return (
      <SafeAreaView style={styles.safe} edges={['top', 'left', 'right']}>
        <AppBar title="Thuê người chơi" />
        <EmptyState
          icon="person-remove-outline"
          title="Không xác định được người chơi"
          description="Phiên thuê này thiếu người chơi, nên không thể tạo yêu cầu."
          actionLabel="Quay lại trang trước"
          onAction={() => router.back()}
        />
      </SafeAreaView>
    );
  }

  if (playerQuery.isError) {
    return (
      <SafeAreaView style={styles.safe} edges={['top', 'left', 'right']}>
        <AppBar title="Thuê người chơi" />
        <ErrorView error={playerQuery.error} onRetry={() => playerQuery.refetch()} />
      </SafeAreaView>
    );
  }

  if (playerQuery.isLoading || !player) {
    return (
      <SafeAreaView style={styles.safe} edges={['top', 'left', 'right']}>
        <AppBar title="Thuê người chơi" />
        <DetailSkeleton />
      </SafeAreaView>
    );
  }

  const games = gamesQuery.data ?? [];
  const total = player.pricePerHour * duration;
  const notEnoughBalance = total > activeBalance;

  const toggleGame = (gameId: string) => {
    const next = selectedGames.includes(gameId)
      ? selectedGames.filter((id) => id !== gameId)
      : [...selectedGames, gameId];
    setSelectedGames(next);
    if (next.length > 0) setGamesError(null);
  };

  const submit = () => {
    if (gamesQuery.isLoading) {
      setGamesError('Đang tải tựa game của người chơi…');
      return;
    }
    if (gamesQuery.isError) {
      setGamesError('Không tải được tựa game của người chơi này.');
      return;
    }
    const gamesValidation = games.length === 0
      ? 'Người chơi chưa cập nhật tựa game để thuê.'
      : selectedGames.length === 0
        ? 'Vui lòng chọn ít nhất một tựa game'
        : selectedGames.length > 6
          ? 'Bạn chỉ được chọn tối đa 6 tựa game'
          : null;
    const messageValidation = message.trim()
      ? null
      : 'Vui lòng nhập lời nhắn cho người chơi';
    setGamesError(gamesValidation);
    setMessageError(messageValidation);
    setDurationError(null);
    setScheduleError(null);
    setBalanceError(null);
    setRequestError(null);
    if (notEnoughBalance || gamesValidation || messageValidation) return;
    createMutation.mutate();
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'left', 'right']}>
      <AppBar title="Thuê người chơi" />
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
            <View style={styles.playerCard}>
              <Avatar uri={player.avatar} name={player.name} size={64} />
              <View style={styles.playerInfo}>
                <Text style={[styles.name, type.title3]} numberOfLines={1}>
                  {player.name}
                </Text>
                <StatusText status={player.status} size={14} />
              </View>
            </View>

            <View style={styles.card}>
              <InfoLine label="Chi phí mỗi giờ">
                <Text style={styles.value}>
                  {formatNumber(player.pricePerHour)}đ
                </Text>
              </InfoLine>
              <View style={styles.divider} />
              <View style={styles.durationBlock}>
                <Text style={styles.infoLabel}>Thời lượng thuê</Text>
                <View style={styles.durationRow}>
                  {Array.from({ length: maxHour }, (_, index) => index + 1).map(
                    (hour) => (
                      <Chip
                        key={hour}
                        label={`${hour} giờ`}
                        selected={duration === hour}
                        onPress={() => {
                          setDurationChoice(hour);
                          setDurationError(null);
                          setScheduleError(null);
                          setBalanceError(null);
                          setRequestError(null);
                        }}
                      />
                    ),
                  )}
                </View>
                {durationError ? (
                  <Text style={[styles.fieldError, type.bodySmall]} accessibilityRole="alert">
                    {durationError}
                  </Text>
                ) : null}
              </View>
              <View style={styles.divider} />
              <View style={styles.durationBlock}>
                <Text style={styles.infoLabel}>Thời gian bắt đầu</Text>
                {!canSchedule ? (
                  <Text style={styles.hint}>
                    {hoursQuery.isLoading
                      ? 'Đang tải giờ online của người chơi...'
                      : 'Người chơi chưa công bố giờ online nên chỉ thuê được ngay.'}
                  </Text>
                ) : (
                  <>
                    <View style={styles.durationRow}>
                      <Chip
                        label="Ngay bây giờ"
                        selected={selectedStart === null}
                        onPress={() => {
                          setBookedSlot(null);
                          setScheduleError(null);
                          setRequestError(null);
                        }}
                      />
                      <Chip
                        label="Chọn giờ hẹn"
                        selected={selectedStart !== null}
                        onPress={() => {
                          setDayKey(activeDay?.key ?? null);
                          setBookedSlot(activeDay?.slots[0]?.startsAt ?? null);
                          setScheduleError(null);
                          setRequestError(null);
                        }}
                      />
                    </View>
                    {selectedStart ? (
                      <>
                        <ScrollView
                          horizontal
                          showsHorizontalScrollIndicator={false}
                          style={styles.dayRow}
                          contentContainerStyle={styles.dayRowContent}
                        >
                          {bookableDays.map((day) => (
                            <View key={day.key} style={styles.dayChip}>
                              <Chip
                                label={day.label}
                                selected={day.key === activeDay?.key}
                                onPress={() => {
                                  setDayKey(day.key);
                                  setScheduleError(null);
                                  setRequestError(null);
                                }}
                              />
                            </View>
                          ))}
                        </ScrollView>
                        <SelectField
                          label="Giờ bắt đầu"
                          placeholder="Chọn giờ"
                          value={selectedStart}
                          options={(activeDay?.slots ?? []).map((slot) => ({
                            label: slot.label,
                            value: slot.startsAt,
                          }))}
                          error={scheduleError}
                          onChange={(value) => {
                            setBookedSlot(value);
                            setScheduleError(null);
                            setRequestError(null);
                          }}
                        />
                        <Text style={styles.hint}>
                          Tiền sẽ được giữ khi người chơi chấp nhận và hoàn lại
                          đầy đủ nếu bạn hủy trước giờ bắt đầu.
                        </Text>
                      </>
                    ) : null}
                  </>
                )}
              </View>
              <View style={styles.divider} />
              {selectedStart ? (
                <>
                  <InfoLine label="Bắt đầu lúc">
                    <Text style={styles.value} numberOfLines={1}>
                      {formatDateTime(selectedStart)}
                    </Text>
                  </InfoLine>
                  <View style={styles.divider} />
                </>
              ) : null}
              <InfoLine label="Chi phí tổng">
                <Text style={styles.total} numberOfLines={1}>
                  {formatVnd(total)}
                </Text>
              </InfoLine>
              <View style={styles.divider} />
              <InfoLine label="Số dư khả dụng">
                <View style={styles.balanceRow}>
                  <Text
                    style={[
                      styles.balance,
                      notEnoughBalance && { color: colors.danger },
                    ]}
                    numberOfLines={1}
                  >
                    {formatVnd(activeBalance)}
                  </Text>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Nạp tiền"
                    hitSlop={hitSlop.sm}
                    onPress={() => router.push('/deposit')}
                    style={({ pressed }) => [
                      styles.depositButton,
                      pressed && styles.pressed,
                    ]}
                  >
                    <Ionicons
                      name="add-circle-outline"
                      size={20}
                      color={colors.primaryAction}
                    />
                  </Pressable>
                </View>
              </InfoLine>
              {balanceQuery.isError ? (
                <InlineError
                  error={balanceQuery.error}
                  message="Không kiểm tra được số dư khả dụng."
                  onRetry={() => void balanceQuery.refetch()}
                />
              ) : balanceError ? (
                <Text style={[styles.fieldError, type.bodySmall]} accessibilityRole="alert">
                  {balanceError}
                </Text>
              ) : notEnoughBalance ? (
                <Text style={[styles.fieldError, type.bodySmall]} accessibilityRole="alert">
                  Số dư không đủ cho tổng chi phí. Hãy nạp thêm hoặc giảm thời
                  lượng thuê.
                </Text>
              ) : null}
              {requestError ? (
                <Text style={[styles.fieldError, type.bodySmall]} accessibilityRole="alert">
                  {requestError}
                </Text>
              ) : null}
            </View>

            <View style={styles.card}>
              <SectionHeader title="Tựa game bạn chọn" icon="game-controller-outline" />
              {gamesQuery.isError ? (
                <InlineError
                  error={gamesQuery.error}
                  message="Không tải được tựa game của người chơi này."
                  onRetry={() => gamesQuery.refetch()}
                />
              ) : gamesQuery.isLoading ? (
                <Text style={styles.muted}>Đang tải...</Text>
              ) : games.length === 0 ? (
                <Text style={styles.muted}>Người chơi chưa cập nhật tựa game.</Text>
              ) : (
                <>
                  <View style={styles.gameList}>
                    {games.map((item) => (
                      <Checkbox
                        key={item.id}
                        checked={selectedGames.includes(item.gameId)}
                        onPress={() => toggleGame(item.gameId)}
                        label={item.game?.name ?? ''}
                      />
                    ))}
                  </View>
                </>
              )}
              {gamesError ? (
                <Text style={[styles.fieldError, type.bodySmall]} accessibilityRole="alert">
                  {gamesError}
                </Text>
              ) : null}
            </View>

            <View style={styles.card}>
              <SectionHeader title="Lời nhắn" icon="chatbubble-ellipses-outline" />
              <TextField
                value={message}
                onChangeText={(value) => {
                  setMessage(value);
                  setRequestError(null);
                  if (messageError) setMessageError(null);
                }}
                accessibilityLabel="Lời nhắn cho người chơi"
                placeholder="Nhập vào lời nhắn của bạn"
                multiline
                variant="floating"
                maxLength={MAX_MESSAGE_LENGTH}
                error={messageError}
                containerStyle={styles.messageField}
              />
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
          <View style={[styles.footerRow, contentStyle]}>
            <View style={styles.footerLabels}>
              <Text style={styles.footerLabel} numberOfLines={1}>
                Tổng cộng
              </Text>
              <Text style={styles.footerTotal} numberOfLines={1}>
                {formatVnd(total)}
              </Text>
            </View>
            <View style={styles.footerButton}>
              <Button
                label="Gửi yêu cầu"
                size="md"
                onPress={submit}
                loading={createMutation.isPending}
              />
            </View>
          </View>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function InfoLine({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <View style={styles.infoLine}>
      <Text style={styles.infoLabel} numberOfLines={1}>
        {label}
      </Text>
      <View style={styles.infoValue}>{children}</View>
    </View>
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
    gap: spacing.xs,
  },
  playerCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
  },
  playerInfo: { flex: 1, minWidth: 0, gap: 2 },
  name: {
    fontFamily: fonts.bold,
    color: colors.text,
    letterSpacing: -0.3,
  },
  infoLine: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
    minHeight: 36,
  },
  infoLabel: {
    fontFamily: fonts.regular,
    fontSize: type.bodySmall.fontSize,
    color: colors.textSecondary,
  },
  infoValue: { flex: 1, alignItems: 'flex-end', minWidth: 0 },
  value: {
    fontFamily: fonts.medium,
    fontSize: type.body.fontSize,
    color: colors.text,
  },
  durationBlock: { gap: spacing.xs, paddingVertical: spacing.xxs },
  durationRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  dayRow: { flexGrow: 0 },
  dayRowContent: { gap: 6, paddingRight: 4 },
  dayChip: { flexShrink: 0 },
  hint: {
    fontFamily: fonts.regular,
    fontSize: type.caption.fontSize,
    lineHeight: type.caption.lineHeight,
    color: colors.textSecondary,
  },
  total: {
    fontFamily: fonts.bold,
    fontSize: type.title3.fontSize,
    color: colors.primaryInk,
  },
  balanceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  balance: {
    fontFamily: fonts.bold,
    fontSize: type.bodyLarge.fontSize,
    color: colors.text,
  },
  depositButton: {
    width: touchTarget,
    height: touchTarget,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primaryFaint,
  },
  divider: {
    height: 1,
    backgroundColor: colors.border,
    marginVertical: spacing.xxs,
  },
  gameList: { gap: 2, paddingTop: spacing.xxs },
  muted: {
    fontFamily: fonts.regular,
    fontSize: type.bodySmall.fontSize,
    color: colors.textMuted,
  },
  messageField: { minHeight: 140 },
  fieldError: {
    fontFamily: fonts.regular,
    lineHeight: type.bodySmall.lineHeight,
    color: colors.danger,
  },
  pressed: { opacity: 0.7 },
  footer: {
    paddingTop: spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
    backgroundColor: colors.surface,
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  footerLabels: { minWidth: 0 },
  footerLabel: {
    fontFamily: fonts.regular,
    fontSize: type.caption.fontSize,
    color: colors.textMuted,
  },
  footerTotal: {
    fontFamily: fonts.bold,
    fontSize: type.title2.fontSize,
    color: colors.primaryInk,
  },
  footerButton: { width: 170, maxWidth: '52%', flexShrink: 0 },
});
