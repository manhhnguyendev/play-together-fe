import { useEffect, useState } from 'react';
import { countdownSeconds } from '@/lib/format';

export function useCountdown(target?: string | null): number {
  const [, setTick] = useState(0);

  useEffect(() => {
    if (!target) return;
    const expiresAt = new Date(target).getTime();
    if (!Number.isFinite(expiresAt) || expiresAt <= Date.now()) return;

    const id = setInterval(() => {
      setTick((value) => value + 1);
      if (Date.now() >= expiresAt) clearInterval(id);
    }, 1000);
    return () => clearInterval(id);
  }, [target]);

  if (!target) return 0;
  return countdownSeconds(target, new Date().getTime());
}
