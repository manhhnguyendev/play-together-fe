import { Ionicons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { gameService } from '@/api/services/catalog';
import { AppBar, Button, Checkbox, ListSkeleton } from '@/components/ui';
import {
  DEFAULT_FILTERS,
  useDiscoveryFilter,
  type DiscoveryFilters,
} from '@/features/discovery/filterStore';
import { useAppRouter } from '@/hooks/useAppRouter';
import { formatNumber, parseAmount } from '@/lib/format';
import { queryKeys } from '@/lib/queryKeys';
import { useResponsive } from '@/hooks/useResponsive';
import { colors, control, fonts, radius, spacing, touchTarget, type } from '@/theme';

const SORT_OPTIONS = [
  { value: 1, label: 'Sở thích', icon: 'heart' },
  { value: 2, label: 'Đánh giá', icon: 'star' },
  { value: 3, label: 'Giá tiền', icon: 'cash' },
  { value: 4, label: 'Từ A-Z', icon: 'text' },
] as const;

const STATUS_OPTIONS = [
  { value: 0, label: 'Tất cả' },
  { value: 1, label: 'Đang online' },
  { value: 2, label: 'Đang thương lượng' },
  { value: 3, label: 'Đang được thuê' },
  { value: 4, label: 'Đang offline' },
] as const;

const PRICE_PRESETS = [
  { label: '10k - 100k', start: 10000, end: 100000 },
  { label: '100k - 300k', start: 100000, end: 300000 },
  { label: '300k - 1tr', start: 300000, end: 1000000 },
  { label: '1tr - 5tr', start: 1000000, end: 5000000 },
];

const MAX_PRICE = 5000000;

const INITIALS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');

export default function FilterScreen() {
  const router = useAppRouter();
  const applyFilters = useDiscoveryFilter((state) => state.apply);
  const storedFilters = useDiscoveryFilter((state) => state.filters);
  const { gutter, contentStyle, itemWidth } = useResponsive();

  const [draft, setDraft] = useState<DiscoveryFilters>(storedFilters);
  const [startPriceText, setStartPriceText] = useState(
    String(storedFilters.startPrice),
  );
  const [endPriceText, setEndPriceText] = useState(
    String(storedFilters.endPrice),
  );

  const gamesQuery = useQuery({
    queryKey: queryKeys.allGames,
    queryFn: async () => (await gameService.getAll()).content,
    staleTime: 10 * 60_000,
  });

  const toggleGame = (gameId: string) => {
    setDraft((current) => ({
      ...current,
      gameIds: current.gameIds.includes(gameId)
        ? current.gameIds.filter((id) => id !== gameId)
        : [...current.gameIds, gameId],
    }));
  };

  const applyPreset = (start: number, end: number) => {
    setStartPriceText(String(start));
    setEndPriceText(String(end));
  };

  const reset = () => {
    setDraft(DEFAULT_FILTERS);
    setStartPriceText(String(DEFAULT_FILTERS.startPrice));
    setEndPriceText(String(DEFAULT_FILTERS.endPrice));
  };

  const apply = () => {
    let start = Math.min(parseAmount(startPriceText), MAX_PRICE);
    let end = Math.min(parseAmount(endPriceText), MAX_PRICE);
    if (start > end) [start, end] = [end, start];
    applyFilters({
      ...draft,
      startPrice: start,
      endPrice: end,
      applied: true,
    });
    router.back();
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'left', 'right']}>
      <AppBar title="Bộ lọc" />

      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={[styles.scroll, { paddingHorizontal: gutter }, contentStyle]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <SectionLabel>Lọc theo</SectionLabel>
          <View
            style={styles.group}
            accessibilityRole="radiogroup"
            accessibilityLabel="Cách sắp xếp người chơi"
          >
            {SORT_OPTIONS.map((option) => (
              <RadioRow
                key={option.value}
                label={option.label}
                icon={option.icon}
                selected={draft.sortOrder === option.value}
                onPress={() =>
                  setDraft((current) => ({
                    ...current,
                    sortOrder:
                      current.sortOrder === option.value ? 0 : option.value,
                  }))
                }
              />
            ))}
          </View>

          <Divider />

          <SectionLabel>Tùy chọn giới tính</SectionLabel>
          <View style={styles.checkboxRow}>
            <View style={styles.checkboxItem}>
              <Checkbox
                checked={draft.isMale}
                label="Nam"
                onPress={() =>
                  setDraft((current) => ({
                    ...current,
                    isMale: !current.isMale,
                  }))
                }
              />
            </View>
            <View style={styles.checkboxItem}>
              <Checkbox
                checked={draft.isFemale}
                label="Nữ"
                onPress={() =>
                  setDraft((current) => ({
                    ...current,
                    isFemale: !current.isFemale,
                  }))
                }
              />
            </View>
          </View>

          <Divider />

          <SectionLabel>Chữ cái đầu của tên</SectionLabel>
          <View style={styles.letterGrid}>
            {INITIALS.map((letter) => {
              const selected = draft.initial === letter;
              return (
                <Pressable
                  key={letter}
                  accessibilityRole="button"
                  accessibilityLabel={`Chữ cái ${letter}`}
                  accessibilityState={{ selected }}
                  aria-pressed={selected}
                  onPress={() =>
                    setDraft((current) => ({
                      ...current,
                      initial: current.initial === letter ? '' : letter,
                    }))
                  }
                  style={({ pressed }) => [
                    styles.letterChip,
                    selected && styles.letterChipActive,
                    pressed && { opacity: 0.7 },
                  ]}
                >
                  <Text
                    style={[
                      styles.letterText,
                      selected && styles.letterTextActive,
                    ]}
                  >
                    {letter}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <Divider />

          <SectionLabel>Tùy chọn giá thuê mỗi giờ</SectionLabel>
          <View style={styles.priceRow}>
            <View style={styles.priceField}>
              <Text style={styles.priceLabel}>Từ</Text>
              <TextInput
                accessibilityLabel="Giá thuê từ"
                value={startPriceText}
                onChangeText={setStartPriceText}
                keyboardType="number-pad"
                placeholder="10000"
                placeholderTextColor={colors.textFaint}
                style={styles.priceInput}
              />
              <Text style={styles.priceUnit}>đ</Text>
            </View>
            <Text style={styles.priceDash}>—</Text>
            <View style={styles.priceField}>
              <Text style={styles.priceLabel}>Đến</Text>
              <TextInput
                accessibilityLabel="Giá thuê đến"
                value={endPriceText}
                onChangeText={setEndPriceText}
                keyboardType="number-pad"
                placeholder="5000000"
                placeholderTextColor={colors.textFaint}
                style={styles.priceInput}
              />
              <Text style={styles.priceUnit}>đ</Text>
            </View>
          </View>
          <Text style={styles.priceHint}>
            {formatNumber(parseAmount(startPriceText))}đ -{' '}
            {formatNumber(parseAmount(endPriceText))}đ
          </Text>
          <View style={styles.presets}>
            {PRICE_PRESETS.map((preset) => (
              <Pressable
                key={preset.label}
                accessibilityRole="button"
                accessibilityLabel={`Giá từ ${preset.label.replace(' - ', ' đến ')}`}
                onPress={() => applyPreset(preset.start, preset.end)}
                style={({ pressed }) => [
                  styles.preset,
                  pressed && { opacity: 0.7 },
                ]}
              >
                <Text style={styles.presetText}>{preset.label}</Text>
              </Pressable>
            ))}
          </View>

          <Divider />

          <SectionLabel>Tùy chọn trạng thái của người chơi</SectionLabel>
          <View
            style={styles.group}
            accessibilityRole="radiogroup"
            accessibilityLabel="Trạng thái của người chơi"
          >
            {STATUS_OPTIONS.map((option) => (
              <RadioRow
                key={option.value}
                label={option.label}
                selected={draft.statusOrder === option.value}
                onPress={() =>
                  setDraft((current) => ({
                    ...current,
                    statusOrder: option.value,
                  }))
                }
              />
            ))}
          </View>

          <Divider />

          <SectionLabel>Chọn các tựa game bạn muốn tìm</SectionLabel>
          {gamesQuery.isLoading ? (
            <ListSkeleton rows={4} avatar={false} />
          ) : gamesQuery.isError && (gamesQuery.data ?? []).length === 0 ? (
            <View style={styles.gamesError}>
              <Text style={styles.gamesErrorText}>
                Không tải được danh sách game. Bạn vẫn có thể áp dụng các bộ lọc
                khác.
              </Text>
              <Button
                label="Thử lại"
                variant="outline"
                size="sm"
                fullWidth={false}
                onPress={() => void gamesQuery.refetch()}
              />
            </View>
          ) : (gamesQuery.data ?? []).length === 0 ? (
            <Text style={styles.gamesEmptyText}>
              Hệ thống chưa có game nào để lọc. Bạn vẫn dùng được các bộ lọc còn
              lại.
            </Text>
          ) : (
            <View style={styles.gamesGrid}>
              {(gamesQuery.data ?? []).map((game) => (
                <View key={game.id} style={{ width: itemWidth(168, spacing.xs) }}>
                  <Checkbox
                    checked={draft.gameIds.includes(game.id)}
                    label={game.displayName || game.name || game.otherName}
                    onPress={() => toggleGame(game.id)}
                  />
                </View>
              ))}
            </View>
          )}
        </ScrollView>

        <View style={styles.footer}>
          <View style={[styles.footerRow, { paddingHorizontal: gutter }, contentStyle]}>
            <View style={styles.footerButton}>
              <Button label="Đặt lại" variant="outline" onPress={reset} />
            </View>
            <View style={styles.footerButton}>
              <Button label="Áp dụng" onPress={apply} />
            </View>
          </View>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function SectionLabel({ children }: { children: string }) {
  return <Text style={styles.sectionLabel}>{children}</Text>;
}

function Divider() {
  return <View style={styles.divider} />;
}

function RadioRow({
  label,
  icon,
  selected,
  onPress,
}: {
  label: string;
  icon?: (typeof SORT_OPTIONS)[number]['icon'];
  selected: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityLabel={label}
      accessibilityState={{ checked: selected }}
      aria-checked={selected}
      style={({ pressed }) => [styles.radioRow, pressed && { opacity: 0.7 }]}
    >
      <View style={styles.radioLabelWrap}>
        {icon ? (
          <Ionicons
            name={icon}
            size={16}
            color={selected ? colors.primaryAction : colors.textMuted}
          />
        ) : null}
        <Text
          style={[styles.radioLabel, selected && styles.radioLabelActive]}
          numberOfLines={1}
        >
          {label}
        </Text>
      </View>
      <View style={[styles.radioOuter, selected && styles.radioOuterActive]}>
        {selected ? <View style={styles.radioInner} /> : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  flex: { flex: 1 },
  scroll: {
    paddingTop: spacing.md,
    paddingBottom: spacing.xxxl,
    gap: spacing.sm,
  },
  sectionLabel: {
    fontFamily: fonts.semibold,
    fontSize: type.body.fontSize,
    color: colors.text,
    marginTop: spacing.xs,
  },
  group: { gap: 2 },
  radioRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    minHeight: touchTarget,
  },
  radioLabelWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    flex: 1,
    minWidth: 0,
  },
  radioLabel: {
    fontFamily: fonts.regular,
    fontSize: type.body.fontSize,
    color: colors.text,
  },
  radioLabelActive: { fontFamily: fonts.semibold, color: colors.primaryAction },
  radioOuter: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1.5,
    borderColor: colors.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioOuterActive: { borderColor: colors.primaryAction },
  radioInner: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: colors.primaryAction,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: colors.border,
    marginVertical: spacing.sm,
  },
  checkboxRow: {
    flexDirection: 'row',
    gap: spacing.lg,
    paddingVertical: spacing.xs,
  },
  checkboxItem: { flex: 1 },
  letterGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    paddingVertical: spacing.xs,
  },
  letterChip: {
    width: touchTarget,
    height: touchTarget,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
  },
  letterChipActive: {
    borderColor: colors.primaryAction,
    backgroundColor: colors.primaryFaint,
  },
  letterText: {
    fontFamily: fonts.medium,
    fontSize: type.bodySmall.fontSize,
    color: colors.textSecondary,
  },
  letterTextActive: {
    fontFamily: fonts.bold,
    color: colors.primaryAction,
  },
  priceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
  priceField: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.sm,
    height: control.inputHeight,
    backgroundColor: colors.surface,
  },
  priceLabel: {
    fontFamily: fonts.medium,
    fontSize: type.caption.fontSize,
    color: colors.textMuted,
  },
  priceInput: {
    flex: 1,
    minWidth: 0,
    height: '100%',
    fontFamily: fonts.regular,
    fontSize: type.body.fontSize,
    color: colors.text,
    paddingVertical: 0,
  },
  priceUnit: {
    fontFamily: fonts.regular,
    fontSize: type.caption.fontSize,
    color: colors.textMuted,
  },
  priceDash: {
    fontFamily: fonts.regular,
    fontSize: type.bodySmall.fontSize,
    color: colors.textFaint,
  },
  priceHint: {
    fontFamily: fonts.semibold,
    fontSize: type.bodySmall.fontSize,
    color: colors.primaryAction,
    marginTop: spacing.xs,
  },
  presets: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
    marginTop: spacing.xs,
  },
  preset: {
    paddingHorizontal: spacing.md,
    minHeight: touchTarget,
    justifyContent: 'center',
    borderRadius: radius.pill,
    backgroundColor: colors.primaryFaint,
    borderWidth: 1,
    borderColor: colors.primaryBorder,
  },
  presetText: {
    fontFamily: fonts.medium,
    fontSize: type.caption.fontSize,
    color: colors.primaryInk,
  },
  gamesGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  gamesError: { gap: spacing.sm },
  gamesErrorText: {
    fontFamily: fonts.regular,
    fontSize: type.bodySmall.fontSize,
    lineHeight: type.bodySmall.lineHeight,
    color: colors.textMuted,
  },
  gamesEmptyText: {
    fontFamily: fonts.regular,
    fontSize: type.bodySmall.fontSize,
    lineHeight: type.bodySmall.lineHeight,
    color: colors.textMuted,
    paddingVertical: spacing.sm,
  },
  footer: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
    backgroundColor: colors.surface,
  },
  footerRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    padding: spacing.md,
  },
  footerButton: { flex: 1, maxWidth: 320 },
});
