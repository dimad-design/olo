import { useEffect } from 'react';

/**
 * Keeps the phone screen on while `active`. During a voice lesson the child writes on paper and
 * may not touch the phone for minutes; a locked screen suspends the page, the agent waits
 * REJOIN_GRACE_SECONDS for it and then ends the lesson. Browsers without the Wake Lock API
 * (Safari before 16.4) just keep their usual screen timeout.
 */
export function useWakeLock(active: boolean): void {
  useEffect(() => {
    if (!active || !('wakeLock' in navigator)) return;
    let lock: WakeLockSentinel | undefined;
    let stopped = false;

    const request = async () => {
      if (document.visibilityState !== 'visible' || (lock && !lock.released)) return;
      try {
        lock = await navigator.wakeLock.request('screen');
        if (stopped) void lock.release();
      } catch (e) {
        // Low battery mode or a policy can refuse it; the lesson goes on without it.
        console.warn('Could not keep the screen on', e);
      }
    };

    // The browser drops the lock whenever the tab is hidden; take it again on return.
    const onVisibility = () => void request();
    document.addEventListener('visibilitychange', onVisibility);
    void request();
    return () => {
      stopped = true;
      document.removeEventListener('visibilitychange', onVisibility);
      void lock?.release();
    };
  }, [active]);
}
