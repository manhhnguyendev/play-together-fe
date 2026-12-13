import type { OrderModel } from '@/api/types';
import { toLegacyOrderStatus, toWireOrderStatus } from '@/api/v2/mappers';
import type { OrderStatus } from '@/api/v2/types';
import { addHours, isEmptyDate } from '@/lib/format';
import { colors } from '@/theme';

const ORDER_STATUS_LABELS: Record<string, string> = {
  Processing: 'Đang thuê',
  Scheduled: 'Đã hẹn',
  Starting: 'Đang xử lý',
  Disputed: 'Chờ đối soát',
  Finish: 'Hoàn thành',
  Complete: 'Hoàn thành',
  Cancel: 'Hủy yêu cầu',
  'Hirer Finish Soon': 'Người thuê kết thúc sớm',
  'Player Finish Soon': 'Người chơi kết thúc sớm',
  OverTime: 'Quá giờ chấp nhận',
  Reject: 'Bị từ chối',
  Interrupt: 'Bị gián đoạn',
};

const ORDER_STATUS_COLORS: Record<string, string> = {
  Processing: colors.danger,
  Scheduled: colors.warning,
  Starting: colors.warning,
  Disputed: colors.warning,
  Finish: colors.success,
  Complete: colors.success,
  'Hirer Finish Soon': colors.success,
  'Player Finish Soon': colors.success,
  Cancel: colors.grey,
  OverTime: colors.grey,
  Reject: colors.grey,
  Interrupt: colors.grey,
};

const normalizeStatus = (status: string): string =>
  toLegacyOrderStatus(status as OrderStatus);

export const orderStatusLabel = (status?: string | null): string => {
  if (!status) return '';
  return ORDER_STATUS_LABELS[normalizeStatus(status)] ?? status;
};

export const endOrderStatusLabel = (status?: string | null): string => {
  if (status === 'Interrupt') return 'Người dùng bị khóa';
  return orderStatusLabel(status);
};

export const orderStatusColor = (status?: string | null): string => {
  if (!status) return colors.text;
  return ORDER_STATUS_COLORS[normalizeStatus(status)] ?? colors.text;
};

const CLOSED_STATUSES = ['Cancel', 'Reject', 'OverTime'];

export const isClosedOrder = (status?: string | null): boolean =>
  CLOSED_STATUSES.includes(status ?? '');

export const isFinishedOrderStatus = (status?: string | null): boolean =>
  [
    'Finish',
    'Complete',
    'Cancel',
    'Reject',
    'OverTime',
    'Interrupt',
    'Hirer Finish Soon',
    'Player Finish Soon',
  ].includes(status ?? '');

/**
 * The session is over but the payout has not been released: a participant can
 * confirm it, object to it, or wait for the objection window to close.
 */
export const isAwaitingReconciliation = (order: Pick<OrderModel, 'status'>): boolean =>
  toLegacyOrderStatus(order.status as OrderStatus) === 'Disputed';

/** Accepted in advance, not started yet: cancellable, and the slot is held. */
export const isBookedSession = (order: Pick<OrderModel, 'status'>): boolean =>
  toLegacyOrderStatus(order.status as OrderStatus) === 'Scheduled';

/** The session is running right now, so the parties belong in the stage screen. */
export const isLiveSession = (order: Pick<OrderModel, 'status'>): boolean =>
  toLegacyOrderStatus(order.status as OrderStatus) === 'Starting';

/**
 * The session actually took place, so a party can report it. A cancelled or
 * rejected booking never gets here — there was nothing to witness.
 */
export const isFeedbackOpenOrder = (order: Pick<OrderModel, 'status'>): boolean =>
  ['DISPUTED', 'SETTLED', 'ENDED_EARLY'].includes(toWireOrderStatus(order.status) ?? '');

export const reconciliationDeadline = (
  order: Pick<OrderModel, 'disputeDeadlineAt'>,
): string | null => (isEmptyDate(order.disputeDeadlineAt) ? null : order.disputeDeadlineAt);

export type OrderMoneyState =
  | 'not_charged'
  | 'held'
  | 'settled'
  | 'partially_settled'
  | 'refunded';

export interface OrderMoneyBreakdown {
  bookedAmount: number;
  serviceAmount: number;
  platformFee: number;
  playerPayout: number;
  refundAmount: number;
  isFinal: boolean;
  state: OrderMoneyState;
}

