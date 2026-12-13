import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { ApiError } from '@/api/client';
import { authService } from '@/api/services/auth';
import { AuthShell } from '@/components/auth/AuthShell';
import { PasswordRules } from '@/components/auth/PasswordRules';
import { Button, TextField, useToast } from '@/components/ui';
import { passwordResetDraft } from '@/features/auth/passwordResetDraft';
import { apiValidationField } from '@/lib/formValidators';
import {
  validateConfirmPassword,
  validateStrongPassword,
} from '@/lib/validators';
import { useAppRouter } from '@/hooks/useAppRouter';
import { colors, spacing } from '@/theme';

export default function ChangePasswordScreen() {
  const router = useAppRouter();
  const toast = useToast();
  const draft = passwordResetDraft.get();

  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [confirmError, setConfirmError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  if (!draft) {
    return (
      <AuthShell
        title="Phiên đặt lại đã hết hạn"
        subtitle="Vui lòng xác thực email lại để đổi mật khẩu."
        showBack
      >
        <Button
          label="QUAY LẠI QUÊN MẬT KHẨU"
          size="lg"
          onPress={() => router.replace('/(auth)/forgot-password')}
        />
      </AuthShell>
    );
  }

  const submit = async () => {
    const passwordValidation = validateStrongPassword(password);
    const confirmValidation = validateConfirmPassword(password, confirmPassword);
    setPasswordError(passwordValidation);
    setConfirmError(confirmValidation);
    setFormError(null);
    if (passwordValidation || confirmValidation) return;
    setSubmitting(true);
    try {
      await authService.resetPassword({
        email: draft.email,
        newPassword: password,
        confirmNewPassword: confirmPassword,
        token: draft.token,
      });
      passwordResetDraft.clear();
      toast.show('Đổi mật khẩu thành công', 'success');
      router.replace('/(auth)/login');
    } catch (error) {
      if (
        error instanceof ApiError &&
        error.code !== 'invalid_reset_token' &&
        (error.status === 400 || error.status === 422)
      ) {
        const field = apiValidationField(error, [
          'newPassword',
          'confirmNewPassword',
        ]);
        setFormError(null);
        if (field === 'newPassword') {
          setPasswordError(
            error.message || 'Mật khẩu mới chưa đáp ứng yêu cầu',
          );
        } else if (field === 'confirmNewPassword') {
          setConfirmError('Mật khẩu nhập lại chưa khớp');
        } else {
          setFormError(
            error.message || 'Mật khẩu mới chưa đáp ứng yêu cầu',
          );
        }
      } else {
        toast.show(
          error instanceof ApiError && error.message
            ? error.message
            : 'Đổi mật khẩu thất bại',
          'error',
        );
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthShell
      title="Mật khẩu mới"
      subtitle={draft.email}
      showBack
    >
      <View style={styles.group}>
        <TextField
          variant="floating"
          label="Mật khẩu mới"
          leftIcon="lock-closed-outline"
          secure
          autoCapitalize="none"
          textContentType="newPassword"
          autoComplete="new-password"
          autoFocus
          value={password}
          error={passwordError}
          onChangeText={(value) => {
            setPassword(value);
            setFormError(null);
            if (passwordError) setPasswordError(null);
          }}
        />
        <PasswordRules value={password} />
      </View>

      <TextField
        variant="floating"
        label="Nhập lại mật khẩu"
        leftIcon="lock-closed-outline"
        secure
        autoCapitalize="none"
        textContentType="newPassword"
        autoComplete="new-password"
        returnKeyType="done"
        onSubmitEditing={submit}
        value={confirmPassword}
        error={confirmError}
        onChangeText={(value) => {
          setConfirmPassword(value);
          setFormError(null);
          if (confirmError) setConfirmError(null);
        }}
      />
      {formError ? (
        <Text style={styles.formError} accessibilityRole="alert">
          {formError}
        </Text>
      ) : null}
      <Button
        label="THAY ĐỔI MẬT KHẨU"
        size="lg"
        loading={submitting}
        onPress={submit}
      />
    </AuthShell>
  );
}

const styles = StyleSheet.create({
  group: { gap: spacing.xs },
  formError: { color: colors.danger },
});
