export const MAX_EMAIL_LENGTH = 255;
export const MIN_PASSWORD_LENGTH = 8;
export const MAX_PASSWORD_LENGTH = 72;
export const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const PASSWORD_REGEX =
  /^(?=.*?[A-Z])(?=.*?[a-z])(?=.*?[0-9])(?=.*?[!@#$&*~]).{8,72}$/;

export const messages = {
  emailNull: 'Vui lòng nhập email !',
  invalidEmail: 'Email nhập không đúng định dạng !',
  passNull: 'Vui lòng nhập mật khẩu !',
  invalidPass:
    'Mật khẩu 8-72 kí tự, có chữ hoa, chữ thường, chữ số và kí tự đặc biệt (!@#$&*~)',
  passwordTooLong: 'Mật khẩu không được dài quá 72 kí tự',
  matchPass: 'Mật khẩu xác nhận không trùng khớp !',
  confirmNull: 'Mật khẩu xác nhận lại chưa được nhập !',
  otpNull: 'Mã OTP chưa đủ 6 kí tự số !',
  nameNull: 'Vui lòng nhập tên',
  birthdayNull: 'Vui lòng nhập ngày sinh',
  cityNull: 'Vui lòng chọn nơi sinh sống',
  required: 'Vui lòng nhập thông tin',
} as const;

export const validateEmail = (value: string): string | null => {
  const email = value.trim();
  if (!email) return messages.emailNull;
  if (email.length > MAX_EMAIL_LENGTH || !EMAIL_REGEX.test(email)) {
    return messages.invalidEmail;
  }
  return null;
};

export const validateLoginPassword = (value: string): string | null => {
  if (!value) return messages.passNull;
  if (value.length > MAX_PASSWORD_LENGTH) return messages.passwordTooLong;
  return null;
};

export const validateStrongPassword = (value: string): string | null => {
  if (!value) return messages.passNull;
  if (value.length > MAX_PASSWORD_LENGTH) return messages.passwordTooLong;
  if (!PASSWORD_REGEX.test(value)) return messages.invalidPass;
  return null;
};

export interface PasswordRule {
  label: string;
  satisfied: boolean;
}

/** Mirrors PASSWORD_REGEX one condition at a time so the UI can show progress. */
export const passwordRules = (value: string): PasswordRule[] => [
  {
    label: `${MIN_PASSWORD_LENGTH}-${MAX_PASSWORD_LENGTH} kí tự`,
    satisfied: value.length >= MIN_PASSWORD_LENGTH && value.length <= MAX_PASSWORD_LENGTH,
  },
  { label: 'Chữ hoa', satisfied: /[A-Z]/.test(value) },
  { label: 'Chữ thường', satisfied: /[a-z]/.test(value) },
  { label: 'Chữ số', satisfied: /[0-9]/.test(value) },
  { label: 'Kí tự đặc biệt', satisfied: /[!@#$&*~]/.test(value) },
];

export const validateConfirmPassword = (
  password: string,
  confirm: string,
): string | null => {
  if (!confirm) return messages.confirmNull;
  if (password !== confirm) return messages.matchPass;
  return null;
};

export const OTP_LENGTH = 6;

export const isSixDigitOtp = (value: string) => /^\d{6}$/.test(value);

/**
 * Hire messages, rating comments and order reports all land in a varchar(500)
 * column behind a @MaxLength(500) DTO, so the app must stop typing there —
 * a longer note currently reads fine and then fails with a 400 on submit.
 */
export const MAX_MESSAGE_LENGTH = 500;
