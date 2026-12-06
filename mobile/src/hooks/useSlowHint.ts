import { useEffect, useState } from 'react';

/**
 * True once `active` has stayed true for `delayMs`, false again as soon as it
 * turns false. For "still working…" hints that only matter when a request is
 * unusually slow, such as the free-tier server waking up.
 */
export function useSlowHint(active: boolean, delayMs = 5_000): boolean {
  const [slow, setSlow] = useState(false);

  useEffect(() => {
    if (!active) {
      setSlow(false);
      return;
    }
    const timer = setTimeout(() => setSlow(true), delayMs);
    return () => clearTimeout(timer);
  }, [active, delayMs]);

  return slow;
}
