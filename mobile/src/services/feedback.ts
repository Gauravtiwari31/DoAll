import { Linking, Platform } from 'react-native';
import { APP_VERSION, PLAY_STORE_ID, SUPPORT_EMAIL } from '../config';

/** What a bug report needs to know about the phone, and nothing personal. */
export type DeviceInfo = {
  appVersion: string;
  /** "Android 14 (API 34)" */
  os: string;
  /** "Google Pixel 7" */
  model: string;
};

/** The phone this runs on, from React Native's platform constants. */
export function currentDeviceInfo(): DeviceInfo {
  const constants = Platform.constants as {
    Release?: string;
    Model?: string;
    Manufacturer?: string;
  };
  const os =
    Platform.OS === 'android'
      ? `Android ${constants.Release ?? '?'} (API ${Platform.Version})`
      : `${Platform.OS} ${Platform.Version}`;
  const manufacturer = constants.Manufacturer?.trim() ?? '';
  const model = constants.Model?.trim() ?? '';
  // "Google" + "Pixel 7", but some models already start with the maker.
  const name =
    manufacturer &&
    !model.toLowerCase().startsWith(manufacturer.toLowerCase())
      ? `${manufacturer[0].toUpperCase()}${manufacturer.slice(1)} ${model}`
      : model;
  return { appVersion: APP_VERSION, os, model: name.trim() || 'unknown' };
}

/**
 * A mailto: link to the developer with the subject filled in and the app
 * version, Android version and phone model under the message, so a report
 * says where it happened without anyone having to ask.
 */
export function feedbackEmailUrl(info: DeviceInfo): string {
  const subject = `DoAll ${info.appVersion} feedback`;
  const body = [
    '',
    '',
    '',
    '---',
    `DoAll ${info.appVersion} · ${info.os} · ${info.model}`,
  ].join('\n');
  return `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(
    subject,
  )}&body=${encodeURIComponent(body)}`;
}

/** DoAll's page in the Play Store app, then on the web as a fallback. */
export const PLAY_STORE_URLS = [
  `market://details?id=${PLAY_STORE_ID}`,
  `https://play.google.com/store/apps/details?id=${PLAY_STORE_ID}`,
] as const;

export const feedback = {
  /**
   * Opens the email app with a feedback message started. Rejects when the
   * phone has no email app, so the caller can show the address instead.
   */
  async email(): Promise<void> {
    await Linking.openURL(feedbackEmailUrl(currentDeviceInfo()));
  },

  /**
   * Opens DoAll on Google Play, where testers can leave private feedback and
   * everyone else a review. Tries the Play Store app first, then the browser.
   */
  async openPlayStore(): Promise<void> {
    try {
      await Linking.openURL(PLAY_STORE_URLS[0]);
    } catch {
      await Linking.openURL(PLAY_STORE_URLS[1]);
    }
  },
};
