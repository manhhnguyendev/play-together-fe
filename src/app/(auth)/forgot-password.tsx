import { useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { ApiError } from '@/api/client';
import { authService } from '@/api/services/auth';
import { AuthShell } from '@/components/auth/AuthShell';
import { FieldAction } from '@/components/auth/FieldAction';
import { Button, TextField, type TextFieldHandle, useToast } from '@/components/ui';
import { useAppRouter } from '@/hooks/useAppRouter';
import { useOtpCooldown } from '@/hooks/useOtpCooldown';
import { errorReason } from '@/lib/errorText';
import { passwordResetDraft } from '@/features/auth/passwordResetDraft';
import {
  isSixDigitOtp,
  messages,
  OTP_LENGTH,
  validateEmail,
} from '@/lib/validators';
import { colors, fonts, spacing, touchTarget, type } from '@/theme';

export default function ForgotPasswordScreen() {
  const router = useAppRouter();
  const toast = useToast();

  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [emailError, setEmailError] = useState<string | null>(null);
  const [otpError, setOtpError] = useState<string | null>(null);
  const [otpSent, setOtpSent] = useState(false);
  const [verified, setVerified] = useState(false);
  const [resetToken, setResetToken] = useState<string | null>(null);
  const [sendingOtp, setSendingOtp] = useState(false);
  const [verifying, setVerifying] = useState(false);

  const otpRef = useRef<TextFieldHandle>(null);
  const cooldown = useOtpCooldown();

  const requestOtp = async () => {
    const emailValidation = validateEmail(email);
    setEmailError(emailValidation);
    if (emailValidation || sendingOtp) return;
    if (cooldown.waiting) {
      otpRef.current?.focus();
      return;
    }

    setSendingOtp(true);
    try {
      const result = await authService.requestOtp(
        email.trim(),
        'PASSWORD_RESET',
      );
      setOtpSent(true);
      setVerified(false);
      setResetToken(null);
      setOtp('');
      cooldown.start();
      otpRef.current?.focus();
      if (result.devCode) {
        toast.show(`Môi trường DEV - mã OTP: ${result.devCode}`, 'info');
      } else {
        toast.show('Đã gửi mã OTP tới email của bạn', 'success');
      }
    } catch (error) {
      const reason = errorReason(error);
      const isEmailError =
        error instanceof ApiError && [400, 409, 422].includes(error.status ?? 0);
      if (isEmailError && reason) {
        setEmailError(reason);
      } else {
        toast.show(reason ?? 'Không gửi được mã OTP', 'error');
      }
    } finally {
      setSendingOtp(false);
    }
  };

  const verify = async (code: string) => {
    if (!otpSent) {
      setOtpError('Vui lòng lấy mã OTP trước');
      return;
    }
    if (!isSixDigitOtp(code)) {
      setOtpError(messages.otpNull);
      return;
    }

    setVerifying(true);
    try {
      const result = await authService.verifyOtp(
        email.trim(),
        'PASSWORD_RESET',
        code,
      );
      setOtpError(null);
      setResetToken(result.resetToken ?? null);
      setVerified(true);
      toast.show('Xác thực thành công', 'success');
    } catch (error) {
      const reason =
        errorReason(error) ??
        (error instanceof Error ? error.message : 'Mã OTP không chính xác');
      const isServerError =
        error instanceof ApiError && (!error.status || error.status >= 500);
      if (isServerError) {
        toast.show(reason, 'error');
      } else {
        setOtpError(reason);
      }
    } finally {
      setVerifying(false);
    }
  };

  const onOtpChange = (raw: string) => {
    const next = raw.replace(/[^0-9]/g, '').slice(0, OTP_LENGTH);
    setOtp(next);
    setVerified(false);
    setResetToken(null);
    setOtpError(null);
    if (next.length === OTP_LENGTH && otpSent) void verify(next);
  };

  const submit = () => {
    const emailValidation = validateEmail(email);
    const otpValidation = isSixDigitOtp(otp) ? null : messages.otpNull;
    const verificationValidation =
      verified && resetToken
        ? otpValidation
        : otpValidation ?? 'Vui lòng xác thực email trước khi tiếp tục';
    setEmailError(emailValidation);
    setOtpError(verificationValidation);

    if (!verified || !resetToken || emailValidation || verificationValidation) {
      return;
    }

    passwordResetDraft.set({ email: email.trim(), token: resetToken });
    router.push('/(auth)/change-password');
  };

  return (
    <AuthShell
      title="Quên mật khẩu"
      subtitle="Xác thực email để tạo mật khẩu mới"
      showBack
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
        onSubmitEditing={() => otpRef.current?.focus()}
        value={email}
        error={emailError}
        onChangeText={(value) => {
          setEmail(value);
          setOtpSent(false);
          setVerified(false);
          setResetToken(null);
          if (emailError) setEmailError(null);
        }}
        trailing={
          <FieldAction
            label={otpSent ? (cooldown.waiting ? `Chờ ${cooldown.remaining}s` : 'Gửi lại') : 'Gửi mã'}
            onPress={requestOtp}
            loading={sendingOtp}
          />
        }
      />

      <View style={styles.otpBlock}>
        <TextField
          variant="floating"
          label="Mã OTP"
          leftIcon="keypad-outline"
          keyboardType="number-pad"
          maxLength={OTP_LENGTH}
          textContentType="oneTimeCode"
          autoComplete="sms-otp"
          returnKeyType="done"
          inputRef={otpRef}
          value={otp}
          error={otpError}
          onChangeText={onOtpChange}
          trailing={
            verified ? (
              <Text style={styles.verifiedAction}>Đã xác thực</Text>
            ) : (
              <FieldAction
                label="Xác thực"
                onPress={() => verify(otp)}
                loading={verifying}
              />
            )
          }
        />

        {otpSent ? (
          cooldown.waiting ? (
            <Text style={styles.cooldown}>
              Gửi lại mã sau {cooldown.remaining}s
            </Text>
          ) : (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Gửi lại mã OTP"
              onPress={requestOtp}
              style={styles.resendButton}
            >
              <Text style={styles.resendLink}>Chưa nhận được? Gửi lại mã</Text>
            </Pressable>
          )
        ) : null}
      </View>

      <Button label="TIẾP TỤC" size="lg" onPress={submit} />

      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Quay lại đăng nhập"
        onPress={() => router.replace('/(auth)/login')}
        style={styles.loginButton}
      >
        <Text style={styles.loginLink}>
          Bạn đã có tài khoản? Quay lại đăng nhập
        </Text>
      </Pressable>
    </AuthShell>
  );
}

const styles = StyleSheet.create({
  otpBlock: { gap: spacing.xxs + 2 },
  cooldown: {
    fontFamily: fonts.medium,
    fontSize: type.caption.fontSize,
    lineHeight: type.caption.lineHeight,
    color: colors.textMuted,
    paddingVertical: 2,
  },
  resendLink: {
    fontFamily: fonts.semibold,
    fontSize: type.caption.fontSize,
    lineHeight: type.caption.lineHeight,
    color: colors.primaryAction,
    paddingVertical: 2,
  },
  verifiedAction: {
    minHeight: touchTarget,
    justifyContent: 'center',
    fontFamily: fonts.semibold,
    fontSize: type.bodySmall.fontSize,
    lineHeight: type.bodySmall.lineHeight,
    color: colors.success,
  },
  resendButton: {
    minHeight: touchTarget,
    justifyContent: 'center',
    alignSelf: 'flex-start',
  },
  loginButton: {
    minHeight: touchTarget,
    justifyContent: 'center',
    alignSelf: 'center',
  },
  loginLink: {
    textAlign: 'center',
    fontFamily: fonts.semibold,
    fontSize: type.bodySmall.fontSize,
    color: colors.primaryAction,
    marginTop: spacing.xs,
  },
});
