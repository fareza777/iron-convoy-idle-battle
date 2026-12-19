import { Capacitor, registerPlugin } from '@capacitor/core';
import { App } from '@capacitor/app';
import { Share } from '@capacitor/share';
import { StatusBar, Style } from '@capacitor/status-bar';
import {
  AdMob,
  BannerAdPosition,
  BannerAdSize,
  type BannerAdOptions,
  type AdOptions,
  type RewardAdOptions
} from '@capacitor-community/admob';

export interface F7BillingPlugin {
  purchaseRemoveAds(): Promise<{ purchased: boolean; message?: string }>;
  restorePurchases(): Promise<{ removeAds: boolean; message?: string }>;
}

const F7Billing = registerPlugin<F7BillingPlugin>('F7Billing');

// Official Google AdMob Test Unit IDs (replace with production IDs in Google Play Console before store upload)
const ADMOB_IDS = {
  banner: 'ca-app-pub-3940256099942544/6300978111',
  interstitial: 'ca-app-pub-3940256099942544/1033173712',
  rewarded: 'ca-app-pub-3940256099942544/5224354917'
};

export const STORE_PACKAGE_ID = 'com.f7developer.ironconvoy';
export const REMOVE_ADS_PRICE = 'USD 4.99';

class PlatformBridge {
  private isNative = Capacitor.isNativePlatform();
  private admobReady = false;
  private bannerVisible = false;
  private lastInterstitialAt = 0;
  private adsRemoved = false;

