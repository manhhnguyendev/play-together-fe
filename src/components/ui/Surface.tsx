import type { ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { colors, radius, shadow, spacing, type RadiusName } from '@/theme';

interface SurfaceProps {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  /** Sunken layer inside another surface (inputs wells, inset groups). */
  muted?: boolean;
  /** Drop the default padding when the child manages its own (tables, lists, media). */
  padless?: boolean;
  radius?: RadiusName;
}

/**
 * The contract card: one luminance step above the canvas, separated by a hairline border and a
 * whisper of shadow — never by a heavy drop shadow. Screens compose these instead of painting
 * their own white rounded Views.
 */
export function Surface({
  children,
  style,
  muted = false,
  padless = false,
  radius: corner = 'md',
}: SurfaceProps) {
  return (
    <View
      style={[
        styles.base,
        {
          borderRadius: radius[corner],
          backgroundColor: muted ? colors.surfaceMuted : colors.surface,
        },
        padless && styles.padless,
        style,
      ]}
    >
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  base: {
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    ...shadow.card,
  },
  padless: { padding: 0 },
});
