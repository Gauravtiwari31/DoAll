import { Platform } from 'react-native';
import { version } from '../package.json';
import {
  GOOGLE_WEB_CLIENT_ID as BUILD_GOOGLE_CLIENT_ID,
  HOSTED_API_URL,
  SENTRY_DSN as BUILD_SENTRY_DSN,
} from './env';
import { normalizeApiUrl, siteOrigin } from './utils/url';

/** Set only in package.json; the Android build reads the same field. */
export const APP_VERSION: string = version;

/**
 * A backend running on your own computer, as seen from the Android emulator
 * (`10.0.2.2` is the emulator's alias for your computer's `localhost`).
 */
const DEV_HOST = Platform.select({ android: '10.0.2.2', default: 'localhost' });
export const LOCAL_API_URL = `http://${DEV_HOST}:3000/api`;

/**
 * Address the app uses until someone changes it from the welcome screen's
 * server button: the hosted API when the build was given one (env.ts),
 * otherwise the local backend. See services/server.ts.
 */
export const DEFAULT_API_URL =
  (HOSTED_API_URL && normalizeApiUrl(HOSTED_API_URL)) || LOCAL_API_URL;

/**
 * Web pages served by the server this build was made for (hosted API in
 * release builds, local backend in dev builds). They don't follow a server
 * picked at runtime: the privacy policy belongs to the published app, and
 * someone's own server is outside it.
 */
const SITE_URL = siteOrigin(DEFAULT_API_URL);
export const PRIVACY_POLICY_URL = `${SITE_URL}/privacy`;
export const ACCOUNT_DELETION_URL = `${SITE_URL}/account/delete`;

/**
 * The server's Google OAuth client ID, which Google issues the app's ID
 * tokens to. Null in builds made without one: "Continue with Google" is
 * hidden. Like the pages above, it belongs to the hosted server; a server of
 * your own accepts Google sign-in only if it sets the same GOOGLE_CLIENT_ID.
 */
export const GOOGLE_WEB_CLIENT_ID: string | null =
  BUILD_GOOGLE_CLIENT_ID?.trim() || null;

/**
 * Where "Send feedback" emails go: the developer contact given on the Google
 * Play listing and in the privacy policy (CONTACT_EMAIL in the backend's
 * legal.constants.ts).
 */
export const SUPPORT_EMAIL = 'gauravt9431@gmail.com';

/**
 * DoAll's application ID on Google Play (applicationId in
 * android/app/build.gradle), for links to its store page.
 */
export const PLAY_STORE_ID = 'io.github.gauravtiwari31.doallapp';

/** Where crash reports go; null in builds without one (no crash reporting). */
export const SENTRY_DSN: string | null = BUILD_SENTRY_DSN?.trim() || null;

/**
 * Abort requests that hang (bad Wi-Fi, server down) instead of spinning
 * forever. Generous because a free-tier host can take ~30 s to wake up.
 */
export const REQUEST_TIMEOUT_MS = 30_000;

/** Refresh the access token this long before it actually expires. */
export const TOKEN_REFRESH_MARGIN_MS = 30_000;
