import fs from 'fs';
import path from 'path';

const ROOT = path.join(__dirname, '..', '..');
const read = (relativePath: string) =>
  fs.readFileSync(path.join(ROOT, relativePath), 'utf8');

describe('inline form error contracts', () => {
  it('attaches money API failures to the amount, phone, message or form section', () => {
    const deposit = read('app/deposit.tsx');
    expect(deposit).toMatch(/error\.status === 400 \|\| error\.status === 422/);
    expect(deposit).toMatch(/setAmountError\([\s\S]*?Số tiền nạp chưa hợp lệ/);

    const withdraw = read('app/withdraw.tsx');
    expect(withdraw).toContain("error.code === 'insufficient_balance'");
    expect(withdraw).toMatch(
      /pending_withdrawal_exists[\s\S]*?toast\.show\(error\.message/,
    );
    expect(withdraw).toContain("apiValidationField(error, ['amount', 'note'])");
    expect(withdraw).toContain('setPhoneError(');
    expect(withdraw).toMatch(/setSubmitError\([\s\S]*?Thông tin rút tiền chưa hợp lệ/);
    expect(withdraw).toContain('accessibilityRole="alert"');

    const charity = read('app/charity-donate/[charityId].tsx');
    expect(charity).toContain("error.code === 'donation_too_small'");
    expect(charity).toMatch(
      /charity_inactive[\s\S]*?toast\.show\(error\.message/,
    );
    expect(charity).toContain("apiValidationField(error, ['amount', 'message'])");
    expect(charity).toContain('setMessageError(');
    expect(charity).toMatch(/setAmountError\([\s\S]*?Số tiền từ thiện chưa hợp lệ/);
  });

  it('keeps hiring game, balance, duration and schedule failures in their sections', () => {
    const source = read('app/send-hiring-request.tsx');
    expect(source).toContain("error.code === 'game_not_in_player_skills'");
    expect(source).toContain('setGamesError(reason');
    expect(source).toContain('setBalanceError(reason');
    expect(source).toContain("error.code === 'hours_out_of_range'");
    expect(source).toContain('setDurationError(reason');
    expect(source).toContain("error.code === 'slot_conflict'");
    expect(source).toContain('setScheduleError(reason');
    expect(source).toMatch(
      /\[\s*'hours',\s*'startsAt',\s*'gameIds',\s*'message',?\s*\]/,
    );
    expect(source).toContain('selectedGames.length > 6');
    expect(source).toMatch(/setRequestError\(\s*reason \|\|/);
  });

  it('renders avatar, gallery and each profile field error beside its control', () => {
    const source = read('app/user-profile.tsx');
    expect(source).toContain('setAvatarError(');
    expect(source).toContain('setGalleryError(');
    expect(source).toContain('setProfileError(');
    expect(source).toContain('setCityError(');
    expect(source).toContain('setBirthdayError(');
    expect(source).toContain('setGenderError(');
    expect(source).toContain('setBioError(');
    expect(source.match(/accessibilityRole="alert"/g)).toHaveLength(4);
    expect(source).toContain('Bạn chỉ có thể lưu tối đa 10 hình ảnh.');
    expect(source).toMatch(/avatarError[\s\S]*?styles\.avatarError/);
    expect(source).toMatch(/galleryError[\s\S]*?\{galleryError\}/);
    expect(source).toMatch(/profileError[\s\S]*?\{profileError\}/);
    expect(source).toContain('error={cityError}');
    expect(source).toContain('error={birthdayError}');
    expect(source).toContain('error={bioError}');
  });

  it('places availability, early-end and password policy failures inline', () => {
    const hours = read('app/hour-form.tsx');
    expect(hours).toContain('setSubmitError(');
    expect(hours).toMatch(/TimeRangeFields[\s\S]*?form\.submitError/);

    const earlyEnd = read('app/end-order-early/[orderId].tsx');
    expect(earlyEnd).toContain("error.code === 'early_end_too_soon'");
    expect(earlyEnd).toMatch(
      /early_end_too_soon[\s\S]*?toast\.show\(error\.message/,
    );
    expect(earlyEnd).toContain("apiValidationField(error, ['reason'])");
    expect(earlyEnd).toContain('setCustomReasonError(');
    expect(earlyEnd).toContain('setSubmitError(');

    const currentPassword = read('app/personal-change-password.tsx');
    expect(currentPassword).toContain("error.code === 'password_mismatch'");
    expect(currentPassword).toContain("current: 'Mật khẩu hiện tại không đúng'");
    expect(currentPassword).toMatch(
      /\[\s*'currentPassword',\s*'newPassword',\s*'confirmNewPassword',?\s*\]/,
    );
    expect(currentPassword).toContain('setFormError(error.message)');

    const resetPassword = read('app/(auth)/change-password.tsx');
    expect(resetPassword).toContain("error.code !== 'invalid_reset_token'");
    expect(resetPassword).toMatch(
      /\[\s*'newPassword',\s*'confirmNewPassword',?\s*\]/,
    );
    expect(resetPassword).toContain('setPasswordError(');
    expect(resetPassword).toContain('setConfirmError(');
    expect(resetPassword).toContain('setFormError(');
  });

  it('keeps incorrect OTPs on the OTP field instead of using a toast', () => {
    for (const file of ['app/(auth)/register.tsx', 'app/(auth)/forgot-password.tsx']) {
      const source = read(file);
      expect(source).toContain('const isServerError =');
      expect(source).toMatch(/if \(isServerError\)[\s\S]*?toast\.show/);
      expect(source).toMatch(/else[\s\S]*?(?:setErrors|setOtpError)/);
    }
  });

  it('validates registration, feedback and skill inputs before the API', () => {
    const registration = read('app/(auth)/complete-register.tsx');
    expect(registration).toContain('displayNameError(name)');
    expect(registration).toMatch(
      /\[\s*'name',\s*'city',\s*'dateOfBirth',\s*'gender',?\s*\]/,
    );
    expect(registration).toContain('setSubmitError(');
    expect(registration).toContain('accessibilityRole="alert"');

    const login = read('app/(auth)/login.tsx');
    expect(login).toContain("apiValidationField(error, ['email', 'password'])");
    expect(login).toContain('setFormError(error.message)');

    const report = read('app/report/[target].tsx');
    expect(report).toContain('reportReasonError(customReason)');
    expect(report).toContain("kind === 'order' ? ['message'] : ['reason']");
    expect(report).toContain('setCustomReasonError(');
    expect(report).toContain('setReasonError(');
    expect(report).toContain('setFormError(');

    const feedback = read('app/feedback-create.tsx');
    expect(feedback).toContain('feedbackTitleError(title)');
    expect(feedback).toContain('feedbackMessageError(message)');
    expect(feedback).toContain("apiValidationField(error, ['title', 'message', 'type'])");
    expect(feedback).toContain('setTitleError(');
    expect(feedback).toContain('setMessageError(');
    expect(feedback).toContain('setTypeError(');
    expect(feedback).toContain('setSubmitError(');
    expect(feedback).toContain('maxLength={2000}');

    const skills = read('components/skills/SkillPickerSheet.tsx');
    expect(skills).toContain('skillSelectionError(');
    expect(skills).toContain('setSelectionError(');

    const ranks = read('app/update-skills.tsx');
    expect(ranks).toContain('error={rankError}');
    expect(ranks).toContain('setRankError(');
  });

  it('keeps rating and chat validation on their inputs while business failures toast', () => {
    const rating = read('components/orders/RatingSheet.tsx');
    expect(rating).toContain("apiValidationField(error, ['rate', 'comment'])");
    expect(rating).toContain('setRatingError(');
    expect(rating).toContain('setCommentError(');
    expect(rating).toContain('setFormError(');
    expect(rating).toMatch(
      /error\.code === 'validation_failed'[\s\S]*?setFormError\([\s\S]*?return;[\s\S]*?toast\.show/,
    );

    const chat = read('app/chat/[orderId].tsx');
    expect(chat).toContain("apiValidationField(error, ['message'])");
    expect(chat).toContain('setMessageError(');
    expect(chat).toMatch(
      /error\.code === 'validation_failed'[\s\S]*?setMessageError\([\s\S]*?return;[\s\S]*?toast\.show/,
    );
  });

  it('keeps cancellation and rejection reasons visible until the request succeeds', () => {
    const dialog = read('components/orders/CancelOrderDialog.tsx');
    expect(dialog).toContain('error={error}');
    expect(dialog).toContain('onChangeText?.(value)');
    expect(dialog).toMatch(
      /const confirm = \(\) => \{\s*const value = reason\.trim\(\);\s*onConfirm\(value\);\s*\};/,
    );

    const cancelFiles = [
      'app/hiring-negotiating/[orderId].tsx',
      'app/end-order/[orderId].tsx',
    ];
    for (const file of cancelFiles) {
      const source = read(file);
      expect(source).toContain('setCancelError(');
      expect(source).toContain('error={cancelError}');
      expect(source).toContain("error.code === 'validation_failed'");
      expect(source).toContain('onChangeText={() => setCancelError(null)}');
    }

    const reject = read('app/receive-request/[orderId].tsx');
    expect(reject).toContain('setRejectError(');
    expect(reject).toContain('error={rejectError}');
    expect(reject).toContain("error.code === 'validation_failed'");
    expect(reject).toContain('onChangeText={() => setRejectError(null)}');
  });

  it('keeps hobby save failures beside the selection controls', () => {
    for (const file of ['app/update-hobbies.tsx', 'app/onboarding/take-categories.tsx']) {
      const source = read(file);
      expect(source).toContain('setSubmitError(null)');
      expect(source).toContain('setSubmitError(');
      expect(source).toContain('accessibilityRole="alert"');
    }
  });

  it('does not mistake a price-bound failure for a missing skill', () => {
    const source = read('app/manage-hiring.tsx');
    expect(source).toMatch(
      /error\.code === 'player_mode_requirements' &&[\s\S]*?isPlayer &&[\s\S]*?games\.length === 0/,
    );
    expect(source).toMatch(
      /error\.code === 'player_mode_requirements' \|\|[\s\S]*?setPriceError/,
    );
  });
});
