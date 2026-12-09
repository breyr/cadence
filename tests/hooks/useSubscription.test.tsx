import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { useSubscription } from '../../src/hooks/useSubscription';

describe('useSubscription', () => {
  it('unsubscribes on unmount', async () => {
    const stop = vi.fn();
    const subscribe = () => Promise.resolve(stop);
    const hook = renderHook(() => useSubscription(subscribe));
    await act(async () => {});
    expect(stop).not.toHaveBeenCalled();

    hook.unmount();

    expect(stop).toHaveBeenCalledOnce();
  });

  it('unsubscribes when the subscription resolves after unmount', async () => {
    const stop = vi.fn();
    let resolve!: (unsubscribe: () => void) => void;
    const pending = new Promise<() => void>((done) => {
      resolve = done;
    });
    const subscribe = () => pending;
    const hook = renderHook(() => useSubscription(subscribe));
    hook.unmount();

    await act(async () => resolve(stop));

    expect(stop).toHaveBeenCalledOnce();
  });

  it('subscribes only once a subscribe function is given', async () => {
    const subscribe = vi.fn(() => Promise.resolve(() => {}));
    const hook = renderHook(({ enabled }) => useSubscription(enabled ? subscribe : null), {
      initialProps: { enabled: false },
    });
    expect(subscribe).not.toHaveBeenCalled();

    await act(async () => hook.rerender({ enabled: true }));

    expect(subscribe).toHaveBeenCalledOnce();
  });
});
