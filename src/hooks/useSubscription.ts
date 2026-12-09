import { useEffect } from 'react';

/**
 * Keeps a subscription to an external event source open while mounted.
 *
 * Pass a memoized `subscribe`, since a new function resubscribes, or `null` to stay unsubscribed.
 * A subscription that resolves after cleanup is closed immediately.
 */
export function useSubscription(subscribe: (() => Promise<() => void>) | null): void {
  useEffect(() => {
    if (!subscribe) return;
    let active = true;
    let unsubscribe: (() => void) | null = null;
    void subscribe()
      .then((stop) => {
        if (active) {
          unsubscribe = stop;
        } else {
          stop();
        }
      })
      .catch((error: unknown) => {
        console.error('Unable to subscribe:', error);
      });
    return () => {
      active = false;
      unsubscribe?.();
    };
  }, [subscribe]);
}
