import React from 'react';
import { Composition, Still } from 'remotion';
import './fonts.css';
import { AppIconComp } from './AppIconComp';
import { FeatureBannerComp } from './FeatureBannerComp';
import {
  StoreShot1,
  StoreShot2,
  StoreShot3,
  StoreShot4,
  StoreShot5,
  StoreShot6,
  StoreShot7,
  StoreShot8,
} from './PlayStoreScreenshots';
import { PromoTrailer } from './PromoTrailer';

export const RemotionRoot: React.FC = () => {
  return (
    <>
      {/* Official Google Play Store App Icon (512x512 & 1024x1024 Master) */}
      <Still id="AppIcon512" component={AppIconComp} width={512} height={512} />
      <Still id="AppIcon1024" component={AppIconComp} width={1024} height={1024} />

      {/* Official Google Play Feature Graphic Banner (1024x500) */}
      <Still id="FeatureBanner" component={FeatureBannerComp} width={1024} height={500} />

      {/* 8 Art-Directed Full-Hook Play Store Promo Screenshots (1080x1920 Portrait) */}
      <Still id="StoreShot1" component={StoreShot1} width={1080} height={1920} />
      <Still id="StoreShot2" component={StoreShot2} width={1080} height={1920} />
      <Still id="StoreShot3" component={StoreShot3} width={1080} height={1920} />
      <Still id="StoreShot4" component={StoreShot4} width={1080} height={1920} />
      <Still id="StoreShot5" component={StoreShot5} width={1080} height={1920} />
      <Still id="StoreShot6" component={StoreShot6} width={1080} height={1920} />
      <Still id="StoreShot7" component={StoreShot7} width={1080} height={1920} />
      <Still id="StoreShot8" component={StoreShot8} width={1080} height={1920} />

      {/* 30-Second Full-Hook Promo Trailer — 16:9 Landscape (Google Play / YouTube) */}
      <Composition
        id="PromoTrailerLandscape"
        component={PromoTrailer}
        durationInFrames={900}
        fps={30}
        width={1920}
        height={1080}
      />

      {/* 30-Second Full-Hook Promo Trailer — 9:16 Vertical (Shorts / Reels / TikTok) */}
      <Composition
        id="PromoTrailerVertical"
        component={PromoTrailer}
        durationInFrames={900}
        fps={30}
        width={1080}
        height={1920}
      />
    </>
  );
};
