import fs from 'fs';
import path from 'path';

const ROOT = path.join(__dirname, '..', '..');
const read = (relativePath: string) =>
  fs.readFileSync(path.join(ROOT, relativePath), 'utf8');

describe('mobile accessibility contracts', () => {
  it('publishes checkbox state to web ARIA', () => {
    const source = read('components/ui/Checkbox.tsx');
    expect(source).toContain('role="checkbox"');
    expect(source).toContain('aria-checked={checked}');
    expect(source).toMatch(/row:\s*\{[\s\S]*?minHeight:\s*touchTarget/);
  });

  it('publishes chip pressed state and a 44dp target', () => {
    const source = read('components/ui/Chip.tsx');
    expect(source).toContain('aria-pressed={selected}');
    expect(source).not.toContain('aria-selected={selected}');
    expect(source).toMatch(
      /chip:\s*\{[\s\S]*?minWidth:\s*touchTarget[\s\S]*?minHeight:\s*touchTarget/,
    );
  });

  it('makes button disabled and busy states real on web', () => {
    const source = read('components/ui/Button.tsx');
    expect(source).toContain('aria-disabled={isDisabled}');
    expect(source).toContain('aria-busy={loading}');
    expect(source).toContain('disabled={isDisabled}');
  });

  it('keeps custom field labels and announces validation errors', () => {
    const source = read('components/ui/TextField.tsx');
    expect(source).toContain(
      'accessibilityLabel={inputProps.accessibilityLabel ?? label ?? inputProps.placeholder}',
    );
    expect(source).toContain('aria-invalid={error ? true : undefined}');
    expect(source).toContain('accessibilityRole="alert"');
    expect(source).toMatch(/eyeToggle:\s*\{[\s\S]*?minHeight:\s*touchTarget/);
  });

  it('uses one custom switch with a 44dp target', () => {
    const source = read('app/manage-hiring.tsx');
    expect(source).not.toMatch(/\bSwitch\b/);
    expect(source).toContain('role="switch"');
    expect(source).toContain('aria-checked={isPlayer}');
    expect(source).toMatch(/switchTarget:\s*\{[\s\S]*?minHeight:\s*touchTarget/);
  });

  it('keeps OTP validation reachable', () => {
    for (const file of ['app/(auth)/register.tsx', 'app/(auth)/forgot-password.tsx']) {
      const source = read(file);
      expect(source).not.toContain('editable={otpSent}');
      expect(source).not.toMatch(/disabled=\{(?:!otpSent|cooldown\.waiting)/);
    }
    expect(read('app/(auth)/forgot-password.tsx')).not.toContain(
      'disabled={!verified || !resetToken}',
    );
  });

  it('gives auth text actions real 44dp targets', () => {
    const register = read('app/(auth)/register.tsx');
    const forgot = read('app/(auth)/forgot-password.tsx');
    expect(register).toMatch(/resendButton:\s*\{[\s\S]*?minHeight:\s*touchTarget/);
    expect(register).toMatch(/backLinkButton:\s*\{[\s\S]*?minHeight:\s*touchTarget/);
    expect(forgot).toMatch(/resendButton:\s*\{[\s\S]*?minHeight:\s*touchTarget/);
    expect(forgot).toMatch(/loginButton:\s*\{[\s\S]*?minHeight:\s*touchTarget/);
  });

  it('renders non-actionable chips as static content', () => {
    const source = read('components/ui/Chip.tsx');
    expect(source).toContain('if (!onPress) {');
    expect(source).toContain('return <View style={[styles.chip, selected && styles.selected]}>');
    expect(source).not.toContain('disabled={!onPress}');
  });

  it('keeps Google sign-in reachable while its request initializes', () => {
    const source = read('components/auth/GoogleLoginButton.tsx');
    expect(source).not.toContain('disabled={!request || loading}');
    expect(source).toContain('if (!request) {');
    expect(source).toContain('aria-disabled={loading}');
    expect(source).toContain('aria-busy={loading}');
  });

  it('gives dense screen actions real 44dp targets', () => {
    expect(read('app/filter.tsx')).toMatch(
      /letterChip:\s*\{[\s\S]*?width:\s*touchTarget[\s\S]*?height:\s*touchTarget/,
    );
    expect(read('app/send-hiring-request.tsx')).toMatch(
      /depositButton:\s*\{[\s\S]*?width:\s*touchTarget[\s\S]*?height:\s*touchTarget/,
    );
    expect(read('app/feedback.tsx')).toMatch(
      /detailRetry:\s*\{[\s\S]*?minHeight:\s*touchTarget/,
    );
    expect(read('components/player/PlayerDashboard.tsx')).toMatch(
      /footRow:\s*\{[\s\S]*?minHeight:\s*touchTarget/,
    );
    expect(read('app/(tabs)/charity.tsx')).toMatch(
      /searchInput:\s*\{[\s\S]*?height:\s*'100%'/,
    );
    expect(read('app/search.tsx')).toMatch(
      /input:\s*\{[\s\S]*?height:\s*'100%'/,
    );
    expect(read('app/filter.tsx')).toMatch(
      /priceInput:\s*\{[\s\S]*?height:\s*'100%'/,
    );
    expect(read('app/(auth)/complete-register.tsx')).toMatch(
      /loginButton:\s*\{[\s\S]*?minHeight:\s*touchTarget/,
    );
  });

  it('uses button semantics for in-app navigation and selected tabs', () => {
    expect(read('app/statistics.tsx')).not.toContain('accessibilityRole="link"');
    expect(read('app/update-hours.tsx')).not.toContain('accessibilityRole="link"');
    const tabs = read('app/(tabs)/_layout.tsx');
    expect(tabs.match(/tabBarAccessibilityLabel:/g)).toHaveLength(5);
    expect(tabs).toContain(
      "unread > 0 ? `Thông báo, ${unread} thông báo chưa đọc` : 'Thông báo'",
    );
    expect(tabs).toContain('aria-hidden');
    expect(tabs).not.toMatch(/<Ionicons[^>]*accessibilityLabel/);
    const history = read('app/(tabs)/history.tsx');
    expect(history).toContain('accessibilityRole="tablist"');
    expect(history).toContain('aria-selected={active}');
    const complete = read('app/(auth)/complete-register.tsx');
    expect(complete).not.toContain('accessibilityRole="link"');
    expect(complete).toContain('aria-checked={active}');
  });

  it('publishes checked radios and pressed toggle state to web ARIA', () => {
    for (const file of [
      'app/end-order-early/[orderId].tsx',
      'app/report/[target].tsx',
    ]) {
      const source = read(file);
      expect(source).toContain('accessibilityState={{ checked: selected }}');
      expect(source).toContain('aria-checked={selected}');
    }
    const favorites = read('app/favorite-games.tsx');
    expect(favorites).toContain('aria-pressed={favorite}');
    expect(favorites).toContain('aria-disabled={busy}');
    expect(favorites).toContain('aria-busy={busy}');
    expect(read('app/onboarding/take-categories.tsx')).toContain(
      'aria-pressed={active}',
    );
    expect(read('app/transactions.tsx')).toContain('aria-pressed={active}');
  });

  it('bounds narrow money and metadata rows', () => {
    expect(read('app/transactions.tsx')).toMatch(
      /rowTitle,[\s\S]*?numberOfLines=\{1\}/,
    );
    expect(read('app/withdraw.tsx')).toMatch(
      /withdrawalAmount[^\n]*numberOfLines=\{1\}/,
    );
    expect(read('app/unactive-balance.tsx')).toMatch(
      /styles\.money,[^\n]*numberOfLines=\{1\}/,
    );
    expect(read('components/orders/OrderMoneySummary.tsx')).toMatch(
      /styles\.label[^\n]*numberOfLines=\{1\}/,
    );
    expect(read('app/end-order/[orderId].tsx')).toMatch(
      /rowLabel[^\n]*numberOfLines=\{1\}/,
    );
    expect(read('app/send-hiring-request.tsx')).toMatch(
      /styles\.value[^\n]*numberOfLines=\{1\}/,
    );
  });

  it('publishes picker expansion, validation and exclusive selection to web ARIA', () => {
    const select = read('components/ui/SelectField.tsx');
    expect(select).toContain('aria-expanded={open}');
    expect(select).toContain('aria-invalid={error ? true : undefined}');
    expect(select).toContain('accessibilityRole="radiogroup"');
    expect(select).toContain('accessibilityState={{ checked: active }}');
    expect(select).toContain('aria-checked={active}');
    expect(select).not.toContain('aria-selected={active}');
    const date = read('components/ui/DatePickerField.tsx');
    expect(date).toContain('aria-expanded={open}');
    expect(date).toContain('aria-invalid={error ? true : undefined}');
    expect(date.match(/accessibilityRole="radiogroup"/g)).toHaveLength(3);
    expect(date).toContain('aria-checked={item === day}');
    expect(date).toContain('aria-checked={item === month}');
    expect(date).toContain('aria-checked={item === year}');
    expect(date).not.toContain('aria-selected={item === day}');
    expect(date).toMatch(/cell:\s*\{[\s\S]*?height:\s*touchTarget/);
  });

  it('names every custom exclusive-choice group', () => {
    const filter = read('app/filter.tsx');
    expect(filter.match(/accessibilityRole="radiogroup"/g)).toHaveLength(2);
    expect(filter).toContain('accessibilityLabel="Cách sắp xếp người chơi"');
    expect(filter).toContain('accessibilityLabel="Trạng thái của người chơi"');

    const complete = read('app/(auth)/complete-register.tsx');
    expect(complete).toMatch(
      /genderRow[\s\S]*?accessibilityRole="radiogroup"[\s\S]*?accessibilityLabel="Giới tính"/,
    );

    const earlyEnd = read('app/end-order-early/[orderId].tsx');
    expect(earlyEnd).toMatch(
      /reasons[\s\S]*?accessibilityRole="radiogroup"[\s\S]*?accessibilityLabel="Lý do kết thúc sớm"/,
    );
    expect(read('app/report/[target].tsx')).toMatch(
      /accessibilityRole="radiogroup"[\s\S]*?accessibilityLabel="Lý do báo cáo"/,
    );
  });

  it('keeps unknown unread state and notification content honest', () => {
    const source = read('app/(tabs)/notifications.tsx');
    expect(source).toContain('unreadQuery.isError');
    expect(source).toContain('Chưa tải được số thư chưa đọc');
    expect(source).toContain('Đang tải số thư chưa đọc…');
    expect(source).toContain('onPress={() => void unreadQuery.refetch()}');
    expect(source).toContain('const date = formatDateTime(item.createdDate);');
    expect(source).toMatch(
      /accessibilityLabel=\{\[\s*item\.title,[\s\S]*?item\.body,[\s\S]*?date,[\s\S]*?\]\.filter\(Boolean\)\.join\(', '\)\}/,
    );
  });

  it('bounds dynamic values beside narrow-row actions', () => {
    const playerRow = read('components/players/PlayerRowCard.tsx');
    expect(playerRow).toMatch(/styles\.price\}\s+numberOfLines=\{1\}/);
    expect(playerRow).toMatch(/price:\s*\{[\s\S]*?flexShrink:\s*1/);
    expect(read('app/manage-hiring.tsx')).toMatch(
      /styles\.gameLine\}\s+numberOfLines=\{1\}/,
    );
    expect(read('app/behavior-history.tsx')).toMatch(
      /styles\.delta,[\s\S]*?numberOfLines=\{1\}/,
    );
    expect(read('components/ui/Checkbox.tsx')).toMatch(
      /styles\.label\}\s+numberOfLines=\{1\}/,
    );
    const player = read('app/player/[id].tsx');
    expect(player).toMatch(/styles\.price\}\s+numberOfLines=\{1\}/);
    expect(player).toMatch(/styles\.footerHint\}\s+numberOfLines=\{1\}/);
    expect(read('app/(tabs)/personal.tsx')).toMatch(
      /styles\.activeBalance\}\s+numberOfLines=\{1\}/,
    );
  });

  it('announces one current editable rating with radio semantics', () => {
    const source = read('components/ui/RatingStars.tsx');
    expect(source).toContain("accessibilityRole={editable ? 'radiogroup' : 'text'}");
    expect(source).toContain('const checked = value === star;');
    expect(source).toContain('accessibilityRole="radio"');
    expect(source).toContain('accessibilityState={{ checked }}');
    expect(source).toContain('aria-checked={checked}');
    expect(source).not.toContain('aria-selected={filled}');
  });

  it('keeps zero-unread and sign-out actions honest', () => {
    const notifications = read('app/(tabs)/notifications.tsx');
    expect(notifications).toContain('const unreadKnown = unreadCount !== undefined;');
    expect(notifications).not.toContain('unreadQuery.data ?? 0');
    expect(notifications).toContain('unreadCount === 0 ? (');
    expect(notifications).toContain('if (!markAll.isPending && unreadCount > 0) markAll.mutate();');
    expect(notifications).toContain('Đã đọc tất cả');
    expect(notifications).not.toMatch(/\sdisabled=\{markAll\.isPending\}/);
    expect(notifications).not.toMatch(/\sdisabled=\{removeRead\.isPending\}/);
    for (const file of [
      'app/(tabs)/personal.tsx',
      'app/onboarding/take-categories.tsx',
    ]) {
      const source = read(file);
      expect(source).toContain('aria-disabled={signingOut}');
      expect(source).toContain('aria-busy={signingOut}');
      expect(source).toContain('disabled={signingOut}');
    }
  });

  it('labels chat senders and validates blank messages inline', () => {
    const source = read('app/chat/[orderId].tsx');
    expect(source).toContain('accessibilityLabel={`Tin nhắn của bạn: ${chat.message}`}');
    expect(source).toContain('accessibilityLabel={`Tin nhắn từ ${name}: ${chat.message}`}');
    expect(source).toContain("setMessageError('Nhập nội dung trước khi gửi')");
    expect(source).toContain('aria-busy={sendMutation.isPending}');
    expect(source).not.toContain('disabled={!message.trim()}');
  });

  it('keeps order-card navigation and reorder as sibling targets', () => {
    const source = read('components/orders/OrderHistoryCard.tsx');
    expect(source).toContain('<View style={styles.card}>');
    expect(source).toContain('accessibilityLabel={`Đặt lại lượt thuê với ${');
    expect(source).toMatch(/reorder:\s*\{[\s\S]*?minHeight:\s*touchTarget/);
  });

  it('announces behavior scores without inventing a zero while loading', () => {
    const source = read('app/behavior-history.tsx');
    expect(source).toContain('accessibilityRole="progressbar"');
    expect(source).toContain(
      'accessibilityValue={value === null ? undefined : { min: 0, max: 100, now: value }}',
    );
    expect(source).toContain('aria-valuenow={value ?? undefined}');
  });
});