  public async init(adsRemoved: boolean, onPauseSave: () => void): Promise<void> {
    this.adsRemoved = adsRemoved;

    // Lifecycle auto-save hooks
    window.addEventListener('beforeunload', onPauseSave);
    window.addEventListener('pagehide', onPauseSave);
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') onPauseSave();
    });

    if (!this.isNative) return;

    try {
      await StatusBar.setOverlaysWebView({ overlay: false });
      await StatusBar.setStyle({ style: Style.Light });
      await StatusBar.setBackgroundColor({ color: '#F4EFE6' });
    } catch {
      // ignore on unsupported devices
    }

    try {
      App.addListener('appStateChange', ({ isActive }) => {
        if (!isActive) onPauseSave();
      });
      App.addListener('pause', () => onPauseSave());
    } catch {
      // ignore
    }

    await this.initAdMob();
  }

  public async setThemeStatusBar(mode: 'light' | 'dark'): Promise<void> {
    if (!this.isNative) return;
    try {
      await StatusBar.setStyle({ style: mode === 'light' ? Style.Light : Style.Dark });
      await StatusBar.setBackgroundColor({ color: mode === 'light' ? '#F4EFE6' : '#141B24' });
    } catch {
      // ignore
    }
  }

  private async initAdMob(): Promise<void> {
    if (!this.isNative || this.admobReady) return;
    try {
      await AdMob.initialize({
        initializeForTesting: true
      });
      this.admobReady = true;
      if (!this.adsRemoved) {
        await this.showBanner();
        await this.prepareInterstitial();
        await this.prepareRewarded();
      }
    } catch {
      this.admobReady = false;
    }
  }

  public async setAdsRemoved(removed: boolean): Promise<void> {
    this.adsRemoved = removed;
    if (removed) {
      await this.hideBanner();
    } else if (this.admobReady && !this.bannerVisible) {
      await this.showBanner();
    }
  }

  public async showBanner(): Promise<void> {
    if (!this.isNative || !this.admobReady || this.adsRemoved || this.bannerVisible) return;
    try {
      const options: BannerAdOptions = {
        adId: ADMOB_IDS.banner,
        adSize: BannerAdSize.ADAPTIVE_BANNER,
        position: BannerAdPosition.BOTTOM_CENTER,
        margin: 0,
        isTesting: true
      };
      await AdMob.showBanner(options);
      this.bannerVisible = true;
      document.documentElement.classList.add('has-native-banner');
    } catch {
      // ignore
    }
  }

  public async hideBanner(): Promise<void> {
    document.documentElement.classList.remove('has-native-banner');
    if (!this.isNative || !this.bannerVisible) return;
    try {
      await AdMob.removeBanner();
      this.bannerVisible = false;
    } catch {
      // ignore
    }
  }

  private async prepareInterstitial(): Promise<void> {
    if (!this.isNative || !this.admobReady || this.adsRemoved) return;
    try {
      const options: AdOptions = { adId: ADMOB_IDS.interstitial, isTesting: true };
      await AdMob.prepareInterstitial(options);
    } catch {
      // ignore
    }
  }

  private async prepareRewarded(): Promise<void> {
    if (!this.isNative || !this.admobReady) return;
    try {
      const options: RewardAdOptions = { adId: ADMOB_IDS.rewarded, isTesting: true };
      await AdMob.prepareRewardVideoAd(options);
    } catch {
      // ignore
    }
  }

  /**
   * Policy-compliant Interstitial: strictly at natural breaks (Boss Defeat / Prestige),
   * never mid-combat, minimum 95-second cooldown, skipped if Remove Ads is owned.
   */
  public async showNaturalBreakInterstitial(): Promise<void> {
    if (this.adsRemoved) return;
    const now = Date.now();
    if (now - this.lastInterstitialAt < 95_000) return;
    this.lastInterstitialAt = now;

    if (!this.isNative || !this.admobReady) return;
    try {
      await AdMob.showInterstitial();
      void this.prepareInterstitial();
    } catch {
      void this.prepareInterstitial();
    }
  }

  /**
   * Policy-compliant Rewarded Ad: player-initiated opt-in rewards.
   * On web preview / Remove Ads owners, grants cleanly with transparent feedback.
   */
  public async showRewardedAd(
    rewardLabel: string,
    onSimulateOverlay?: (label: string) => Promise<boolean>
  ): Promise<boolean> {
    // Remove Ads owners get instant ad-free rewarded perks!
    if (this.adsRemoved) {
      return true;
    }

    if (this.isNative && this.admobReady) {
      try {
        await AdMob.prepareRewardVideoAd({ adId: ADMOB_IDS.rewarded, isTesting: true });
        const reward = await AdMob.showRewardVideoAd();
        void this.prepareRewarded();
        return Boolean(reward && reward.amount > 0);
      } catch {
        // Fallback if offline/no-fill on test build
        if (onSimulateOverlay) return await onSimulateOverlay(rewardLabel);
        return false;
      }
    }

    // Web / HTML5 preview mode: short clean simulated rewarded preview modal
    if (onSimulateOverlay) {
      return await onSimulateOverlay(rewardLabel);
    }
    return true;
  }

  public async purchaseRemoveAds(): Promise<{ success: boolean; message: string }> {
    if (this.isNative) {
      try {
        const res = await F7Billing.purchaseRemoveAds();
        if (res.purchased) {
          await this.setAdsRemoved(true);
          return { success: true, message: res.message || 'Remove Ads unlocked permanently!' };
        }
        return { success: false, message: res.message || 'Purchase was cancelled.' };
      } catch {
        return { success: false, message: 'Google Play Billing unavailable on this test device.' };
      }
    }
    // Web preview clean confirmation
    await this.setAdsRemoved(true);
    return { success: true, message: 'Remove Ads activated (Preview Mode).' };
  }

  public async restorePurchases(): Promise<{ removeAds: boolean; message: string }> {
    if (this.isNative) {
      try {
        const res = await F7Billing.restorePurchases();
        if (res.removeAds) {
          await this.setAdsRemoved(true);
          return { removeAds: true, message: 'Remove Ads purchase restored!' };
        }
        return { removeAds: false, message: res.message || 'No previous Remove Ads purchase found.' };
      } catch {
        return { removeAds: false, message: 'Unable to query Google Play Billing right now.' };
      }
    }
    return { removeAds: this.adsRemoved, message: this.adsRemoved ? 'Remove Ads is active.' : 'No previous purchases found in preview.' };
  }

  public async shareProgress(stage: number, carsUnlocked: number): Promise<void> {
    const text = `My armored battle train reached Stage ${stage} with ${carsUnlocked}/6 modular war cars in Iron Convoy: Idle Battle by F7 Developer!`;
    const url = `https://play.google.com/store/apps/details?id=${STORE_PACKAGE_ID}`;
    if (this.isNative) {
      try {
        await Share.share({
          title: 'Iron Convoy: Idle Battle',
          text,
          url,
          dialogTitle: 'Share Convoy Progress'
        });
        return;
      } catch {
        // ignore cancellation
      }
    }
    if (navigator.share) {
      try {
        await navigator.share({ title: 'Iron Convoy: Idle Battle', text, url });
        return;
      } catch {
        // fallback clipboard
      }
    }
    try {
      await navigator.clipboard.writeText(`${text} ${url}`);
    } catch {
      // ignore
    }
  }

  public openRateStore(): void {
    const webUrl = `https://play.google.com/store/apps/details?id=${STORE_PACKAGE_ID}`;
    window.open(webUrl, '_blank', 'noopener,noreferrer');
  }
}

export const platform = new PlatformBridge();
