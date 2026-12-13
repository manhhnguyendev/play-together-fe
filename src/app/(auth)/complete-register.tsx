import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { ApiError } from '@/api/client';
import { authService } from '@/api/services/auth';
import { AuthShell } from '@/components/auth/AuthShell';
import {
  Button,
  DatePickerField,
  FLOAT_BOX_HEIGHT,
  SelectField,
  TextField,
  useToast,
} from '@/components/ui';
import { registerDraft } from '@/features/auth/registerDraft';
import { useAppRouter } from '@/hooks/useAppRouter';
import { apiValidationField, displayNameError } from '@/lib/formValidators';
import { toCalendarDate } from '@/lib/format';
import { PROVINCE_OPTIONS } from '@/lib/provinces';
import { messages } from '@/lib/validators';
import { colors, fonts, hitSlop, radius, spacing, touchTarget, type } from '@/theme';

export default function CompleteRegisterScreen() {
  const router = useAppRouter();
  const toast = useToast();
  const draft = registerDraft.get();

  const [name, setName] = useState('');
  const [city, setCity] = useState<string | null>(null);
  const [birthday, setBirthday] = useState<Date | null>(null);
  const [gender, setGender] = useState(true);
  const [errors, setErrors] = useState<{
    name?: string | null;
    city?: string | null;
    birthday?: string | null;
  }>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  if (!draft) {
    return (
      <AuthShell
        title="Phiên đăng ký đã hết hạn"
        subtitle="Vui lòng xác thực email và tạo lại tài khoản."
        showBack
      >
        <Button
          label="QUAY LẠI ĐĂNG KÝ"
          size="lg"
          onPress={() => router.replace('/(auth)/register')}
        />
      </AuthShell>
    );
  }

  const submit = async () => {
    const nameValidation = displayNameError(name);
    const cityValidation = city ? null : messages.cityNull;
    const birthdayValidation = birthday ? null : messages.birthdayNull;
    setErrors({
      name: nameValidation,
      city: cityValidation,
      birthday: birthdayValidation,
    });
    setSubmitError(null);
    if (nameValidation || cityValidation || birthdayValidation) return;

    setSubmitting(true);
    try {
      await authService.register({
        email: draft.email,
        password: draft.password,
        confirmPassword: draft.confirmPassword,
        name: name.trim(),
        city: city!,
        dateOfBirth: toCalendarDate(birthday!),
        gender,
        confirmEmail: draft.confirmEmail,
      });
      registerDraft.clear();
      toast.show('Đăng kí tài khoản thành công', 'success');
      router.replace('/(auth)/login');
    } catch (error) {
      if (
        error instanceof ApiError &&
        (error.code === 'email_taken' || error.code === 'email_not_verified')
      ) {
        registerDraft.clear();
        toast.show(error.message, 'error');
        router.replace('/(auth)/register');
      } else if (
        error instanceof ApiError &&
        (error.code === 'validation_failed' ||
          error.status === 400 ||
          error.status === 422)
      ) {
        const field = apiValidationField(error, [
          'name',
          'city',
          'dateOfBirth',
          'gender',
        ]);
        if (field === 'name' || field === 'city' || field === 'dateOfBirth') {
          setErrors((current) => ({ ...current, [field]: error.message }));
        } else {
          setSubmitError(
            error.message || 'Thông tin đăng ký chưa hợp lệ, vui lòng kiểm tra lại.',
          );
        }
      } else if (
        error instanceof ApiError &&
        error.status === 409
      ) {
        setSubmitError(
          error.message || 'Thông tin đăng ký chưa hợp lệ, vui lòng kiểm tra lại.',
        );
      } else {
        toast.show(
          error instanceof ApiError && error.message
            ? error.message
            : 'Kiểm tra lại thông tin',
          'error',
        );
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthShell
      title="Hoàn tất thông tin"
      subtitle="Giúp mọi người hiểu thêm về bạn"
      showBack
    >
      <TextField
        variant="floating"
        label="Tên"
        leftIcon="person-outline"
        maxLength={30}
        returnKeyType="done"
        onSubmitEditing={submit}
        value={name}
        error={errors.name}
        onChangeText={(value) => {
          setName(value);
          setSubmitError(null);
          if (errors.name) setErrors((prev) => ({ ...prev, name: null }));
        }}
      />

      <SelectField
        variant="floating"
        label="Thành phố"
        placeholder="Chọn thành phố"
        value={city}
        options={PROVINCE_OPTIONS}
        error={errors.city}
        onChange={(value) => {
          setCity(value);
          setSubmitError(null);
          if (errors.city) setErrors((prev) => ({ ...prev, city: null }));
        }}
      />

      <DatePickerField
        variant="floating"
        label="Ngày sinh"
        placeholder="Chọn ngày"
        value={birthday}
        error={errors.birthday}
        onChange={(date) => {
          setBirthday(date);
          setSubmitError(null);
          if (errors.birthday) setErrors((prev) => ({ ...prev, birthday: null }));
        }}
      />

      <View>
        <Text style={styles.label}>Giới tính</Text>
        <View
          style={styles.genderRow}
          accessibilityRole="radiogroup"
          accessibilityLabel="Giới tính"
        >
          {[
            { label: 'Nam', value: true },
            { label: 'Nữ', value: false },
          ].map((option) => {
            const active = gender === option.value;
            return (
              <Pressable
                key={option.label}
                accessibilityRole="radio"
                accessibilityLabel={option.label}
                accessibilityState={{ checked: active }}
                aria-checked={active}
                onPress={() => {
                  setGender(option.value);
                  setSubmitError(null);
                }}
                style={[styles.genderOption, active && styles.genderOptionActive]}
              >
                <View style={[styles.radio, active && styles.radioActive]}>
                  {active ? <View style={styles.radioDot} /> : null}
                </View>
                <Text
                  style={[styles.genderLabel, active && styles.genderLabelActive]}
                  numberOfLines={1}
                >
                  {option.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      {submitError ? (
        <Text style={styles.fieldError} accessibilityRole="alert">
          {submitError}
        </Text>
      ) : null}

      <Button
        label="HOÀN TẤT"
        size="lg"
        loading={submitting}
        onPress={submit}
      />

      <Pressable
        hitSlop={hitSlop.sm}
        accessibilityRole="button"
        accessibilityLabel="Quay lại đăng nhập"
        onPress={() => router.replace('/(auth)/login')}
        style={({ pressed }) => [styles.loginButton, pressed && styles.pressed]}
      >
        <Text style={styles.loginLink}>
          Bạn đã có tài khoản? Quay lại đăng nhập
        </Text>
      </Pressable>
    </AuthShell>
  );
}

const styles = StyleSheet.create({
  fieldError: { color: colors.danger },
  label: {
    fontFamily: fonts.semibold,
    fontSize: type.overline.fontSize,
    lineHeight: type.overline.lineHeight,
    color: colors.textSecondary,
    letterSpacing: 0.3,
    marginBottom: spacing.xxs,
  },
  genderRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  genderOption: {
    flex: 1,
    // Same height as the floating fields above it, so the block reads as one rhythm.
    height: FLOAT_BOX_HEIGHT,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    borderRadius: radius.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    backgroundColor: colors.surfaceMuted,
  },
  genderOptionActive: {
    borderWidth: 1.5,
    borderColor: colors.primaryBorder,
    backgroundColor: colors.primaryFaint,
  },
  radio: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 1.5,
    borderColor: colors.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioActive: { borderColor: colors.primaryAction },
  radioDot: {
    width: 9,
    height: 9,
    borderRadius: 5,
    backgroundColor: colors.primaryAction,
  },
  genderLabel: {
    fontFamily: fonts.regular,
    fontSize: type.bodySmall.fontSize,
    color: colors.textSecondary,
  },
  genderLabelActive: {
    fontFamily: fonts.semibold,
    color: colors.primaryInk,
  },
  loginButton: {
    minHeight: touchTarget,
    justifyContent: 'center',
  },
  pressed: { opacity: 0.7 },
  loginLink: {
    textAlign: 'center',
    fontFamily: fonts.semibold,
    fontSize: type.bodySmall.fontSize,
    color: colors.primaryAction,
    marginTop: spacing.xs,
  },
});
