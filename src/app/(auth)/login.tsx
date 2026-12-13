import { useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { ApiError } from '@/api/client';
import { AuthShell } from '@/components/auth/AuthShell';
import { GoogleLoginButton } from '@/components/auth/GoogleLoginButton';
import { Button, TextField, type TextFieldHandle, useToast } from '@/components/ui';
import { useContinueAfterSignIn } from '@/features/auth/useContinueAfterSignIn';
import { useAppRouter } from '@/hooks/useAppRouter';
import { apiValidationField } from '@/lib/formValidators';
import { validateEmail, validateLoginPassword } from '@/lib/validators';
import { useAuthStore } from '@/store/auth';
import { colors, fonts, spacing, touchTarget, type } from '@/theme';

export default function LoginScreen() {
  const router = useAppRouter();
  const toast = useToast();
  const signInWithCredentials = useAuthStore(
    (state) => state.signInWithCredentials,
  );
  const continueAfterSignIn = useContinueAfterSignIn();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [emailError, setEmailError] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const passwordRef = useRef<TextFieldHandle>(null);

  const submit = async () => {
    const emailValidation = validateEmail(email);
    const passwordValidation = validateLoginPassword(password);
    setEmailError(emailValidation);
    setPasswordError(passwordValidation);
    setFormError(null);
    if (emailValidation || passwordValidation) return;

    setLoading(true);
    try {
      const user = await signInWithCredentials({
        email: email.trim(),
        password,
      });
      toast.show('ĐĂNG NHẬP THÀNH CÔNG', 'success');
      await continueAfterSignIn(user.id);
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        setPasswordError('Email hoặc mật khẩu không chính xác');
      } else if (
        error instanceof ApiError &&
        (error.code === 'validation_failed' ||
          error.status === 400 ||
          error.status === 422)
      ) {
        const field = apiValidationField(error, ['email', 'password']);
        if (field === 'email') setEmailError(error.message);
        else if (field === 'password') setPasswordError(error.message);
        else setFormError(error.message);
      } else {
        toast.show(
          error instanceof Error ? error.message : 'Không đăng nhập được',
          'error',
        );
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell
      title="Đăng nhập"
      subtitle="Chào mừng bạn quay lại Play Together"
      footer={
        <View style={styles.footer}>
          <View style={styles.links}>
            <Pressable
              style={styles.linkButton}
              accessibilityRole="button"
              accessibilityLabel="Tạo tài khoản mới"
              onPress={() => router.push('/(auth)/register')}
            >
              <Text style={styles.link}>Tạo tài khoản?</Text>
            </Pressable>
            <Pressable
              style={styles.linkButton}
              accessibilityRole="button"
              accessibilityLabel="Quên mật khẩu"
              onPress={() => router.push('/(auth)/forgot-password')}
            >
              <Text style={styles.link}>Quên mật khẩu?</Text>
            </Pressable>
          </View>

          <View style={styles.divider}>
            <View style={styles.line} />
            <Text style={styles.dividerText}>Hoặc</Text>
            <View style={styles.line} />
          </View>

          <GoogleLoginButton />
        </View>
      }
    >
      <TextField
        variant="floating"
        label="Email"
        leftIcon="mail-outline"
        keyboardType="email-address"
        autoCapitalize="none"
        autoComplete="email"
        returnKeyType="next"
        blurOnSubmit={false}
        onSubmitEditing={() => passwordRef.current?.focus()}
        value={email}
        error={emailError}
        onChangeText={(value) => {
          setEmail(value);
          setFormError(null);
          if (emailError) setEmailError(null);
        }}
      />
      <TextField
        variant="floating"
        label="Mật khẩu"
        leftIcon="lock-closed-outline"
        secure
        autoCapitalize="none"
        inputRef={passwordRef}
        returnKeyType="done"
        onSubmitEditing={submit}
        value={password}
        error={passwordError}
        onChangeText={(value) => {
          setPassword(value);
          setFormError(null);
          if (passwordError) setPasswordError(null);
        }}
      />
      {formError ? (
        <Text style={styles.formError} accessibilityRole="alert">
          {formError}
        </Text>
      ) : null}
      <Button
        label="ĐĂNG NHẬP"
        size="lg"
        loading={loading}
        onPress={submit}
        style={styles.submit}
      />
    </AuthShell>
  );
}

const styles = StyleSheet.create({
  submit: { marginTop: spacing.xs },
  formError: { color: colors.danger },
  footer: { gap: spacing.md },
  links: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.xs,
  },
  linkButton: {
    minHeight: touchTarget,
    justifyContent: 'center',
  },
  link: {
    fontFamily: fonts.semibold,
    fontSize: type.bodySmall.fontSize,
    color: colors.primaryAction,
  },
  divider: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  line: {
    flex: 1,
    height: StyleSheet.hairlineWidth,
    backgroundColor: colors.border,
  },
  dividerText: {
    fontFamily: fonts.regular,
    fontSize: type.bodySmall.fontSize,
    color: colors.textMuted,
  },
});