export const orderMoneyBreakdown = (
  order: Pick<
    OrderModel,
    | 'totalPrices'
    | 'playerPayout'
    | 'settledAmount'
    | 'refundedAmount'
    | 'percentSub'
    | 'escrowStatus'
    | 'status'
  >,
): OrderMoneyBreakdown => {
  const bookedAmount = Math.max(0, Math.round(order.totalPrices));
  const feeRatio = Math.min(1, Math.max(0, order.percentSub));
  const estimatedFee = Math.round(bookedAmount * feeRatio);
  const estimatedPayout = bookedAmount - estimatedFee;
  const escrowStatus = order.escrowStatus ?? 'NONE';
  const closedWithoutEscrow =
    escrowStatus === 'NONE' &&
    (isClosedOrder(order.status) || order.status === 'Interrupt');
  const payout = Math.max(
    0,
    Math.round(order.playerPayout ?? estimatedPayout),
  );
  const settledAmount = Math.min(
    bookedAmount,
    Math.max(0, Math.round(order.settledAmount ?? bookedAmount)),
  );
  const refundedAmount = Math.min(
    bookedAmount,
    Math.max(
      0,
      Math.round(order.refundedAmount ?? Math.max(0, bookedAmount - settledAmount)),
    ),
  );

  if (escrowStatus === 'REFUNDED') {
    return {
      bookedAmount,
      serviceAmount: 0,
      platformFee: 0,
      playerPayout: 0,
      refundAmount: refundedAmount,
      isFinal: true,
      state: 'refunded',
    };
  }

  if (closedWithoutEscrow) {
    return {
      bookedAmount,
      serviceAmount: 0,
      platformFee: 0,
      playerPayout: 0,
      refundAmount: 0,
      isFinal: true,
      state: 'not_charged',
    };
  }

  if (escrowStatus === 'PARTIALLY_SETTLED') {
    return {
      bookedAmount,
      serviceAmount: settledAmount,
      platformFee: Math.max(0, settledAmount - payout),
      playerPayout: payout,
      refundAmount: refundedAmount,
      isFinal: true,
      state: 'partially_settled',
    };
  }

  if (escrowStatus === 'SETTLED') {
    return {
      bookedAmount,
      serviceAmount: settledAmount,
      platformFee: Math.max(0, settledAmount - payout),
      playerPayout: payout,
      refundAmount: refundedAmount,
      isFinal: true,
      state: 'settled',
    };
  }

  return {
    bookedAmount,
    serviceAmount: bookedAmount,
    platformFee: estimatedFee,
    playerPayout: estimatedPayout,
    refundAmount: 0,
    isFinal: false,
    state: escrowStatus === 'HELD' ? 'held' : 'not_charged',
  };
};

export const orderMoneyNote = (money: OrderMoneyBreakdown): string => {
  switch (money.state) {
    case 'held':
      return 'Tiền đang được tạm giữ và chưa chuyển cho người chơi. Phí được trừ vào khoản người chơi nhận, không cộng thêm vào giá đặt thuê.';
    case 'settled':
    case 'partially_settled':
      return 'Khoản người chơi nhận có thể đang chờ về ví sau khi hoàn tất đối soát. Phí được trừ vào khoản người chơi nhận, không cộng thêm vào giá đặt thuê.';
    case 'refunded':
      return 'Toàn bộ tiền đã được hoàn lại vì đơn không tiếp tục.';
    case 'not_charged':
      return money.isFinal
        ? 'Đơn đã đóng trước khi giữ tiền nên không phát sinh chi phí.'
        : 'Chưa trừ tiền. Số dự kiến sẽ được tạm giữ khi người chơi nhận đơn.';
    default:
      return '';
  }
};

export const orderExpectedEnd = (
  order: Pick<OrderModel, 'timeStart' | 'timeFinish' | 'totalTimes'>,
): string =>
  isEmptyDate(order.timeStart)
    ? addHours(new Date().toISOString(), order.totalTimes)
    : order.timeFinish;

export const orderEndCountdownTarget = (
  order: Pick<OrderModel, 'timeStart' | 'totalTimes'>,
): string => addHours(order.timeStart, order.totalTimes);

export const orderGameNames = (
  order: Pick<OrderModel, 'gameOfOrders'>,
): string[] => (order.gameOfOrders ?? []).map((item) => item.game?.name ?? '');
