import { useEffect, useState } from "react";

export interface CountdownValue {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
}

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Counts down to the next occurrence of a repeating N-day cycle that began
 * on `startDate`. Once the cycle elapses, it immediately restarts, looping
 * indefinitely without any manual reset.
 */
export function useCountdown(startDate: Date, cycleDays: number): CountdownValue {
  const cycleMs = cycleDays * DAY_MS;

  const computeRemaining = (): number => {
    const now = Date.now();
    const start = startDate.getTime();
    const elapsed = now - start;
    // How far we are into the current cycle (always in [0, cycleMs)),
    // even if `now` is before `startDate` or many cycles past it.
    const intoCycle = ((elapsed % cycleMs) + cycleMs) % cycleMs;
    return cycleMs - intoCycle;
  };

  const [remainingMs, setRemainingMs] = useState<number>(computeRemaining);

  useEffect(() => {
    const tick = () => setRemainingMs(computeRemaining());
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [startDate.getTime(), cycleDays]);

  const totalSeconds = Math.max(0, Math.floor(remainingMs / 1000));
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  return { days, hours, minutes, seconds };
}
