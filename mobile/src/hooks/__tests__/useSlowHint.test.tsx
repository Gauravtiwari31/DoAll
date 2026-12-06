import React from 'react';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { useSlowHint } from '../useSlowHint';

let latest = false;

function Probe({ active }: { active: boolean }) {
  latest = useSlowHint(active, 5_000);
  return null;
}

describe('useSlowHint', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('turns on only after the request has run for the delay', () => {
    let renderer!: ReactTestRenderer.ReactTestRenderer;
    act(() => {
      renderer = ReactTestRenderer.create(<Probe active />);
    });
    act(() => jest.advanceTimersByTime(4_999));
    expect(latest).toBe(false);
    act(() => jest.advanceTimersByTime(1));
    expect(latest).toBe(true);

    // The request finished: the hint goes away at once.
    act(() => renderer.update(<Probe active={false} />));
    expect(latest).toBe(false);
  });

  it('never shows for a request that finishes quickly', () => {
    let renderer!: ReactTestRenderer.ReactTestRenderer;
    act(() => {
      renderer = ReactTestRenderer.create(<Probe active />);
    });
    act(() => jest.advanceTimersByTime(2_000));
    act(() => renderer.update(<Probe active={false} />));
    act(() => jest.advanceTimersByTime(10_000));
    expect(latest).toBe(false);
  });
});
