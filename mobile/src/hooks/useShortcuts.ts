import { NavigationContainerRefWithCurrent } from '@react-navigation/native';
import { useEffect, useState } from 'react';
import { Linking } from 'react-native';
import { setView } from '../features/tasks/tasksSlice';
import { AppStackParamList } from '../navigation/types';
import { useAppDispatch, useAppSelector } from '../store/hooks';

/** What the long-press shortcuts on the app icon ask for. */
export type Shortcut = 'new-task' | 'today';

/**
 * The shortcut a doall://shortcut/… link names (android/app/src/main/res/
 * xml/shortcuts.xml), or null for any other link.
 */
export function parseShortcut(url: string | null | undefined): Shortcut | null {
  const match = /^doall:\/\/shortcut\/(new-task|today)\/?$/.exec(url ?? '');
  return match ? (match[1] as Shortcut) : null;
}

/**
 * Opens what an app icon shortcut asked for: the new task editor, or Today.
 * Works whether the shortcut started DoAll or brought it forward, and waits
 * until the user is signed in and the task list has loaded.
 */
export function useShortcuts(
  navigation: NavigationContainerRefWithCurrent<AppStackParamList>,
) {
  const dispatch = useAppDispatch();
  const loaded = useAppSelector(
    state =>
      state.auth.status === 'signedIn' && state.tasks.status === 'succeeded',
  );
  const [pending, setPending] = useState<Shortcut | null>(null);

  useEffect(() => {
    Linking.getInitialURL()
      .then(url => setPending(parseShortcut(url)))
      .catch(() => undefined);
    const subscription = Linking.addEventListener('url', ({ url }) =>
      setPending(parseShortcut(url)),
    );
    return () => subscription.remove();
  }, []);

  useEffect(() => {
    if (!pending || !loaded || !navigation.isReady()) {
      return;
    }
    setPending(null);
    if (pending === 'today') {
      dispatch(setView('today'));
      navigation.navigate('Home');
    } else {
      navigation.navigate('TaskEditor');
    }
  }, [pending, loaded, navigation, dispatch]);
}
