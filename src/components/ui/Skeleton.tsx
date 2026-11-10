import { useEffect, useState } from 'react';
import { LinearGradient } from 'expo-linear-gradient';
import { Animated, Easing, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { colors, radius, spacing } from '@/theme';

interface SkeletonProps {
  width?: number | `${number}%`;
  height?: number;
  radius?: number;
  style?: StyleProp<ViewStyle>;
}

export function Skeleton({
  width = '100%',
  height = 14,
  radius: r = radius.sm,
  style,
}: SkeletonProps) {
  const [sweep] = useState(() => new Animated.Value(0));

  useEffect(() => {
    const loop = Animated.loop(
      Animated.timing(sweep, {
        toValue: 1,
        duration: 1100,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      }),
    );
    loop.start();
    return () => loop.stop();
  }, [sweep]);

  return (
    <View
      importantForAccessibility="no-hide-descendants"
      style={[styles.base, { width, height, borderRadius: r }, style]}
    >
      <Animated.View
        style={[
          styles.sweep,
          {
            transform: [
              {
                translateX: sweep.interpolate({
                  inputRange: [0, 1],
                  outputRange: ['-120%', '320%'],
                }),
              },
            ],
          },
        ]}
      >
        <LinearGradient
          colors={['transparent', colors.shimmer, 'transparent']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          style={StyleSheet.absoluteFill}
        />
      </Animated.View>
    </View>
  );
}

/**
 * The shape a list of rows will take when it arrives: an avatar, a line of name-length text and a
 * shorter line under it. `avatar={false}` matches lists without pictures (notifications, transactions).
 */
export function ListSkeleton({
  rows = 5,
  avatar = true,
  style,
}: {
  rows?: number;
  avatar?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View style={[styles.list, style]} accessibilityRole="progressbar" accessibilityLabel="Đang tải danh sách">
      {Array.from({ length: rows }, (_, index) => (
        <View key={index} style={styles.row}>
          {avatar ? <Skeleton width={44} height={44} radius={radius.pill} /> : null}
          <View style={styles.column}>
            <Skeleton width="62%" height={15} />
            <Skeleton width="38%" height={13} />
          </View>
        </View>
      ))}
    </View>
  );
}

/**
 * The shape of a detail screen: one hero card, then two stacked cards. Used where the payload is a
 * single object (an order, a profile, a charity) rather than a list.
 */
export function DetailSkeleton({ style }: { style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[styles.list, style]} accessibilityRole="progressbar" accessibilityLabel="Đang tải nội dung">
      <Skeleton height={96} radius={radius.lg} />
      <Skeleton height={72} radius={radius.md} />
      <View style={styles.row}>
        <View style={styles.column}>
          <Skeleton height={15} width="70%" />
          <Skeleton height={13} width="45%" />
        </View>
        <Skeleton height={15} width={64} />
      </View>
      <Skeleton height={72} radius={radius.md} />
    </View>
  );
}

const styles = StyleSheet.create({
  base: {
    backgroundColor: colors.border,
    overflow: 'hidden',
  },
  sweep: { position: 'absolute', top: 0, bottom: 0, width: '45%' },
  list: { gap: spacing.md, paddingVertical: spacing.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  column: { flex: 1, gap: spacing.xs },
});
