import { parseShortcut } from '../useShortcuts';

describe('parseShortcut', () => {
  it('reads the app icon shortcuts', () => {
    expect(parseShortcut('doall://shortcut/new-task')).toBe('new-task');
    expect(parseShortcut('doall://shortcut/today')).toBe('today');
    expect(parseShortcut('doall://shortcut/today/')).toBe('today');
  });

  it('ignores any other link', () => {
    expect(parseShortcut(null)).toBeNull();
    expect(parseShortcut(undefined)).toBeNull();
    expect(parseShortcut('doall://shortcut/delete-all')).toBeNull();
    expect(parseShortcut('https://example.com/shortcut/today')).toBeNull();
    expect(parseShortcut('doall://shortcut/today?x=1')).toBeNull();
  });
});
