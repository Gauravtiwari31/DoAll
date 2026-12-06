import { Linking } from 'react-native';
import { PLAY_STORE_ID, SUPPORT_EMAIL } from '../../config';
import { feedback, feedbackEmailUrl, PLAY_STORE_URLS } from '../feedback';

describe('feedbackEmailUrl', () => {
  const url = feedbackEmailUrl({
    appVersion: '1.2.2',
    os: 'Android 14 (API 34)',
    model: 'Google Pixel 7',
  });

  it('writes to the support address', () => {
    expect(url.startsWith(`mailto:${SUPPORT_EMAIL}?`)).toBe(true);
  });

  it('fills in the subject and the phone details, encoded', () => {
    const params = new URLSearchParams(url.split('?')[1]);
    expect(params.get('subject')).toBe('DoAll 1.2.2 feedback');
    expect(params.get('body')).toContain(
      'DoAll 1.2.2 · Android 14 (API 34) · Google Pixel 7',
    );
    // Spaces as %20, not +, which some email apps show literally.
    expect(url).not.toContain('+');
  });
});

describe('feedback.openPlayStore', () => {
  afterEach(() => jest.restoreAllMocks());

  it('opens the Play Store app on DoAll', async () => {
    const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
    await feedback.openPlayStore();
    expect(open).toHaveBeenCalledTimes(1);
    expect(open).toHaveBeenCalledWith(`market://details?id=${PLAY_STORE_ID}`);
  });

  it('falls back to the web page without the Play Store app', async () => {
    const open = jest
      .spyOn(Linking, 'openURL')
      .mockRejectedValueOnce(new Error('No activity'))
      .mockResolvedValueOnce(undefined);
    await feedback.openPlayStore();
    expect(open).toHaveBeenLastCalledWith(PLAY_STORE_URLS[1]);
  });
});
