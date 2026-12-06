import React, { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { updateName } from '../features/auth/authSlice';
import { useAppDispatch, useAppSelector } from '../store/hooks';
import { Banner, Button, Sheet, TextField, useToast } from './ui';

/** Changes the name DoAll greets you with. */
export function EditNameSheet({
  visible,
  onClose,
}: {
  visible: boolean;
  onClose: () => void;
}) {
  const dispatch = useAppDispatch();
  const toast = useToast();
  const current = useAppSelector(state => state.auth.user?.name ?? '');
  const [name, setName] = useState(current);
  const [error, setError] = useState<string | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Start from the current name every time the sheet opens.
  useEffect(() => {
    if (visible) {
      setName(current);
      setError(null);
      setServerError(null);
    }
  }, [visible, current]);

  const save = async () => {
    const trimmed = name.trim();
    if (trimmed.length < 2 || trimmed.length > 50) {
      setError('Name must be 2–50 characters');
      return;
    }
    if (trimmed === current) {
      onClose();
      return;
    }
    setSaving(true);
    setServerError(null);
    const result = await dispatch(updateName(trimmed));
    setSaving(false);
    if (updateName.fulfilled.match(result)) {
      onClose();
      toast({ message: 'Name updated', tone: 'success' });
    } else {
      setServerError(result.payload ?? "Couldn't save your name");
    }
  };

  return (
    <Sheet
      visible={visible}
      onClose={() => !saving && onClose()}
      title="Your name"
    >
      <View style={styles.body}>
        <TextField
          label="Name"
          icon="user"
          value={name}
          onChangeText={value => {
            setName(value);
            setError(null);
          }}
          error={error}
          placeholder="What should DoAll call you?"
          autoCapitalize="words"
          autoComplete="name"
          textContentType="name"
          returnKeyType="done"
          onSubmitEditing={save}
          maxLength={50}
          editable={!saving}
          testID="edit-name-input"
        />
        {serverError ? <Banner message={serverError} /> : null}
        <View style={styles.actions}>
          <Button
            title="Cancel"
            variant="outline"
            size="md"
            onPress={onClose}
            disabled={saving}
            style={styles.flex}
          />
          <Button
            title="Save"
            variant="dark"
            size="md"
            onPress={save}
            loading={saving}
            style={styles.flex}
            testID="edit-name-save"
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
