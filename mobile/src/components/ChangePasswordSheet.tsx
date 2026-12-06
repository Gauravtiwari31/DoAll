import React, { useState } from 'react';
import { AccessibilityInfo, StyleSheet, View } from 'react-native';
import { changePassword } from '../features/auth/authSlice';
import { newPasswordProblem } from '../features/auth/validation';
import { useAppDispatch } from '../store/hooks';
import { PasswordToggle } from './PasswordToggle';
import { AppText, Banner, Button, Sheet, TextField, useToast } from './ui';

/**
 * A new password, confirmed with the current one. Other phones are signed
 * out by the server; this one carries on with fresh tokens.
 */
export function ChangePasswordSheet({
  visible,
  onClose,
}: {
  visible: boolean;
  onClose: () => void;
}) {
  const dispatch = useAppDispatch();
  const toast = useToast();
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [show, setShow] = useState(false);
  const [currentError, setCurrentError] = useState<string | null>(null);
  const [nextError, setNextError] = useState<string | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const reset = () => {
    setCurrent('');
    setNext('');
    setShow(false);
    setCurrentError(null);
    setNextError(null);
    setServerError(null);
  };

  const close = () => {
    if (saving) {
      return;
    }
    reset();
    onClose();
  };

  const save = async () => {
    const missing = current ? null : 'Enter your current password';
    const problem = newPasswordProblem(next) ?? null;
    setCurrentError(missing);
    setNextError(problem);
    setServerError(null);
    if (missing || problem) {
      return;
    }
    setSaving(true);
    const result = await dispatch(
      changePassword({ currentPassword: current, newPassword: next }),
    );
    setSaving(false);
    if (changePassword.fulfilled.match(result)) {
      reset();
      onClose();
      toast({
        message: 'Password changed. Other phones are signed out.',
        tone: 'success',
      });
      return;
    }
    const message = result.payload ?? "Couldn't change your password";
    if (result.meta.wrongPassword) {
      setCurrentError(message);
    } else {
      setServerError(message);
    }
    AccessibilityInfo.announceForAccessibility(message);
  };

  const toggle = (
    <PasswordToggle visible={show} onToggle={() => setShow(v => !v)} />
  );

  return (
    <Sheet visible={visible} onClose={close} title="Change password">
      <View style={styles.body}>
        <TextField
          label="Current password"
          icon="lock"
          value={current}
          onChangeText={value => {
            setCurrent(value);
            setCurrentError(null);
          }}
          error={currentError}
          secureTextEntry={!show}
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="current-password"
          textContentType="password"
          editable={!saving}
          right={toggle}
          testID="change-password-current"
        />
        <TextField
          label="New password"
          icon="lock"
          value={next}
          onChangeText={value => {
            setNext(value);
            setNextError(null);
          }}
          error={nextError}
          hint={nextError ? undefined : '8+ characters, a letter and a number'}
          secureTextEntry={!show}
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="new-password"
          textContentType="newPassword"
          returnKeyType="done"
          onSubmitEditing={save}
          editable={!saving}
          testID="change-password-new"
        />
        <AppText variant="caption" color="textMuted">
          Your other phones will be signed out and need the new password.
        </AppText>
        {serverError ? <Banner message={serverError} /> : null}
        <View style={styles.actions}>
          <Button
            title="Cancel"
            variant="outline"
            size="md"
            onPress={close}
            disabled={saving}
            style={styles.flex}
          />
          <Button
            title="Change"
            variant="dark"
            size="md"
            onPress={save}
            loading={saving}
            style={styles.flex}
            testID="change-password-save"
          />
        </View>
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  body: { gap: 16 },
  actions: { flexDirection: 'row', gap: 12 },
  flex: { flex: 1 },
});
