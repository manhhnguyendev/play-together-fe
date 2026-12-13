import {
  MAX_EMAIL_LENGTH,
  MAX_MESSAGE_LENGTH,
  MAX_PASSWORD_LENGTH,
  MIN_PASSWORD_LENGTH,
  OTP_LENGTH,
  isSixDigitOtp,
  messages,
  passwordRules,
  validateConfirmPassword,
  validateEmail,
  validateLoginPassword,
  validateStrongPassword,
} from '@/lib/validators';

describe('email', () => {
  it('asks for a value before judging its shape', () => {
    expect(validateEmail('')).toBe(messages.emailNull);
    expect(validateEmail('   ')).toBe(messages.emailNull);
  });

  it('accepts the addresses the demo and Google accounts use', () => {
    expect(validateEmail('demo.player1@playtogether.local')).toBeNull();
    expect(validateEmail('someone@gmail.com')).toBeNull();
  });

  it('rejects anything without a dotted domain or with trailing text', () => {
    expect(validateEmail('no-at-sign')).toBe(messages.invalidEmail);
    expect(validateEmail('a@b')).toBe(messages.invalidEmail);
    expect(validateEmail('someone@gmail.com trailing')).toBe(messages.invalidEmail);
    expect(validateEmail('someone@gmail.com@evil.test')).toBe(messages.invalidEmail);
  });

  it('matches the API email length limit', () => {
    expect(MAX_EMAIL_LENGTH).toBe(255);
    expect(validateEmail(`${'a'.repeat(256)}@example.com`)).toBe(
      messages.invalidEmail,
    );
  });
});

describe('password', () => {
  it('accepts a password that satisfies every rule', () => {
    expect(validateStrongPassword('Demo@12345')).toBeNull();
    expect(passwordRules('Demo@12345').every((rule) => rule.satisfied)).toBe(true);
  });

  it('refuses each weakness on its own', () => {
    const failing = [
      'alllower1@',
      'ALLUPPER1@',
      'NoDigits!!',
      'NoSpecial1',
      'Aa1@',
    ];
    failing.forEach((value) => {
      expect(validateStrongPassword(value)).toBe(messages.invalidPass);
    });
  });

  it('uses the backend 8-72 character boundary for creation and login', () => {
    const thirtyOne = `Aa1@${'x'.repeat(27)}`;
    const seventyTwo = `Aa1@${'x'.repeat(68)}`;
    const seventyThree = `Aa1@${'x'.repeat(69)}`;

    expect(MIN_PASSWORD_LENGTH).toBe(8);
    expect(MAX_PASSWORD_LENGTH).toBe(72);
    expect(thirtyOne).toHaveLength(31);
    expect(validateStrongPassword(thirtyOne)).toBeNull();
    expect(validateStrongPassword(seventyTwo)).toBeNull();
    expect(validateStrongPassword(seventyThree)).toBe(messages.passwordTooLong);
    expect(validateLoginPassword(seventyTwo)).toBeNull();
    expect(validateLoginPassword(seventyThree)).toBe(messages.passwordTooLong);
    expect(passwordRules(seventyTwo)[0]).toEqual({
      label: '8-72 kí tự',
      satisfied: true,
    });
    expect(passwordRules(seventyThree)[0].satisfied).toBe(false);
  });

  it('shows one unsatisfied rule per weakness, not a generic error', () => {
    expect(messages.invalidPass).toMatch(/chữ hoa.*chữ thường.*chữ số/);
    expect(messages.invalidPass).toContain('!@#$&*~');
    const unsatisfied = passwordRules('nocaps1234')
      .filter((rule) => !rule.satisfied)
      .map((rule) => rule.label);
    expect(unsatisfied).toContain('Chữ hoa');
    expect(unsatisfied).toContain('Kí tự đặc biệt');
  });

  it('asks for the password before comparing the confirmation', () => {
    expect(validateConfirmPassword('Demo@12345', '')).toBe(messages.confirmNull);
    expect(validateConfirmPassword('Demo@12345', 'Demo@1234')).toBe(messages.matchPass);
    expect(validateConfirmPassword('Demo@12345', 'Demo@12345')).toBeNull();
  });
});

describe('otp', () => {
  it('needs exactly six digits, and the field length matches the check', () => {
    expect(OTP_LENGTH).toBe(6);
    expect(isSixDigitOtp('123456')).toBe(true);
    expect(isSixDigitOtp('12345')).toBe(false);
    expect(isSixDigitOtp('1234567')).toBe(false);
    expect(isSixDigitOtp('1234a6')).toBe(false);
  });
});

describe('message length', () => {
  it('caps hire, rating and report text at what the API column holds', () => {
    // varchar(500) behind a @MaxLength(500) DTO — see docs/product-audit.md §34.
    expect(MAX_MESSAGE_LENGTH).toBe(500);
  });
});
