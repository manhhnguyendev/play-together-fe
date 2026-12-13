import { orderMoneyBreakdown } from '@/features/orders/status';

type MoneyInput = Parameters<typeof orderMoneyBreakdown>[0];

const order = (part: Partial<MoneyInput> = {}): MoneyInput => ({
  totalPrices: 200_000,
  playerPayout: 180_000,
  settledAmount: 200_000,
  refundedAmount: 0,
  percentSub: 0.1,
  escrowStatus: 'SETTLED',
  status: 'SETTLED',
  ...part,
});

describe('orderMoneyBreakdown', () => {
  it('shows the booked price, actual service, fee and payout for a full settlement', () => {
    expect(orderMoneyBreakdown(order())).toEqual({
      bookedAmount: 200_000,
      serviceAmount: 200_000,
      platformFee: 20_000,
      playerPayout: 180_000,
      refundAmount: 0,
      isFinal: true,
      state: 'settled',
    });
  });

  it('uses the escrow settlement amount for an early finish and shows the refund', () => {
    expect(
      orderMoneyBreakdown(
        order({
          totalPrices: 80_000,
          playerPayout: 50_400,
          settledAmount: 56_000,
          refundedAmount: 24_000,
          escrowStatus: 'PARTIALLY_SETTLED',
          status: 'ENDED_EARLY',
        }),
      ),
    ).toEqual({
      bookedAmount: 80_000,
      serviceAmount: 56_000,
      platformFee: 5_600,
      playerPayout: 50_400,
      refundAmount: 24_000,
      isFinal: true,
      state: 'partially_settled',
    });
  });

  it('does not reconstruct a rounded small settlement from the payout', () => {
    const money = orderMoneyBreakdown(
      order({
        totalPrices: 10,
        playerPayout: 4,
        settledAmount: 5,
        refundedAmount: 5,
        escrowStatus: 'PARTIALLY_SETTLED',
        status: 'ENDED_EARLY',
      }),
    );
    expect(money.serviceAmount).toBe(5);
    expect(money.platformFee).toBe(1);
    expect(money.refundAmount).toBe(5);
  });

  it('shows a full refund without inventing service earnings', () => {
    expect(
      orderMoneyBreakdown(
        order({
          playerPayout: 0,
          settledAmount: 0,
          refundedAmount: 200_000,
          escrowStatus: 'REFUNDED',
          status: 'Cancel',
        }),
      ),
    ).toEqual({
      bookedAmount: 200_000,
      serviceAmount: 0,
      platformFee: 0,
      playerPayout: 0,
      refundAmount: 200_000,
      isFinal: true,
      state: 'refunded',
    });
  });

  it('shows zero actual cost when a closed order never held money', () => {
    expect(
      orderMoneyBreakdown(
        order({
          playerPayout: null,
          settledAmount: null,
          refundedAmount: null,
          escrowStatus: 'NONE',
          status: 'OverTime',
        }),
      ),
    ).toEqual({
      bookedAmount: 200_000,
      serviceAmount: 0,
      platformFee: 0,
      playerPayout: 0,
      refundAmount: 0,
      isFinal: true,
      state: 'not_charged',
    });
  });

  it('labels held money as an estimate rather than final earnings', () => {
    expect(
      orderMoneyBreakdown(
        order({
          playerPayout: null,
          settledAmount: 0,
          refundedAmount: 0,
          escrowStatus: 'HELD',
          status: 'Starting',
        }),
      ),
    ).toEqual({
      bookedAmount: 200_000,
      serviceAmount: 200_000,
      platformFee: 20_000,
      playerPayout: 180_000,
      refundAmount: 0,
      isFinal: false,
      state: 'held',
    });
  });

  it('labels a proposed order as not charged', () => {
    const money = orderMoneyBreakdown(
      order({
        playerPayout: null,
        settledAmount: null,
        refundedAmount: null,
        escrowStatus: 'NONE',
        status: 'Processing',
      }),
    );
    expect(money.isFinal).toBe(false);
    expect(money.state).toBe('not_charged');
    expect(money.playerPayout).toBe(180_000);
  });
});
