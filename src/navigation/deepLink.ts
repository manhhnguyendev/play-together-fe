import type { Href } from 'expo-router';
import { orderService } from '@/api/services/orders';
import type { OrderModel } from '@/api/types';
import {
  isAwaitingReconciliation,
  isBookedSession,
  isLiveSession,
} from '@/features/orders/status';

type Navigator = { push: (href: Href) => void };

type OrderRoute =
  | { pathname: '/end-order/[orderId]'; params: { orderId: string } }
  | { pathname: '/hiring-stage/[orderId]'; params: { orderId: string } }
  | { pathname: '/history/[orderId]'; params: { orderId: string } };

const ORDER_PATH = /^\/orders\/([\da-f-]+)$/i;
const CHARITY_PATH = /^\/charities\/([\da-f-]+)$/i;

/** The order a `referenceUrl` points at, when it points at an order at all. */
export function orderIdOfReference(referenceUrl: string | null | undefined): string | null {
  return referenceUrl?.match(ORDER_PATH)?.[1] ?? null;
}

/**
 * The API writes `referenceUrl` as a resource path (`/orders/:id`), which is not
 * an Expo route, so every notification would otherwise be a dead end. Screens
 * that exist in the app get mapped; anything else stays a read-marker.
 */
export function routeOfReference(referenceUrl: string | null | undefined): Href | null {
  if (!referenceUrl) return null;

  const charity = referenceUrl.match(CHARITY_PATH);
  if (charity) return { pathname: '/charity/[charityId]', params: { charityId: charity[1] } };

  const statics: Record<string, Href> = {
    '/feedback/me': '/feedback',
    '/users/me': '/personal',
    '/notifications': '/notifications',
    '/charity': '/charity',
    '/history': '/history',
  };
  return statics[referenceUrl] ?? null;
}

/** A scheduled booking has one action screen even before its start time arrives. */
export const orderRouteFor = (order: OrderModel, orderId: string): OrderRoute => {
  if (isBookedSession(order) || isAwaitingReconciliation(order)) {
    return { pathname: '/end-order/[orderId]', params: { orderId } };
  }
  if (isLiveSession(order)) {
    return { pathname: '/hiring-stage/[orderId]', params: { orderId } };
  }
  return { pathname: '/history/[orderId]', params: { orderId } };
};

/**
 * Shared by the history list and a notification tap so the two entries cannot
 * drift apart on which screen an order should open. The order's status—not the
 * current clock—decides the destination.
 */
export async function openOrderById(orderId: string, router: Navigator): Promise<void> {
  try {
    const order = (await orderService.getById(orderId)).content;
    router.push(orderRouteFor(order, orderId));
  } catch {
    router.push({ pathname: '/history/[orderId]', params: { orderId } });
  }
}
