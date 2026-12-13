import type { WithdrawalStatus } from '@/api/v2/types';

export const MIN_WALLET_AMOUNT = 10_000;
export const MAX_WALLET_AMOUNT = 50_000_000;

export const isWalletAmountInRange = (amount: number): boolean =>
  Number.isSafeInteger(amount) &&
  amount >= MIN_WALLET_AMOUNT &&
  amount <= MAX_WALLET_AMOUNT;

export const pendingCreditIsAvailable = (
  availableAt: string,
  now: number,
): boolean => {
  const timestamp = new Date(availableAt).getTime();
  return Number.isFinite(timestamp) && timestamp <= now;
};

export const WITHDRAWAL_STATUS_LABELS: Record<WithdrawalStatus, string> = {
  PENDING: 'Đang chờ duyệt',
  PAID: 'Đã chuyển tiền',
  REJECTED: 'Đã từ chối',
  CANCELLED: 'Đã hủy',
};

export const withdrawalRequestMessage = (status: WithdrawalStatus): string => {
  switch (status) {
    case 'PENDING':
      return 'Yêu cầu rút tiền đã được gửi, đang chờ duyệt';
    case 'PAID':
      return 'Yêu cầu rút tiền đã được chuyển';
    default:
      return 'Yêu cầu rút tiền đã được ghi nhận';
  }
};
