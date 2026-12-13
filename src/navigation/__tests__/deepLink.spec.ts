import type { OrderModel } from '@/api/types';
import { orderRouteFor } from '../deepLink';

const orderWithStatus = (status: string): OrderModel =>
  ({ status } as unknown as OrderModel);

describe('orderRouteFor', () => {
  it('opens every Scheduled booking on the one action screen', () => {
    expect(orderRouteFor(orderWithStatus('Scheduled'), 'order-1')).toEqual({
      pathname: '/end-order/[orderId]',
      params: { orderId: 'order-1' },
    });
  });

  it('keeps a reconciliation in the action screen and a past order read-only', () => {
    expect(orderRouteFor(orderWithStatus('Disputed'), 'order-2').pathname).toBe(
      '/end-order/[orderId]',
    );
    expect(orderRouteFor(orderWithStatus('Finish'), 'order-3').pathname).toBe(
      '/history/[orderId]',
    );
  });

  it('routes a running session to its live stage', () => {
    expect(orderRouteFor(orderWithStatus('Starting'), 'order-4')).toEqual({
      pathname: '/hiring-stage/[orderId]',
      params: { orderId: 'order-4' },
    });
  });
});
