import { createAsyncThunk, createSlice, PayloadAction } from '@reduxjs/toolkit';
import {
  authApi,
  Credentials,
  DeletionConfirmation,
  GoogleSignIn,
  PasswordChange,
  Registration,
  User,
} from '../../api/authApi';
import {
  getErrorMessage,
  googleLinkEmail,
  isForbidden,
  isNetworkError,
} from '../../api/errors';
import { getTaskStore } from '../../db';
import { googleSignIn } from '../../services/googleSignIn';
import { reminders } from '../../services/reminders';
import { session } from '../../services/session';
import { STORAGE_KEYS, storage } from '../../services/storage';

/**
 * - `restoring`: app just launched, checking for a saved session (splash screen)
 * - `signedOut`: show the auth stack
 * - `signedIn`:  show the app
 */
export type AuthStatus = 'restoring' | 'signedOut' | 'signedIn';

export interface AuthState {
  status: AuthStatus;
  user: User | null;
  /** A login/register request is in flight. */
  submitting: boolean;
  /** Shown once on the login screen, e.g. after the session expired. */
  notice: string | null;
}

const initialState: AuthState = {
  status: 'restoring',
  user: null,
  submitting: false,
  notice: null,
};

/** On launch: reuse saved tokens if they are still accepted by the server. */
export const restoreSession = createAsyncThunk<User | null>(
  'auth/restore',
  async () => {
    const saved = await session.restore();
    if (!saved) {
      return null;
    }
    try {
      const user = await authApi.me(); // refreshes the access token if needed
      await storage.set(STORAGE_KEYS.user, user);
      return user;
    } catch (error) {
      // Offline? Trust the cached profile so the app still opens.
      if (isNetworkError(error)) {
        return storage.get<User>(STORAGE_KEYS.user);
      }
      await session.clear();
      return null;
    }
  },
);

const completeSignIn = async ({
  user,
  tokens,
}: Awaited<ReturnType<typeof authApi.login>>) => {
  await session.save(tokens);
  await storage.set(STORAGE_KEYS.user, user);
  return user;
};

export const login = createAsyncThunk<
  User,
  Credentials,
  { rejectValue: string }
>('auth/login', async (credentials, { rejectWithValue }) => {
  try {
    return await completeSignIn(await authApi.login(credentials));
  } catch (error) {
    return rejectWithValue(getErrorMessage(error));
  }
});

export const register = createAsyncThunk<
  User,
  Registration,
  { rejectValue: string }
>('auth/register', async (registration, { rejectWithValue }) => {
  try {
    return await completeSignIn(await authApi.register(registration));
  } catch (error) {
    return rejectWithValue(getErrorMessage(error));
  }
});

/**
 * Signs in with an ID token from Google's account chooser; the first time,
 * that creates the account. When an email/password account already uses the
 * address, the server wants its password once: `meta.linkEmail` is then that
 * address, and the same token is sent again with `password`.
 */
export const signInWithGoogle = createAsyncThunk<
  User,
  GoogleSignIn,
  {
    rejectValue: string;
    rejectedMeta: { linkEmail: string | null; wrongPassword: boolean };
  }
>('auth/google', async (body, { rejectWithValue }) => {
  try {
    return await completeSignIn(await authApi.google(body));
  } catch (error) {
    return rejectWithValue(getErrorMessage(error), {
      linkEmail: googleLinkEmail(error),
      wrongPassword: isForbidden(error),
    });
  }
});

/**
 * Drops the tokens, the cached profile, the tasks on the phone and their
 * reminders, and lets Google forget the account chosen last time.
 */
const forgetSession = async () => {
  await session.clear();
  await storage.remove(STORAGE_KEYS.user);
  await googleSignIn.signOut();
  await reminders.clear().catch(() => undefined);
  await getTaskStore()
    .then(store => store.clear())
    .catch(() => undefined);
};

/**
 * Revokes the refresh token server-side (best effort) and forgets everything
 * locally, including changes not yet synced: the profile screen warns first.
 */
export const logout = createAsyncThunk('auth/logout', async () => {
  const current = session.get();
  if (current) {
    await authApi.logout(current.refreshToken).catch(() => undefined);
  }
  await forgetSession();
});

/**
 * Permanently deletes the account and all its tasks, then forgets the session
 * like logout. The user confirms with the password, or with Google for an
 * account without one. The server answers a wrong password with 403 (a 401
 * would make the client refresh the token), flagged as `meta.wrongPassword`
 * so the form can show it on the password field.
 */
export const deleteAccount = createAsyncThunk<
  void,
  DeletionConfirmation,
  { rejectValue: string; rejectedMeta: { wrongPassword: boolean } }
