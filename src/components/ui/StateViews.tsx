import { Ionicons } from '@expo/vector-icons';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { errorReason } from '@/lib/errorText';
import { colors, fonts, radius, spacing, touchTarget, type } from '@/theme';
import { Button } from './Button';

export function LoadingView({ label = 'Đang tải...' }: { label?: string }) {
  return (
    <View style={styles.center} accessibilityRole="progressbar" accessibilityLabel={label}>
      <ActivityIndicator color={colors.primaryAction} size="large" />
      <Text style={styles.label}>{label}</Text>
    </View>
  );
}

/**
 * The failure of the data the screen is about.
 *
 * Priority is the server reason first, then `message`. `ApiError` carries Vietnamese already — every
 * code the API can answer with is keyed in `lib/errorMessages.ts` — so a screen that knows the request
 * failed should let the API say *why*, and use `message` as the fallback for the case where it does not.
 * "Không thể tải dữ liệu." is the last resort and tells the user nothing they can act on.
 *
 * `onRetry` must be a refetch that can actually succeed. A query kept `enabled: false` by a missing
 * route parameter would answer a retry with the same empty cache, so such a screen passes no handler.
 */
export function ErrorView({
  message,
  error,
  onRetry,
}: {
  message?: string;
  error?: unknown;
  onRetry?: () => void;
}) {
  return (
    <View style={styles.center} accessibilityRole="alert">
      <View style={styles.iconWrap}>
        <Ionicons
          name="cloud-offline-outline"
          size={30}
          color={colors.danger}
        />
      </View>
      <Text style={styles.message}>
        {errorReason(error) ?? message ?? 'Không thể tải dữ liệu.'}
      </Text>
      {onRetry ? (
        <Button
          label="Thử lại"
          onPress={onRetry}
          variant="outline"
          size="sm"
          fullWidth={false}
        />
      ) : null}
    </View>
  );
}

/**
 * Footer for a paged list. A failed page is a row, never a full-screen error: the reader still has the
 * records already fetched, and replacing them with an error is how a network blip destroys the list.
 */
export function ListFooter({
  loading,
  end,
  error,
  onRetry,
}: {
  loading: boolean;
  end?: boolean;
  error?: unknown;
  onRetry?: () => void;
}) {
  const reason = errorReason(error);

  if (loading) {
    return (
      <View style={styles.footer} accessibilityRole="progressbar">
        <ActivityIndicator color={colors.primaryAction} size="small" />
        <Text style={styles.footerText}>Đang tải…</Text>
      </View>
    );
  }

  if (error) {
    return (
      <View style={styles.footer}>
        <Text style={[styles.footerText, styles.footerDanger]}>
          {reason ?? 'Không tải thêm được mục mới.'}
        </Text>
        {onRetry ? (
          <Button label="Thử lại" onPress={onRetry} variant="outline" size="sm" fullWidth={false} />
        ) : null}
      </View>
    );
  }

  if (end) {
    return (
      <View style={styles.footer}>
        <Text style={styles.footerText}>Hết danh sách.</Text>
      </View>
    );
  }

  return null;
}

/**
 * A failure that belongs to one block inside a screen that otherwise loaded.
 *
 * A card that swallows its error and prints an empty list is worse than no card at all: "Chưa cập nhật
 * kỹ năng" reads as the player having no skills, and every day showing "—" reads as nobody being
 * online — both are statements about the world that the app did not actually establish, and the second
 * one silently blocks bookings.
 */
export function InlineError({
  error,
  message,
  onRetry,
}: {
  error?: unknown;
  message?: string;
  onRetry?: () => void;
}) {
  return (
    <View style={styles.inline} accessibilityRole="alert">
      <Ionicons name="alert-circle-outline" size={16} color={colors.danger} />
      <Text style={styles.inlineText}>
        {errorReason(error) ?? message ?? 'Không tải được phần này.'}
      </Text>
      {onRetry ? (
        <Pressable
          onPress={onRetry}
          accessibilityRole="button"
          accessibilityLabel="Thử lại"
          style={styles.inlineRetryButton}
        >
          <Text style={styles.inlineRetry}>Thử lại</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.md,
    padding: spacing.xl,
  },
  iconWrap: {
    width: 64,
    height: 64,
    borderRadius: radius.pill,
    backgroundColor: colors.dangerSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: {
    fontFamily: fonts.medium,
    fontSize: type.bodySmall.fontSize,
    lineHeight: type.bodySmall.lineHeight,
    color: colors.textMuted,
    marginTop: spacing.xs,
  },
  message: {
    fontFamily: fonts.regular,
    fontSize: type.body.fontSize,
    lineHeight: type.body.lineHeight,
    color: colors.textMuted,
    textAlign: 'center',
    maxWidth: 320,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.lg,
    paddingHorizontal: spacing.xl,
  },
  footerText: {
    fontFamily: fonts.regular,
    fontSize: type.bodySmall.fontSize,
    lineHeight: type.bodySmall.lineHeight,
    color: colors.textMuted,
    flexShrink: 1,
    textAlign: 'center',
  },
  footerDanger: {
    color: colors.danger,
  },
  inline: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: spacing.xs,
    paddingVertical: spacing.xs,
  },
  inlineText: {
    flexShrink: 1,
    fontFamily: fonts.regular,
    fontSize: type.bodySmall.fontSize,
    lineHeight: type.bodySmall.lineHeight,
    color: colors.danger,
  },
  inlineRetryButton: {
    minHeight: touchTarget,
    justifyContent: 'center',
  },
  inlineRetry: {
    fontFamily: fonts.semibold,
    fontSize: type.bodySmall.fontSize,
    lineHeight: type.bodySmall.lineHeight,
    color: colors.primaryAction,
  },
});
