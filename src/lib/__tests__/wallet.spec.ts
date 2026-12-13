import {
  isWalletAmountInRange,
  MAX_WALLET_AMOUNT,
  MIN_WALLET_AMOUNT,
  pendingCreditIsAvailable,
  WITHDRAWAL_STATUS_LABELS,
  withdrawalRequestMessage,
} from '@/lib/wallet';

describe('wallet amount boundaries', () => {
  it('accepts both published limits, including exactly 50 million', () => {
    expect(MIN_WALLET_AMOUNT).toBe(10_000);
    expect(MAX_WALLET_AMOUNT).toBe(50_000_000);
    expect(isWalletAmountInRange(MIN_WALLET_AMOUNT)).toBe(true);
    expect(isWalletAmountInRange(MAX_WALLET_AMOUNT)).toBe(true);
  });

  it('rejects amounts outside the limits and non-integer input', () => {
    expect(isWalletAmountInRange(MIN_WALLET_AMOUNT - 1)).toBe(false);
    expect(isWalletAmountInRange(MAX_WALLET_AMOUNT + 1)).toBe(false);
    expect(isWalletAmountInRange(10_000.5)).toBe(false);
    expect(isWalletAmountInRange(Number.NaN)).toBe(false);
  });
});

describe('pending credits', () => {
  const availableAt = '2026-11-28T10:00:00.000Z';
  const now = new Date(availableAt).getTime();

  it('becomes available at the exact release timestamp', () => {
    expect(pendingCreditIsAvailable(availableAt, now)).toBe(true);
    expect(pendingCreditIsAvailable(availableAt, now + 1)).toBe(true);
    expect(pendingCreditIsAvailable(availableAt, now - 1)).toBe(false);
  });

  it('does not treat an invalid date as available', () => {
    expect(pendingCreditIsAvailable('not a date', now)).toBe(false);
  });
});

describe('withdrawal status copy', () => {
  it('uses the real status labels', () => {
    expect(WITHDRAWAL_STATUS_LABELS).toEqual({
      PENDING: 'Đang chờ duyệt',
      PAID: 'Đã chuyển tiền',
      REJECTED: 'Đã từ chối',
      CANCELLED: 'Đã hủy',
    });
  });

  it('never tells a pending requester that the money was transferred', () => {
    expect(withdrawalRequestMessage('PENDING')).toBe(
      'Yêu cầu rút tiền đã được gửi, đang chờ duyệt',
    );
    expect(withdrawalRequestMessage('PAID')).toBe(
      'Yêu cầu rút tiền đã được chuyển',
    );
  });
});
