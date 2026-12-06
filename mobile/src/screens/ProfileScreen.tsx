import { format } from 'date-fns';
import React, { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { authApi, SignInMethod, signInMethodsOf } from '../api/authApi';
import { getErrorMessage } from '../api/errors';
import { ChangePasswordSheet } from '../components/ChangePasswordSheet';
import { DeleteAccountSheet } from '../components/DeleteAccountSheet';
import { DisconnectGoogleSheet } from '../components/DisconnectGoogleSheet';
import { EditNameSheet } from '../components/EditNameSheet';
import { SyncCard } from '../components/SyncCard';
import {
  Accent,
  AppText,
  BrutalBox,
  Button,
  IconButton,
  Screen,
  SectionLabel,
  Segmented,
  useConfirm,
  useToast,
} from '../components/ui';
import { APP_VERSION, SUPPORT_EMAIL } from '../config';
import { logout } from '../features/auth/authSlice';
import {
  setMorningSummary,
  setThemeMode,
  ThemeMode,
} from '../features/preferences/preferencesSlice';
import { SUMMARY_HOURS } from '../features/reminders/summary';
import { selectAllTasks, selectDashboard } from '../features/tasks/selectors';
import { CATEGORY_META } from '../features/tasks/taskMeta';
import { clearCompleted } from '../features/tasks/tasksSlice';
import { CATEGORIES } from '../features/tasks/types';
import { useNow } from '../hooks/useNow';
import { useOpenPrivacyPolicy } from '../hooks/useOpenPrivacyPolicy';
import { AppScreenProps } from '../navigation/types';
import { exportData } from '../services/exportData';
import { feedback } from '../services/feedback';
import { reminders } from '../services/reminders';
import { useAppDispatch, useAppSelector } from '../store/hooks';
import { palette, useTheme } from '../theme';

/** "You sign in with Google.", and so on. */
function describeSignIn(methods: SignInMethod[]) {
  const password = methods.includes('password');
  const google = methods.includes('google');
  if (password && google) {
    return 'You sign in with your password or with Google.';
  }
  return google
    ? 'You sign in with Google.'
    : 'You sign in with your email and password.';
}

function StatTile({
  label,
  value,
  color,
}: {
  label: string;
  value: string | number;
  color: string;
}) {
  return (
    <BrutalBox
      color={color}
      style={styles.tile}
      contentStyle={styles.tileFace}
      offset={3}
    >
      <AppText variant="title" color={palette.ink}>
        {value}
      </AppText>
      <AppText variant="label" color={palette.ink} uppercase>
        {label}
      </AppText>
    </BrutalBox>
  );
}

export function ProfileScreen({ navigation }: AppScreenProps<'Profile'>) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const dispatch = useAppDispatch();
  const confirm = useConfirm();
  const toast = useToast();
  const openPrivacyPolicy = useOpenPrivacyPolicy();
  const now = useNow();
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [nameOpen, setNameOpen] = useState(false);
  const [passwordOpen, setPasswordOpen] = useState(false);
  const [googleOpen, setGoogleOpen] = useState(false);
  const [sendingLink, setSendingLink] = useState(false);
  const [exporting, setExporting] = useState(false);
  const pending = useAppSelector(state => state.sync.pending);
  const user = useAppSelector(state => state.auth.user);
  const themeMode = useAppSelector(state => state.preferences.themeMode);
  const summaryHour = useAppSelector(
    state => state.preferences.morningSummary,
  );

  /** Turning the summary on is when DoAll asks to show notifications. */
  const changeSummary = async (choice: string) => {
    const hour = choice === 'off' ? null : Number(choice);
    dispatch(setMorningSummary(hour));
    if (hour === null || !reminders.isAvailable()) {
      return;
    }
    if (!(await reminders.requestPermission())) {
      toast({
        message: 'Notifications are off for DoAll, so the summary stays silent.',
        tone: 'error',
        action: {
          label: 'Settings',
          onPress: () => reminders.openSettings('notifications'),
        },
      });
      return;
    }
    toast({
      message: `Morning summary at ${hour}am, on days with tasks.`,
      tone: 'success',
    });
  };
  const stats = useAppSelector(state => selectDashboard(state, now));
  const tasks = useAppSelector(selectAllTasks);

  // Open tasks per category, for the little bar chart.
  const open = tasks.filter(task => !task.completed);
  const maxPerCategory = Math.max(
    1,
    ...CATEGORIES.map(c => open.filter(task => task.category === c).length),
  );

  const onClearCompleted = async () => {
    const ok = await confirm({
      title: `Clear ${stats.completed} completed?`,
      message: 'Finished tasks will be permanently deleted.',
      confirmLabel: 'Clear',
      destructive: true,
    });
    if (ok) {
      dispatch(clearCompleted())
        .unwrap()
        .then(count =>
          toast({ message: `Cleared ${count} tasks`, tone: 'success' }),
        )
        .catch((message: string) => toast({ message, tone: 'error' }));
    }
  };

  const onExport = async () => {
    setExporting(true);
    try {
      if (await exportData(user)) {
        toast({ message: 'Your tasks are saved.', tone: 'success' });
      }
    } catch (error) {
      toast({
        message: error instanceof Error ? error.message : "Couldn't save",
        tone: 'error',
      });
    } finally {
      setExporting(false);
    }
  };

  const methods = signInMethodsOf(user);
  const hasPassword = methods.includes('password');
  const hasGoogle = methods.includes('google');

  // An account made with Google gets its first password from an emailed
  // link, which proves the address is theirs.
  const onSetPassword = async () => {
    if (!user?.email) {
      return;
    }
    setSendingLink(true);
    try {
      await authApi.forgotPassword(user.email);
      toast({
        message: `We emailed ${user.email} a link to set a password. Log in again after you set it.`,
        tone: 'success',
      });
    } catch (error) {
      toast({ message: getErrorMessage(error), tone: 'error' });
    } finally {
      setSendingLink(false);
    }
  };

  const onSendFeedback = () =>
    feedback
      .email()
      .catch(() =>
        toast({ message: `No email app found. Write to ${SUPPORT_EMAIL}` }),
      );

  const onPlayFeedback = () =>
    feedback
      .openPlayStore()
      .catch(() =>
        toast({ message: "Couldn't open Google Play", tone: 'error' }),
      );

  // Logging out empties this phone's copy, so unsynced changes would be lost.
  const onLogout = async () => {
    const ok = await confirm({
      title: 'Log out?',
      message:
        pending > 0
          ? `${pending} change${
              pending === 1 ? " hasn't" : "s haven't"
            } reached the server yet and will be lost. Sync first, or export your data, to keep ${
              pending === 1 ? 'it' : 'them'
            }.`
          : 'Your tasks stay backed up. You can log back in any time.',
      confirmLabel: 'Log out',
      destructive: pending > 0,
    });
    if (ok) {
      dispatch(logout());
    }
  };

  return (
    <Screen edges={['top']}>
      <View style={styles.header}>
        <IconButton
          icon="arrowLeft"
          label="Back"
          onPress={() => navigation.goBack()}
        />
        <AppText variant="label" color="textMuted" uppercase>
          Profile
        </AppText>
        <View style={styles.spacer} />
      </View>

      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingBottom: insets.bottom + 32 },
        ]}
      >
        <View style={styles.identity}>
          <BrutalBox
            color={palette.lilac}
            radius={26}
            contentStyle={styles.avatar}
          >
            <AppText variant="display" color={palette.ink}>
              {(user?.name ?? '?').charAt(0).toUpperCase()}
            </AppText>
          </BrutalBox>
          <View style={styles.flex}>
            <AppText variant="title" numberOfLines={2}>
              {user?.name}
            </AppText>
            <AppText variant="mono" color="textMuted" numberOfLines={1}>
              {user?.email}
            </AppText>
            {user?.createdAt ? (
              <AppText variant="mono" color="textFaint">
                Member since {format(new Date(user.createdAt), 'MMM yyyy')}
              </AppText>
            ) : null}
          </View>
        </View>

        <SectionLabel style={styles.section}>Backup & sync</SectionLabel>
        <SyncCard />

        <SectionLabel style={styles.section}>Your numbers</SectionLabel>
        <View style={styles.grid}>
          <StatTile label="Total" value={stats.total} color={palette.butter} />
          <StatTile label="Done" value={stats.completed} color={palette.lime} />
          <StatTile label="Open" value={stats.active} color={palette.sky} />
          <StatTile
            label="Overdue"
            value={stats.overdue}
            color={palette.blush}
          />
        </View>
        <BrutalBox style={styles.rateBox} contentStyle={styles.rate} offset={3}>
          <View style={styles.rateTop}>
            <AppText variant="bodyStrong">Completion rate</AppText>
            <AppText variant="heading">
              {Math.round(stats.completionRate * 100)}
              <Accent size={22}>%</Accent>
            </AppText>
          </View>
          <View
            style={[
              styles.track,
              {
                borderColor: t.colors.line,
                backgroundColor: t.colors.surfaceAlt,
              },
            ]}
          >
            <View
              style={[styles.fill, { width: `${stats.completionRate * 100}%` }]}
            />
          </View>
        </BrutalBox>

        <SectionLabel style={styles.section}>Open by category</SectionLabel>
        <View style={styles.bars}>
          {CATEGORIES.map(category => {
            const count = open.filter(
              task => task.category === category,
            ).length;
            return (
              <View key={category} style={styles.barRow}>
                <AppText variant="mono" style={styles.barLabel}>
                  {CATEGORY_META[category].label}
                </AppText>
                <View style={styles.barTrack}>
                  <View
                    style={[
                      styles.bar,
                      count > 0 && styles.barFilled,
                      {
                        width: `${(count / maxPerCategory) * 100}%`,
                        backgroundColor: CATEGORY_META[category].color,
                        borderColor: t.colors.line,
                      },
                    ]}
                  />
                </View>
                <AppText
                  variant="mono"
                  color="textMuted"
                  style={styles.barCount}
                >
                  {count}
                </AppText>
              </View>
            );
          })}
        </View>

        <SectionLabel style={styles.section}>Appearance</SectionLabel>
        <Segmented<ThemeMode>
          value={themeMode}
          onChange={mode => dispatch(setThemeMode(mode))}
          options={[
            { value: 'system', label: 'Auto', icon: 'auto' },
            { value: 'light', label: 'Light', icon: 'sun' },
            { value: 'dark', label: 'Dark', icon: 'moon' },
          ]}
        />

        <SectionLabel style={styles.section}>Reminders</SectionLabel>
        <AppText color="textMuted" style={styles.signIn}>
          Morning summary: one notification a day with how many tasks it
          holds, what comes first and what is overdue.
        </AppText>
        <Segmented<string>
          value={summaryHour === null ? 'off' : String(summaryHour)}
          onChange={choice => {
            changeSummary(choice).catch(() => undefined);
          }}
          options={[
            { value: 'off', label: 'Off' },
            ...SUMMARY_HOURS.map(hour => ({
              value: String(hour),
              label: `${hour} am`,
            })),
          ]}
        />
        <View style={styles.gap} />
        <Button
          title="Reminders not arriving?"
          icon="bell"
          iconPosition="left"
          variant="outline"
          size="md"
          onPress={() => navigation.navigate('Reminders')}
          testID="profile-reminders"
        />

        <SectionLabel style={styles.section}>Help & feedback</SectionLabel>
        <AppText color="textMuted" style={styles.signIn}>
          Found a bug or have an idea? Tell us. The email notes your DoAll
          version, Android version and phone model, to help track problems
          down.
        </AppText>
        <View style={styles.actions}>
          <Button
            title="Send feedback"
            icon="mail"
            iconPosition="left"
            variant="outline"
            size="md"
            onPress={onSendFeedback}
            testID="profile-send-feedback"
          />
          <Button
            title="Feedback on Google Play"
            icon="sparkle"
            iconPosition="left"
            variant="outline"
            size="md"
            onPress={onPlayFeedback}
            testID="profile-play-feedback"
          />
        </View>

        <SectionLabel style={styles.section}>Housekeeping</SectionLabel>
        <View style={styles.actions}>
          <Button
            title={`Clear completed (${stats.completed})`}
            icon="checks"
            iconPosition="left"
            variant="outline"
            size="md"
            disabled={stats.completed === 0}
            onPress={onClearCompleted}
          />
          <Button
            title="Log out"
            icon="logout"
            iconPosition="left"
            variant="danger"
            size="md"
            onPress={onLogout}
          />
        </View>

        <SectionLabel style={styles.section}>Account</SectionLabel>
        <AppText color="textMuted" style={styles.signIn}>
          {describeSignIn(methods)}
          {hasGoogle && !hasPassword
            ? ' Set a password if you ever want to stop using Google.'
            : ''}
        </AppText>
        <View style={styles.actions}>
          <Button
            title="Edit name"
            icon="user"
            iconPosition="left"
            variant="outline"
            size="md"
            onPress={() => setNameOpen(true)}
            testID="profile-edit-name"
          />
          {hasPassword ? (
            <Button
              title="Change password"
              icon="lock"
              iconPosition="left"
              variant="outline"
              size="md"
              onPress={() => setPasswordOpen(true)}
              testID="profile-change-password"
            />
          ) : (
            <Button
              title="Set a password"
              icon="lock"
              iconPosition="left"
              variant="outline"
              size="md"
              loading={sendingLink}
              onPress={onSetPassword}
              testID="profile-set-password"
            />
          )}
          {hasGoogle && hasPassword ? (
            <Button
              title="Disconnect Google"
              icon="x"
              iconPosition="left"
              variant="outline"
              size="md"
              onPress={() => setGoogleOpen(true)}
              testID="profile-disconnect-google"
            />
          ) : null}
        </View>

        <SectionLabel style={styles.section}>Privacy & data</SectionLabel>
        <View style={styles.actions}>
          <Button
            title="Export my data"
            icon="download"
            iconPosition="left"
            variant="outline"
            size="md"
            loading={exporting}
            onPress={onExport}
            testID="profile-export"
          />
          <Button
            title="Privacy policy"
            icon="lock"
            iconPosition="left"
            variant="outline"
            size="md"
            onPress={openPrivacyPolicy}
            testID="profile-privacy-policy"
          />
          <Button
            title="Delete account"
            icon="trash"
            iconPosition="left"
            variant="outline"
            size="md"
            onPress={() => setDeleteOpen(true)}
            testID="profile-delete-account"
          />
        </View>

        <AppText
          variant="mono"
          color="textFaint"
          align="center"
          style={styles.version}
        >
          {`DoAll ${APP_VERSION} · ink, paper & a smart sort`}
        </AppText>
      </ScrollView>

      <EditNameSheet visible={nameOpen} onClose={() => setNameOpen(false)} />
      <ChangePasswordSheet
        visible={passwordOpen}
        onClose={() => setPasswordOpen(false)}
      />
      <DisconnectGoogleSheet
        visible={googleOpen}
        onClose={() => setGoogleOpen(false)}
      />
      <DeleteAccountSheet
        visible={deleteOpen}
        onClose={() => setDeleteOpen(false)}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 8,
  },
  spacer: { width: 47 },
  content: { padding: 20 },
  identity: { flexDirection: 'row', alignItems: 'center', gap: 18 },
  avatar: {
    width: 88,
    height: 88,
    alignItems: 'center',
    justifyContent: 'center',
  },
  section: { marginTop: 30 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  tile: { width: '47%', flexGrow: 1 },
  tileFace: { padding: 14, gap: 2 },
  rateBox: { marginTop: 12 },
  rate: { padding: 14, gap: 10 },
  rateTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  track: { height: 16, borderRadius: 8, borderWidth: 2, overflow: 'hidden' },
  fill: { height: '100%', backgroundColor: palette.lime },
  bars: { gap: 10 },
  barRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  barLabel: { width: 74 },
  barTrack: { flex: 1, height: 16 },
  bar: { height: 16, borderRadius: 5, minWidth: 4 },
  barFilled: { borderWidth: 1.5 },
  barCount: { width: 24, textAlign: 'right' },
  actions: { gap: 12 },
  gap: { height: 12 },
  signIn: { marginBottom: 14 },
  version: { marginTop: 36 },
});