>('auth/deleteAccount', async (confirmation, { rejectWithValue }) => {
  try {
    await authApi.deleteAccount(confirmation);
  } catch (error) {
    return rejectWithValue(getErrorMessage(error), {
      wrongPassword: isForbidden(error) && 'password' in confirmation,
    });
  }
  await forgetSession();
});

/**
 * Refreshes the profile, e.g. to see whether the email address was confirmed
 * in the meantime. Offline it simply keeps the cached one.
 */
export const refreshProfile = createAsyncThunk<User>(
  'auth/refreshProfile',
  async () => {
    const user = await authApi.me();
    await storage.set(STORAGE_KEYS.user, user);
    return user;
  },
);

/** Keeps the cached profile in step with an answer from the server. */
const keepProfile = async (user: User) => {
  await storage.set(STORAGE_KEYS.user, user);
  return user;
};

/** Renames the account. */
export const updateName = createAsyncThunk<
  User,
  string,
  { rejectValue: string }
>('auth/updateName', async (name, { rejectWithValue }) => {
  try {
    return await keepProfile(await authApi.updateProfile({ name }));
  } catch (error) {
    return rejectWithValue(getErrorMessage(error));
  }
});

/**
 * Changes the password. The server signs every other device out and gives
 * this one new tokens, which replace the old ones here. A wrong current
 * password is a 403, flagged as `meta.wrongPassword` for the form.
 */
export const changePassword = createAsyncThunk<
  User,
  PasswordChange,
  { rejectValue: string; rejectedMeta: { wrongPassword: boolean } }
>('auth/changePassword', async (change, { rejectWithValue }) => {
  try {
    return await completeSignIn(await authApi.changePassword(change));
  } catch (error) {
    return rejectWithValue(getErrorMessage(error), {
      wrongPassword: isForbidden(error),
    });
  }
});

/**
 * Stops signing in with Google, confirmed with the password, and lets this
 * phone's Google sign-in forget the account chosen last time.
 */
export const disconnectGoogle = createAsyncThunk<
  User,
  string,
  { rejectValue: string; rejectedMeta: { wrongPassword: boolean } }
>('auth/disconnectGoogle', async (password, { rejectWithValue }) => {
  let user: User;
  try {
    user = await authApi.disconnectGoogle(password);
  } catch (error) {
    return rejectWithValue(getErrorMessage(error), {
      wrongPassword: isForbidden(error),
    });
  }
  await googleSignIn.signOut().catch(() => undefined);
  return keepProfile(user);
});

/** Where logout and account deletion end: signed out, nothing kept, no notice. */
const signedOut = (): AuthState => ({ ...initialState, status: 'signedOut' });

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    /** Dispatched by the API client when a refresh token is rejected. */
    sessionExpired(state) {
      state.status = 'signedOut';
      state.user = null;
      state.notice = 'Your session expired. Please log in again.';
    },
    clearNotice(state) {
      state.notice = null;
    },
    userUpdated(state, action: PayloadAction<User>) {
      state.user = action.payload;
    },
  },
  extraReducers: builder => {
    builder
      .addCase(restoreSession.fulfilled, (state, { payload }) => {
        state.user = payload;
        state.status = payload ? 'signedIn' : 'signedOut';
      })
      .addCase(restoreSession.rejected, state => {
        state.status = 'signedOut';
      })
      .addCase(logout.fulfilled, signedOut)
      .addCase(deleteAccount.fulfilled, signedOut)
      .addCase(refreshProfile.fulfilled, (state, { payload }) => {
        if (state.status === 'signedIn') {
          state.user = payload;
        }
      })
      .addCase(updateName.fulfilled, (state, { payload }) => {
        state.user = payload;
      })
      .addCase(changePassword.fulfilled, (state, { payload }) => {
        state.user = payload;
      })
      .addCase(disconnectGoogle.fulfilled, (state, { payload }) => {
        state.user = payload;
      })
      // The Google button shows its own progress, so `submitting` stays off.
      .addCase(signInWithGoogle.fulfilled, (state, { payload }) => {
        state.user = payload;
        state.status = 'signedIn';
        state.notice = null;
      });

    // login & register share the same lifecycle.
    for (const thunk of [login, register]) {
      builder
        .addCase(thunk.pending, state => {
          state.submitting = true;
          state.notice = null;
        })
        .addCase(thunk.fulfilled, (state, { payload }) => {
          state.submitting = false;
          state.user = payload;
          state.status = 'signedIn';
        })
        .addCase(thunk.rejected, state => {
          state.submitting = false;
        });
    }
  },
});

export const { sessionExpired, clearNotice, userUpdated } = authSlice.actions;
export default authSlice.reducer;
