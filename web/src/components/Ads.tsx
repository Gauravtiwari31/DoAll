import { useEffect, useRef, useState } from 'react';
import { ADSENSE_CLIENT, ADSENSE_SLOT, PLAY_STORE_URL } from '../config';
import { Icon } from './Icon';

declare global {
  interface Window {
    adsbygoogle?: object[];
  }
}

const adsenseEnabled = Boolean(ADSENSE_CLIENT && ADSENSE_SLOT);

/**
 * One responsive Google AdSense display ad. The AdSense script itself is in
 * the page's HTML (vite.config.ts); this asks it to fill the slot.
 */
function AdSlot() {
  const slot = useRef<HTMLModElement>(null);

  useEffect(() => {
    const ins = slot.current;
    // Filled already (React runs effects twice in development).
    if (!ins || ins.dataset.adsbygoogleStatus) {
      return;
    }
    try {
      (window.adsbygoogle = window.adsbygoogle || []).push({});
    } catch {
      // Blocked by an ad blocker, or no ad to show: the slot stays empty.
    }
  }, []);

  return (
    <div className="ad">
      <span className="ad-label">Advertisement</span>
      <ins
        ref={slot}
        className="adsbygoogle"
        style={{ display: 'block' }}
        data-ad-client={ADSENSE_CLIENT!}
        data-ad-slot={ADSENSE_SLOT!}
        data-ad-format="auto"
        data-full-width-responsive="true"
      />
    </div>
  );
}

/** Adsterra banner units on doall.notwork.world, by size. */
const BANNERS = {
  '728x90': '23de83451197fb8a84702162b467edd1',
  '468x60': 'eabc901a4872e7dbc368e4b64648492f',
  '320x50': '30a8b78b827d29251a292d00790a50d0',
  '300x250': '4828b8eca1c654efc7b5a9e9a8ea13cc',
  '160x300': 'cca5b2ae590e82bffe84486f469cc3a9',
  '160x600': '4507a8c4fc4fdc7cd8cb482ac4482e4c',
} as const;

type BannerSize = keyof typeof BANNERS;

const NATIVE_BANNER = '575da7b56f35c4651ecf6c150243c3cb';

function bannerPage(size: BannerSize) {
  const [width, height] = size.split('x').map(Number);
  const options = JSON.stringify({ key: BANNERS[size], format: 'iframe', width, height, params: {} });
  return (
    '<!doctype html><html><head><style>html,body{margin:0;overflow:hidden;background:transparent}</style></head><body>' +
    `<script>atOptions=${options};</script>` +
    `<script src="https://bicea.org/22/${BANNERS[size]}"></script>` +
    '</body></html>'
  );
}

/**
 * An Adsterra banner: the largest of `sizes` (largest first) that fits the
 * space it's given. Each banner reads a page-wide `atOptions`, so each one
 * gets a little page of its own in an iframe and several can share a page.
 */
function Banner({ sizes }: { sizes: BannerSize[] }) {
  const box = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState<BannerSize | null>(null);

  useEffect(() => {
    const element = box.current;
    if (!element) {
      return;
    }
    const pick = () => {
      const room = element.clientWidth;
      setSize(sizes.find(s => Number(s.split('x')[0]) <= room) ?? null);
    };
    pick();
    const observer = new ResizeObserver(pick);
    observer.observe(element);
    return () => observer.disconnect();
  }, [sizes]);

  const [width, height] = size ? size.split('x').map(Number) : [0, 0];
  return (
    <div className="ad" ref={box}>
      {size && (
        <>
          <span className="ad-label">Advertisement</span>
          <iframe
            key={size}
            className="ad-frame"
            title="Advertisement"
            width={width}
            height={height}
            scrolling="no"
            srcDoc={bannerPage(size)}
          />
        </>
      )}
    </div>
  );
}

/** Adsterra's native banner. Its script fills the container with this fixed id, so only one per page. */
function NativeBanner() {
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const element = box.current;
    if (!element) {
      return;
    }
    const script = document.createElement('script');
    script.async = true;
    script.dataset.cfasync = 'false';
    script.src = `https://bicea.org/21/${NATIVE_BANNER}`;
    element.before(script);
    return () => {
      script.remove();
      element.replaceChildren();
    };
  }, []);

  return (
    <div className="ad">
      <span className="ad-label">Sponsored</span>
      <div id={`container-${NATIVE_BANNER}`} ref={box} />
    </div>
  );
}

/** A 160x600 skyscraper down each side of the page, on screens wide enough to have room beside it. */
export function SideRails() {
  const [wide, setWide] = useState(() => window.matchMedia('(min-width: 1540px)').matches);

  useEffect(() => {
    const query = window.matchMedia('(min-width: 1540px)');
    const change = () => setWide(query.matches);
    query.addEventListener('change', change);
    return () => query.removeEventListener('change', change);
  }, []);

  if (!wide) {
    return null;
  }
  return (
    <>
      <aside className="ad-rail ad-rail-left">
        <Banner sizes={['160x600']} />
      </aside>
      <aside className="ad-rail ad-rail-right">
        <Banner sizes={['160x600']} />
      </aside>
    </>
  );
}

/**
 * "Don't want to see ads? Switch to the app." The Android app has no ads,
 * and the same account brings the same tasks along. Until the Play Store
 * listing is public (VITE_PLAY_STORE_URL) the button says it's coming.
 */
export function AppPromo({ compact = false }: { compact?: boolean }) {
  return (
    <aside className={`promo${compact ? ' promo-compact' : ''}`}>
      <span className="promo-icon">
        <Icon name="phone" size={22} />
      </span>
      <div className="promo-text">
        <strong>Don't want to see ads?</strong>
        <span>
          Switch to the DoAll app for Android: no ads, reminders that ring on time, and it works
          offline. Sign in with the same account and your tasks are already there.
        </span>
      </div>
      {PLAY_STORE_URL ? (
        <a className="btn btn-ink" href={PLAY_STORE_URL} target="_blank" rel="noopener noreferrer">
          Get it on Google Play
        </a>
      ) : (
        <span className="btn btn-ghost" aria-disabled="true">
          Coming soon to Google Play
        </span>
      )}
    </aside>
  );
}

/**
 * Ads with the switch to the ad-free app under them. The full-width break
 * (landing page) has the native banner and a leaderboard; the compact one
 * (beside the task list) has a box.
 */
export function AdBreak({ compact = false }: { compact?: boolean }) {
  return (
    <div className="ad-break">
      {adsenseEnabled && <AdSlot />}
      {compact ? (
        <Banner sizes={['300x250', '160x300']} />
      ) : (
        <>
          <NativeBanner />
          <Banner sizes={['728x90', '468x60', '320x50']} />
        </>
      )}
      <AppPromo compact={compact} />
    </div>
  );
}
