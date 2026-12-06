import React, { useState } from 'react';
import { AccessibilityInfo, Linking, StyleSheet, View } from 'react-native';
import { disconnectGoogle } from '../features/auth/authSlice';
import { useAppDispatch } from '../store/hooks';
import { PasswordToggle } from './PasswordToggle';
import { AppText, Banner, Button, Sheet, TextField, useToast } from './ui';

/** Where a Google account lists, and removes, the apps it signed in to. */
export const GOOGLE_CONNECTIONS_URL =
  'https://myaccount.google.com/connections';

/**
 * Stops the account from signing in with Google, confirmed with the
 * password. DoAll keeps no Google tokens, so there is nothing else to revoke
 * on our side; removing DoAll from the Google account's own list is linked.
 */
export function DisconnectGoogleSheet({
  visible,
  onClose,
}: {
  visible: boolean;
  onClose: () => void;
}) {
  const dispatch = useAppDispatch();
  const toast = useToast();
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);
  const [working, setWorking] = useState(false);

  const reset = () => {
    setPassword('');
    setShow(false);
    setPasswordError(null);
    setServerError(null);
  };

  const close = () => {
    if (working) {
      return;
    }
    reset();
    onClose();
  };

  const submit = async () => {
    if (!password) {
      setPasswordError('Enter your password');
      return;
    }
    setPasswordError(null);
    setServerError(null);
    setWorking(true);
    const result = await dispatch(disconnectGoogle(password));
    setWorking(false);
    if (disconnectGoogle.fulfilled.match(result)) {
      reset();
      onClose();
      toast({
        message: 'Google disconnected. Sign in with your password now.',
        tone: 'success',
      });
      return;
    }
    const message = result.payload ?? "Couldn't disconnect Google";
    if (result.meta.wrongPassword) {
      setPasswordError(message);
    } else {
      setServerError(message);
    }
    AccessibilityInfo.announceForAccessibility(message);
  };

  const openGoogleConnections = () =>
    Linking.openURL(GOOGLE_CONNECTIONS_URL).catch(() =>
      setServerError(`Couldn't open ${GOOGLE_CONNECTIONS_URL}`),
    );

  return (
    <Sheet visible={visible} onClose={close} title="Disconnect Google?">
      <View style={styles.body}>
        <AppText color="textMuted">
          You'll sign in with your email and password only. Your tasks stay as
          they are, and you can connect Google again any time with Continue
          with Google.
        </AppText>
        <TextField
          label="Password"
          icon="lock"
          value={password}
          onChangeText={value => {
            setPassword(value);
            setPasswordError(null);
          }}
          error={passwordError}
          hint={passwordError ? undefined : 'Enter your password to confirm'}
          placeholder="Your password"
          secureTextEntry={!show}
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="current-password"
          textContentType="password"
          returnKeyType="done"
          onSubmitEditing={submit}
          editable={!working}
          right={
            <PasswordToggle visible={show} onToggle={() => setShow(v => !v)} />
          }
          testID="disconnect-google-password"
        />
        {serverError ? <Banner message={serverError} /> : null}
        <View style={styles.actions}>
          <Button
            title="Cancel"
            variant="outline"
            size="md"
            onPress={close}
            disabled={working}
            style={styles.flex}
          />
          <Button
            title="Disconnect"
            variant="danger"
            size="md"
            onPress={submit}
            loading={working}
            style={styles.flex}
            testID="disconnect-google-confirm"
          />
        </View>
        <Button
          title="Remove DoAll from my Google account"
          variant="outline"
          size="md"
          onPress={openGoogleConnections}
          testID="disconnect-google-connections"
        />
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  body: { gap: 16 },
  actions: { flexDirection: 'row', gap: 12 },
  flex: { flex: 1 },
});
