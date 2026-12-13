import { useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Button, TextField } from '@/components/ui';
import { colors, fonts, radius, spacing, type } from '@/theme';

interface CancelOrderDialogProps {
  visible: boolean;
  title: string;
  placeholder?: string;
  loading?: boolean;
  error?: string | null;
  onChangeText?: (value: string) => void;
  onDismiss: () => void;
  onConfirm: (reason: string) => void;
}

export function CancelOrderDialog({
  visible,
  title,
  placeholder = 'Nhập lý do',
  loading = false,
  error,
  onChangeText,
  onDismiss,
  onConfirm,
}: CancelOrderDialogProps) {
  const [reason, setReason] = useState('');

  const close = () => {
    setReason('');
    onDismiss();
  };

  const confirm = () => {
    const value = reason.trim();
    onConfirm(value);
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={close}
    >
      <KeyboardAvoidingView
        style={styles.backdrop}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Đóng hộp thoại"
          style={StyleSheet.absoluteFill}
          onPress={close}
        />
        <View style={styles.dialog} accessibilityViewIsModal>
          <Text style={styles.title} accessibilityRole="header">
            {title}
          </Text>
          <TextField
            variant="floating"
            label="Lý do"
            value={reason}
            onChangeText={(value) => {
              setReason(value);
              onChangeText?.(value);
            }}
            placeholder={placeholder}
            maxLength={500}
            multiline
            error={error}
          />
          <View style={styles.actions}>
            <Button
              label="Không"
              variant="secondary"
              onPress={close}
              style={styles.action}
              fullWidth={false}
            />
            <Button
              label="Có"
              onPress={confirm}
              loading={loading}
              style={styles.action}
              fullWidth={false}
            />
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: colors.overlay,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.lg,
  },
  dialog: {
    width: '100%',
    maxWidth: 420,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: spacing.lg,
    gap: spacing.md,
  },
  title: {
    fontFamily: fonts.semibold,
    fontSize: type.title3.fontSize,
    color: colors.text,
  },
  actions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: spacing.sm,
  },
  action: { minWidth: 100 },
});
