import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_APP_CONFIG } from '../../src/config/types';
import { useLiveConfig } from '../../src/config/useLiveConfig';
import { createFakeBridge } from '../testUtils/fakeBridge';

describe('status message after a live reload', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  const advance = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));

  async function renderLoadedConfig() {
    const fake = createFakeBridge();
    const hook = renderHook(() => useLiveConfig(fake.bridge));
    await advance(0);
    const reload = () =>
      act(() => fake.emitConfigChanged({ config: DEFAULT_APP_CONFIG, error: null }));
    return { hook, reload };
  }

  it('clears 4 seconds after the reload', async () => {
    const { hook, reload } = await renderLoadedConfig();
    reload();

    await advance(3999);
    expect(hook.result.current.statusMessage).toBe('Config reloaded');
    await advance(1);
    expect(hook.result.current.statusMessage).toBeNull();
  });

  it('restarts the 4 seconds when the same message is shown again', async () => {
    const { hook, reload } = await renderLoadedConfig();
    reload();
    await advance(3000);
    reload();

    await advance(3000);

    expect(hook.result.current.statusMessage).toBe('Config reloaded');
  });
});
