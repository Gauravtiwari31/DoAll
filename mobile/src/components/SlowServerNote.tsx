import React from 'react';
import { useSlowHint } from '../hooks/useSlowHint';
import { Banner } from './ui';

/**
 * Shown under a sign-in button when the request is still going after a few
 * seconds. The hosted server is on a free plan that sleeps when idle and
 * takes up to a minute to wake, which otherwise looks like a frozen app.
 */
export function SlowServerNote({ active }: { active: boolean }) {
  const slow = useSlowHint(active);
  if (!slow) {
    return null;
  }
  return (
    <Banner
      tone="info"
      message="Still connecting… If DoAll's server was asleep, it can take up to a minute to wake up. Please keep the app open."
    />
  );
}
