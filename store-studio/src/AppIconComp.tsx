import React from 'react';
import { AbsoluteFill, Img, staticFile } from 'remotion';

/**
 * Google Play Store Official App Icon (512x512 & 1024x1024 Master)
 * Full-bleed square (Google Play applies adaptive rounded mask automatically).
 * Crisp micro-contrast polish, molten muzzle bloom, subtle machined edge depth.
 */
export const AppIconComp: React.FC = () => {
  return (
    <AbsoluteFill
      style={{
        background: '#0d1522',
        overflow: 'hidden',
      }}
    >
      <Img
        src={staticFile('keyart/icon_art.jpg')}
        style={{
          width: '104%',
          height: '104%',
          objectFit: 'cover',
          objectPosition: '52% 48%',
          transform: 'translate(-2%, -2%)',
          filter: 'contrast(1.08) saturate(1.14)',
        }}
      />
      {/* Warm molten muzzle highlight bloom */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          background:
            'radial-gradient(circle at 66% 18%, rgba(255, 224, 130, 0.28) 0%, rgba(249, 115, 22, 0.08) 28%, transparent 56%)',
          mixBlendMode: 'screen',
        }}
      />
      {/* Subtle tactical vignette & crisp inner rim so icon pops on light & dark launchers */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          background:
            'radial-gradient(circle at 50% 48%, transparent 58%, rgba(8, 12, 20, 0.42) 100%)',
          boxShadow: 'inset 0 0 0 10px rgba(251, 191, 36, 0.22), inset 0 0 24px rgba(0, 0, 0, 0.45)',
        }}
      />
    </AbsoluteFill>
  );
};
