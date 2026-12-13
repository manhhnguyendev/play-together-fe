import { useQueryClient } from '@tanstack/react-query';
import {
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { GetAllUserModel } from '@/api/types';
import { PlayerDashboard } from '@/components/player/PlayerDashboard';
import { PlayerRail } from '@/components/players/PlayerRail';
import { EmptyState, ErrorView, HomeAppBar } from '@/components/ui';
import {
  PLAYER_LIST_SOURCES,
  type PlayerListSource,
  usePlayerListSource,
} from '@/features/discovery/playerListSources';
import { useAppRouter } from '@/hooks/useAppRouter';
import { useResponsive } from '@/hooks/useResponsive';
import { queryKeys } from '@/lib/queryKeys';
import { useAuthStore } from '@/store/auth';
import { colors, fonts, radius, spacing, type } from '@/theme';

type LoadableList = { isError: boolean; data?: GetAllUserModel[] };

const failedWithNothing = (list: LoadableList): boolean =>
  list.isError && (list.data ?? []).length === 0;

export default function HomeScreen() {
  const router = useAppRouter();
  const queryClient = useQueryClient();
  const { gutter, contentStyle } = useResponsive();
  const user = useAuthStore((state) => state.user);
  const userId = user?.id ?? '';

  const topRatingQuery = usePlayerListSource('top-rating', {
    userId,
    topPlayerIds: [],
  });
  const topPlayerIds = (topRatingQuery.data ?? []).map((player) => player.id);
  const context = { userId, topPlayerIds };
  const canRecommend = Boolean(userId) && topPlayerIds.length === 5;

  const newAccountsQuery = usePlayerListSource('new-accounts', context);
  const sameHobbiesQuery = usePlayerListSource('same-hobbies', context);
  const recentOrdersQuery = usePlayerListSource('recent-orders', context);
  const recommendQuery = usePlayerListSource('recommend', context, {
    enabled: canRecommend,
  });

  const recommendations = recommendQuery.data ?? [];
  const hasRecommendations = recommendations.length > 0;
  const showTopPlayers =
    !canRecommend ||
    (recommendQuery.isFetched && !recommendQuery.isFetching && !hasRecommendations);

  const refreshAll = async () => {
    await Promise.all([
      newAccountsQuery.refetch(),
      sameHobbiesQuery.refetch(),
      topRatingQuery.refetch(),
      recentOrdersQuery.refetch(),
      // A disabled recommendation query has no in-flight request to refresh;
      // calling refetch here would present an unmet prerequisite as a failed load.
      canRecommend ? recommendQuery.refetch() : Promise.resolve(),
      // The player dashboard owns its own queries; pull-to-refresh has to reach
      // them too, otherwise the numbers a player is paid by go stale in plain
      // sight. Their keys are shared with the screens they also feed.
      queryClient.invalidateQueries({ queryKey: queryKeys.playerWork.root }),
      queryClient.invalidateQueries({ queryKey: queryKeys.statistic }),
      queryClient.invalidateQueries({ queryKey: queryKeys.unActiveBalances }),
    ]);
  };

  const refreshing =
    newAccountsQuery.isRefetching ||
    sameHobbiesQuery.isRefetching ||
    topRatingQuery.isRefetching ||
    recentOrdersQuery.isRefetching ||
    (canRecommend && recommendQuery.isRefetching);

  // One shared failure across the discovery rails is a connection or server
  // problem, not an empty catalogue: say it once, loudly, instead of three
  // times in small type. Only when nothing loaded at all — a failed refresh
  // still has the list the user was already reading.
  const discoveryFailed =
    failedWithNothing(newAccountsQuery) &&
    failedWithNothing(sameHobbiesQuery) &&
    failedWithNothing(topRatingQuery) &&
    !hasRecommendations;

  const openList = (source: PlayerListSource) => {
    router.push({ pathname: '/player-list', params: { source } });
  };

  const nothingToShow =
    !discoveryFailed &&
    newAccountsQuery.isFetched &&
    sameHobbiesQuery.isFetched &&
    (newAccountsQuery.data ?? []).length === 0 &&
    (sameHobbiesQuery.data ?? []).length === 0 &&
    !hasRecommendations &&
    (topRatingQuery.data ?? []).length === 0 &&
    (recentOrdersQuery.data ?? []).length === 0;

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'left', 'right']}>
      <HomeAppBar />
      <ScrollView
        contentContainerStyle={[styles.scroll, { paddingHorizontal: gutter }]}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={refreshAll}
            tintColor={colors.primaryAction}
            colors={[colors.primaryAction]}
          />
        }
      >
        <View style={[styles.content, contentStyle]}>
          <View style={styles.hero}>
            <Text style={styles.hello}>Xin chào</Text>
            <Text style={styles.name} numberOfLines={1}>
              {user?.name ?? 'bạn'}
            </Text>
            <Text style={styles.heroText}>
              Tìm người chơi phù hợp và bắt đầu những trận game đáng nhớ.
            </Text>
          </View>

          {user?.isPlayer || user?.hasSkills ? <PlayerDashboard /> : null}

          {hasRecommendations ? (
            <PlayerRail
              title={PLAYER_LIST_SOURCES.recommend.title}
              players={recommendations}
              onSeeAll={() => openList('recommend')}
            />
          ) : null}

          {discoveryFailed ? (
            <ErrorView
              error={newAccountsQuery.error ?? sameHobbiesQuery.error ?? topRatingQuery.error}
              message="Không tải được danh sách người chơi. Kiểm tra kết nối rồi thử lại."
              onRetry={() => void refreshAll()}
            />
          ) : (
            <>
              <PlayerRail
                title={PLAYER_LIST_SOURCES['new-accounts'].title}
                players={newAccountsQuery.data}
                loading={newAccountsQuery.isLoading}
                error={newAccountsQuery.isError}
                onRetry={() => void newAccountsQuery.refetch()}
                onSeeAll={() => openList('new-accounts')}
              />

              {showTopPlayers ? (
                <PlayerRail
                  title={PLAYER_LIST_SOURCES['top-rating'].title}
                  players={topRatingQuery.data}
                  loading={topRatingQuery.isLoading}
                  error={topRatingQuery.isError}
                  onRetry={() => void topRatingQuery.refetch()}
                  onSeeAll={() => openList('top-rating')}
                />
              ) : null}

              <PlayerRail
                title={PLAYER_LIST_SOURCES['same-hobbies'].title}
                players={sameHobbiesQuery.data}
                loading={sameHobbiesQuery.isLoading}
                error={sameHobbiesQuery.isError}
                onRetry={() => void sameHobbiesQuery.refetch()}
                onSeeAll={() => openList('same-hobbies')}
              />
            </>
          )}

          {(recentOrdersQuery.data ?? []).length > 0 ? (
            <PlayerRail
              title={PLAYER_LIST_SOURCES['recent-orders'].title}
              players={recentOrdersQuery.data}
              onSeeAll={() => openList('recent-orders')}
            />
          ) : null}

          {nothingToShow ? (
            <EmptyState
              icon="people-outline"
              title="Chưa có người chơi nào"
              description="Hãy quay lại sau hoặc thử tìm kiếm người chơi theo tựa game bạn thích."
              actionLabel="Tìm người chơi"
              onAction={() => router.push('/search')}
            />
          ) : null}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  scroll: { paddingVertical: spacing.md, paddingBottom: spacing.xxl },
  content: { gap: spacing.lg },
  hero: {
    backgroundColor: colors.primaryFaint,
    borderWidth: 1,
    borderColor: colors.primaryBorder,
    borderRadius: radius.lg,
    padding: spacing.lg,
  },
  hello: {
    fontFamily: fonts.medium,
    fontSize: type.bodySmall.fontSize,
    color: colors.primaryAction,
  },
  name: {
    fontFamily: fonts.bold,
    fontSize: type.title1.fontSize,
    lineHeight: type.title1.lineHeight,
    color: colors.text,
    marginTop: 2,
  },
  heroText: {
    fontFamily: fonts.regular,
    fontSize: type.bodySmall.fontSize,
    lineHeight: type.bodySmall.lineHeight,
    color: colors.textSecondary,
    marginTop: spacing.xs,
  },
});
