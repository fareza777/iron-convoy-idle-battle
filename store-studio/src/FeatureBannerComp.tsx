import React from 'react';
import { AbsoluteFill, Img, staticFile } from 'remotion';

/**
 * Google Play Store Feature Graphic (1024 x 500 px)
 * Bespoke Nano Banana widescreen battle art + bold 3D metallic English title lockup,
 * full-hook feature pills, and crisp F7 Developer crest.
 */
export const FeatureBannerComp: React.FC = () => {
  return (
    <AbsoluteFill
      style={{
        background: '#0b1220',
        overflow: 'hidden',
        fontFamily: "'Chakra Petch', sans-serif",
      }}
    >
      {/* Bespoke Widescreen Canyon Bridge Battle Art */}
      <Img
        src={staticFile('keyart/banner_art.jpg')}
        style={{
          width: '100%',
          height: '100%',
          objectFit: 'cover',
          objectPosition: '50% 62%',
          filter: 'contrast(1.07) saturate(1.12)',
        }}
      />

      {/* Focused readability scrim strictly in upper-left sky so action below stays razor vivid */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          background:
            'linear-gradient(125deg, rgba(8, 13, 24, 0.86) 0%, rgba(10, 18, 34, 0.56) 38%, rgba(10, 18, 34, 0.06) 64%, rgba(8, 12, 20, 0.24) 100%)',
        }}
      />

      {/* Dynamic amber energy flare accent */}
      <div
        style={{
          position: 'absolute',
          top: -90,
          left: -70,
          width: 440,
          height: 300,
          borderRadius: '50%',
          background: 'radial-gradient(circle, rgba(245, 158, 11, 0.28) 0%, transparent 70%)',
        }}
      />

      {/* Top-Left Title Lockup */}
      <div
        style={{
          position: 'absolute',
          top: 26,
          left: 34,
          display: 'flex',
          flexDirection: 'column',
          gap: 6,
          maxWidth: 590,
        }}
      >
        {/* Eyebrow Hook Pill */}
        <div
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 8,
            alignSelf: 'flex-start',
            padding: '4px 12px',
            borderRadius: 999,
            background: 'rgba(245, 158, 11, 0.2)',
            border: '1.5px solid rgba(251, 191, 36, 0.78)',
            color: '#fef08a',
            fontSize: 13,
            fontWeight: 700,
            letterSpacing: 1.8,
            textTransform: 'uppercase',
            boxShadow: '0 4px 14px rgba(0,0,0,0.35)',
          }}
        >
          <span>12 WAR CARS</span>
          <span style={{ opacity: 0.6 }}>•</span>
          <span>6 COLOSSAL BOSSES</span>
          <span style={{ opacity: 0.6 }}>•</span>
          <span>ZERO GACHA</span>
        </div>

        {/* Massive Metallic Title */}
        <div
          style={{
            fontSize: 74,
            fontWeight: 700,
            lineHeight: 0.92,
            letterSpacing: -0.5,
            textTransform: 'uppercase',
            background: 'linear-gradient(180deg, #ffffff 0%, #f3f7ff 48%, #cbd5e1 100%)',
            WebkitBackgroundClip: 'text',
            WebkitTextFillColor: 'transparent',
            filter: 'drop-shadow(0 5px 0 #0f172a) drop-shadow(0 10px 22px rgba(0,0,0,0.65))',
          }}
        >
          IRON CONVOY
        </div>

        {/* Amber Sub-Title Ribbon */}
        <div
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 10,
            marginTop: 2,
          }}
        >
          <div
            style={{
              padding: '4px 16px',
              borderRadius: 8,
              background: 'linear-gradient(90deg, #f59e0b 0%, #ea580c 100%)',
              color: '#0f172a',
              fontSize: 22,
              fontWeight: 700,
              letterSpacing: 3.2,
              textTransform: 'uppercase',
              boxShadow: '0 4px 16px rgba(234, 88, 12, 0.5), inset 0 1px 0 rgba(255,255,255,0.45)',
            }}
          >
            IDLE BATTLE
          </div>
          <div
            style={{
              color: '#f8fafc',
              fontFamily: "'Plus Jakarta Sans', sans-serif",
              fontSize: 15,
              fontWeight: 700,
              letterSpacing: 0.3,
              textShadow: '0 2px 8px rgba(0,0,0,0.9)',
            }}
          >
            Build the Fleet. Rule the Highway.
          </div>
        </div>
      </div>

      {/* Bottom-Right F7 Developer Studio Badge */}
      <div
        style={{
          position: 'absolute',
          bottom: 18,
          right: 22,
          display: 'inline-flex',
          alignItems: 'center',
          gap: 8,
          padding: '6px 12px',
          borderRadius: 999,
          background: 'rgba(8, 11, 18, 0.84)',
          border: '1.5px solid rgba(251, 191, 36, 0.55)',
          boxShadow: '0 6px 18px rgba(0,0,0,0.45)',
        }}
      >
        <Img
          src={staticFile('assets/brand/f7_mark.svg')}
          style={{ width: 22, height: 22, objectFit: 'contain' }}
        />
        <span
          style={{
            color: '#fef3c7',
            fontSize: 12,
            fontWeight: 700,
            letterSpacing: 1.4,
          }}
        >
          F7 DEVELOPER
        </span>
      </div>
    </AbsoluteFill>
  );
};
