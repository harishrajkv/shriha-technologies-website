import { AsyncLocalStorage } from "node:async_hooks";

const currentDeliveries = new AsyncLocalStorage<Promise<boolean>[]>();

export function trackAuthEmailDelivery(delivery: Promise<void>) {
  const deliveries = currentDeliveries.getStore();
  if (deliveries) {
    deliveries.push(delivery.then(() => true, () => false));
  }
  return delivery;
}

export async function withAuthEmailDeliveryTracking<T>(
  operation: () => Promise<T>,
) {
  const deliveries: Promise<boolean>[] = [];
  let result: T;

  try {
    result = await currentDeliveries.run(deliveries, operation);
  } catch (error) {
    await Promise.all(deliveries);
    throw error;
  }

  const outcomes = await Promise.all(deliveries);
  return {
    result,
    deliveryFailed: outcomes.some((succeeded) => !succeeded),
  };
}
