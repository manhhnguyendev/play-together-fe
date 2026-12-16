import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import { FlatList, StyleSheet, Text, View } from 'react-native';
import {
  SafeAreaView,
  useSafeAreaInsets,
} from 'react-native-safe-area-context';
import { ApiError } from '@/api/client';
import { gameService, hobbyService } from '@/api/services/catalog';
import {
  AppBar,
  Button,
  Checkbox,
  EmptyState,
  ErrorView,
  ListSkeleton,
  useToast,
} from '@/components/ui';
import { usePullRefresh } from '@/hooks/usePullRefresh';
import { useResponsive } from '@/hooks/useResponsive';
import { queryKeys } from '@/lib/queryKeys';
import { useAuthStore } from '@/store/auth';
import { colors, control, radius, spacing } from '@/theme';

export default function UpdateHobbiesScreen() {
  const toast = useToast();
  const queryClient = useQueryClient();
  const insets = useSafeAreaInsets();
  const { gutter, contentStyle, columns, type } = useResponsive();
  const user = useAuthStore((state) => state.user);
  const userId = user?.id ?? '';
  const [overrides, setOverrides] = useState<Record<string, boolean>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const gamesQuery = useQuery({
    queryKey: queryKeys.allGames,
    queryFn: async () => (await gameService.getAll()).content,
  });

  const hobbiesQuery = useQuery({
    queryKey: queryKeys.hobbies(userId),
    enabled: Boolean(userId),
    queryFn: async () => (await hobbyService.getOfUser(userId)).content,
  });
  const refreshControl = usePullRefresh(hobbiesQuery);


  const games = useMemo(() => gamesQuery.data ?? [], [gamesQuery.data]);
  const hobbies = useMemo(() => hobbiesQuery.data ?? [], [hobbiesQuery.data]);

  const selected = useMemo(() => {
    const hobbyNames = new Set(
      hobbies.flatMap((hobby) =>
        [hobby.game?.name, hobby.game?.displayName, hobby.game?.otherName].filter(
          (value): value is string => Boolean(value),
        ),
      ),
    );
    const next: Record<string, boolean> = {};
    games.forEach((game) => {
      const matchesHobby = [game.name, game.displayName, game.otherName].some(
        (name) => name && hobbyNames.has(name),
      );
      next[game.id] = overrides[game.id] ?? matchesHobby;
    });
    return next;
  }, [games, hobbies, overrides]);

  const selectedIds = useMemo(
    () => games.filter((game) => selected[game.id]).map((game) => game.id),
    [games, selected],
  );

  const submit = async () => {
    if (submitting) return;

    setSubmitError(null);
    setSubmitting(true);
    try {
      if (hobbies.length > 0) {
        await hobbyService.remove(
          hobbies.map((hobby) => ({ hobbyId: hobby.id })),
        );
      }
      await hobbyService.create(
        selectedIds.map((gameId) => ({ gameId })),
      );
      await queryClient.invalidateQueries({
        queryKey: queryKeys.hobbies(userId),
      });
      setOverrides({});
      toast.show('Cập nhật thành công', 'success');
    } catch (error) {
      if (
        error instanceof ApiError &&
        (error.status === 400 ||
          error.status === 409 ||
          error.status === 422)
      ) {
        setSubmitError(
          error.message || 'Danh sách sở thích chưa hợp lệ, vui lòng chọn lại.',
        );
      } else {
        toast.show('Cập nhật thất bại', 'error');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const loading = gamesQuery.isLoading || hobbiesQuery.isLoading;

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'left', 'right']}>
      <AppBar title="Sở thích trên hồ sơ" />
      {loading ? (
        <ListSkeleton rows={4} />
      ) : gamesQuery.isError || hobbiesQuery.isError ? (
        <ErrorView
          error={gamesQuery.error ?? hobbiesQuery.error}
          onRetry={() => {
            void gamesQuery.refetch();
            void hobbiesQuery.refetch();
          }}
        />
      ) : (
        <>
          <FlatList
            style={contentStyle}
            data={games}
            keyExtractor={(item) => item.id}
            refreshControl={refreshControl}
            numColumns={columns(240, spacing.sm)}
            contentContainerStyle={[
              styles.list,
              { paddingHorizontal: gutter, gap: spacing.sm },
            ]}
            showsVerticalScrollIndicator={false}
            ListHeaderComponent={
              <View style={styles.headerBlock}>
                <Text style={[styles.heading, type.title3]}>
                  Sở thích trên hồ sơ
                </Text>
                <Text style={[styles.description, type.bodySmall]}>
                  Những game này hiển thị trong hồ sơ và giúp gợi ý người chơi
                  phù hợp. Danh sách riêng với “Game yêu thích” và chỉ lưu khi bạn
                  bấm Cập nhật. Bạn có thể bỏ chọn hết.
                </Text>
                <Text style={[styles.counter, type.caption]}>
                  Đã chọn {selectedIds.length} game
                </Text>
              </View>
            }
            ListEmptyComponent={
              <EmptyState
                icon="game-controller-outline"
                title="Chưa có game nào"
                description="Danh sách game của hệ thống đang trống, nên chưa chọn được sở thích. Thử tải lại sau ít phút."
                actionLabel="Tải lại"
                onAction={() => {
                  void gamesQuery.refetch();
                  void hobbiesQuery.refetch();
                }}
              />
            }
            renderItem={({ item }) => {              const active = Boolean(selected[item.id]);
              const label = item.displayName || item.name;
              return (
                <View style={styles.cell}>
                  <View
                    style={[styles.tile, active && styles.tileActive]}
                  >
                    <Checkbox
                      checked={active}
                      onPress={() => {
                        setSubmitError(null);
                        setOverrides((current) => ({
                          ...current,
                          [item.id]: !selected[item.id],
                        }));
                      }}
                      label={label}
                    />
                  </View>
                </View>
              );
            }}
          />
          <View
            style={[
              styles.footer,
              { paddingBottom: insets.bottom + spacing.sm },
            ]}
          >
            <View style={styles.footerInner}>
              {submitError ? (
                <Text style={styles.fieldError} accessibilityRole="alert">
                  {submitError}
                </Text>
              ) : null}
              <Button
                label="Cập nhật"
                size="lg"
                loading={submitting}
                onPress={() => void submit()}
              />
            </View>
          </View>
        </>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  list: { paddingVertical: spacing.md, paddingBottom: spacing.lg },
  headerBlock: { gap: spacing.xs, marginBottom: spacing.xs },
  heading: {
    color: colors.text,
  },
  description: {
    color: colors.textMuted,
    lineHeight: 20,
  },
  counter: {
    color: colors.primaryAction,
  },
  cell: { flex: 1, minWidth: 0 },
  tile: {
    minHeight: control.buttonSm,
    paddingHorizontal: spacing.sm,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    justifyContent: 'center',
  },
  tileActive: {
    borderColor: colors.primaryBorder,
    backgroundColor: colors.primaryFaint,
  },
  footer: {
    paddingHorizontal: spacing.md,
    paddingTop: spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
    backgroundColor: colors.surface,
  },
  footerInner: { maxWidth: 420, width: '100%', alignSelf: 'center' },
  fieldError: { color: colors.danger },
});
