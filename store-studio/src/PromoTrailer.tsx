import React from 'react';
import {
  AbsoluteFill,
  Audio,
  Img,
  Sequence,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';

/* ==========================================================================
   IRON CONVOY: IDLE BATTLE — 30s FULL-HOOK REMOTION PROMO TRAILER (900f @ 30fps)
   Supports BOTH 1920x1080 (Google Play / YouTube) & 1080x1920 (Shorts / Reels)
   STRICT PRINSIP SALAF: Zero musical instruments, zero human faces/creatures.
   Audio: Broadcast English Neural VO + Non-Musical Mechanical Combat SFX.
   ========================================================================== */

const KineticTitle: React.FC<{
  eyebrow: string;
  line1: string;
  line2: string;
  accent: string;
  accentGrad: string;
  isVertical: boolean;
}> = ({ eyebrow, line1, line2, accent, accentGrad, isVertical }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const pop1 = spring({ frame, fps, config: { damping: 12, stiffness: 210, mass: 0.7 } });
  const pop2 = spring({ frame: Math.max(0, frame - 5), fps, config: { damping: 11, stiffness: 190, mass: 0.8 } });
  const ebOp = interpolate(frame, [0, 8], [0, 1], { extrapolateRight: 'clamp' });

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        textAlign: 'center',
        gap: isVertical ? 14 : 10,
        zIndex: 30,
      }}
    >
      <div
        style={{
          opacity: ebOp,
          transform: `translateY(${interpolate(ebOp, [0, 1], [-14, 0])}px)`,
          padding: isVertical ? '8px 24px' : '6px 20px',
          borderRadius: 999,
          background: 'rgba(8, 13, 24, 0.82)',
          border: `2px solid ${accent}`,
          color: accent,
          fontFamily: "'Chakra Petch', sans-serif",
          fontSize: isVertical ? 24 : 20,
          fontWeight: 700,
          letterSpacing: 3.5,
          textTransform: 'uppercase',
          boxShadow: '0 8px 24px rgba(0,0,0,0.45)',
        }}
      >
        {eyebrow}
      </div>

      <div
        style={{
          fontFamily: "'Chakra Petch', sans-serif",
          fontWeight: 700,
          fontSize: isVertical ? 96 : 86,
          lineHeight: 0.92,
          letterSpacing: -1,
          textTransform: 'uppercase',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
        }}
      >
        <span
          style={{
            color: '#ffffff',
            transform: `scale(${interpolate(pop1, [0, 1], [1.45, 1])}) translateY(${interpolate(pop1, [0, 1], [-30, 0])}px)`,
            opacity: pop1,
            textShadow: '0 6px 0 #070b14, 0 16px 36px rgba(0,0,0,0.72)',
          }}
        >
          {line1}
        </span>
        <span
          style={{
            transform: `scale(${interpolate(pop2, [0, 1], [1.5, 1])}) translateY(${interpolate(pop2, [0, 1], [24, 0])}px)`,
            opacity: pop2,
            background: accentGrad,
            WebkitBackgroundClip: 'text',
            WebkitTextFillColor: 'transparent',
            filter: 'drop-shadow(0 6px 0 #070b14) drop-shadow(0 14px 28px rgba(0,0,0,0.65))',
          }}
        >
          {line2}
        </span>
      </div>
    </div>
  );
};

const ImpactFlash: React.FC<{ triggerFrames: number[]; color?: string }> = ({
  triggerFrames,
  color = 'rgba(255, 244, 214, 0.72)',
}) => {
  const frame = useCurrentFrame();
  let maxAlpha = 0;
  for (const tf of triggerFrames) {
    const dt = frame - tf;
    if (dt >= 0 && dt < 8) {
      maxAlpha = Math.max(maxAlpha, interpolate(dt, [0, 7], [1, 0]));
    }
  }
  if (maxAlpha <= 0.01) return null;
  return (
    <AbsoluteFill
      style={{
        background: color,
        opacity: maxAlpha,
        pointerEvents: 'none',
        zIndex: 50,
      }}
    />
  );
};

const SpeedStreaks: React.FC<{ speed?: number; color?: string }> = ({
  speed = 48,
  color = 'rgba(253, 224, 71, 0.42)',
}) => {
  const frame = useCurrentFrame();
  const { width, height } = useVideoConfig();
  return (
    <AbsoluteFill style={{ pointerEvents: 'none', overflow: 'hidden', zIndex: 18 }}>
      {Array.from({ length: 14 }).map((_, i) => {
        const y = ((i * 137 + 45) % height);
        const w = 180 + (i % 4) * 110;
        const x = width - (((frame * speed + i * 263) % (width + w + 240)) - 120);
        return (
          <div
            key={i}
            style={{
              position: 'absolute',
              top: y,
              left: x,
              width: w,
              height: i % 3 === 0 ? 4 : 2.5,
              borderRadius: 99,
              background: `linear-gradient(90deg, transparent, ${color}, transparent)`,
            }}
          />
        );
      })}
    </AbsoluteFill>
  );
};

/* ---------- SCENE 1 (0-114): THE 3.8s HOOK — ONE RIG. ZERO MERCY. ---------- */
const Scene1Hook: React.FC<{ isVertical: boolean }> = ({ isVertical }) => {
  const frame = useCurrentFrame();
  const zoom = interpolate(frame, [0, 114], [1.14, 1.0]);
  const shakeX =
    frame < 12 || (frame >= 86 && frame < 100)
      ? Math.sin(frame * 2.9) * (frame < 12 ? 12 : 14)
      : 0;
  const shakeY =
    frame < 12 || (frame >= 86 && frame < 100)
      ? Math.cos(frame * 3.4) * (frame < 12 ? 8 : 10)
      : 0;

  return (
    <AbsoluteFill style={{ background: '#090e18', overflow: 'hidden' }}>
      <AbsoluteFill
        style={{
          transform: `scale(${zoom}) translate(${shakeX}px, ${shakeY}px)`,
        }}
      >
        <Img
          src={staticFile('keyart/banner_art.jpg')}
          style={{
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            objectPosition: isVertical ? '46% 58%' : '50% 55%',
            filter: 'contrast(1.1) saturate(1.16)',
          }}
        />
      </AbsoluteFill>

      {/* Dark cinema vignette */}
      <AbsoluteFill
        style={{
          background:
            'radial-gradient(circle at 50% 54%, transparent 32%, rgba(6, 10, 18, 0.82) 100%)',
        }}
      />

      <SpeedStreaks speed={54} color="rgba(251, 191, 36, 0.45)" />

      {/* Big Hook Headline */}
      <div
        style={{
          position: 'absolute',
          top: isVertical ? 140 : 62,
          left: 0,
          right: 0,
        }}
      >
        <KineticTitle
          eyebrow="IRON CONVOY: IDLE BATTLE"
          line1="ONE ARMORED RIG."
          line2="ZERO MERCY."
          accent="#fde047"
          accentGrad="linear-gradient(180deg, #fef08a 0%, #f59e0b 60%, #ea580c 100%)"
          isVertical={isVertical}
        />
      </div>

      {/* Bottom punchy caption */}
      <div
        style={{
          position: 'absolute',
          bottom: isVertical ? 130 : 48,
          left: '50%',
          transform: 'translateX(-50%)',
          padding: '10px 28px',
          borderRadius: 999,
          background: 'rgba(8, 12, 22, 0.86)',
          border: '2px solid rgba(251, 191, 36, 0.65)',
          fontFamily: "'Plus Jakarta Sans', sans-serif",
          fontSize: isVertical ? 26 : 22,
          fontWeight: 800,
          color: '#f8fafc',
          whiteSpace: 'nowrap',
          zIndex: 30,
        }}
      >
        Against an Endless Mechanical Horde
      </div>

      <ImpactFlash triggerFrames={[0, 88]} />
    </AbsoluteFill>
  );
};

/* ---------- SCENE 2 (114-267): COUPLE 12 MODULAR WAR CARS ---------- */
const Scene2Fleet: React.FC<{ isVertical: boolean }> = ({ isVertical }) => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();

  const cars = [
    { file: 'car_gatling.png', label: 'GATLING', enter: 12 },
    { file: 'car_flamer.png', label: 'FLAMER', enter: 31 },
    { file: 'car_missile.png', label: 'MISSILE', enter: 50 },
    { file: 'car_railgun.png', label: 'RAILGUN', enter: 69 },
    { file: 'car_tesla.png', label: 'TESLA', enter: 88 },
    { file: 'car_orbital.png', label: 'ORBITAL', enter: 107 },
  ];

  // Animated DPS Odometer rising with each coupled car
  const dpsVal = Math.round(
    interpolate(frame, [0, 30, 70, 120, 150], [18, 420, 14800, 334000, 980000], {
      extrapolateRight: 'clamp',
    })
  );
  const dpsText = dpsVal >= 1000 ? `${(dpsVal / 1000).toFixed(dpsVal >= 100000 ? 0 : 1)}K` : `${dpsVal}`;

  const bgShift = -(frame * 9) % width;
  const roadShift = -(frame * 26) % width;
  const roadY = isVertical ? height * 0.63 : height * 0.72;
  const bounce = Math.sin(frame * 0.7) * 3;

  return (
    <AbsoluteFill style={{ background: '#1e4e79', overflow: 'hidden' }}>
      {/* Scrolling Sunlit Canyon Multi-Layer Parallax */}
      <Img
        src={staticFile('assets/sprites/bg_canyon_sky.png')}
        style={{ position: 'absolute', inset: 0, width: '100%', height: '72%', objectFit: 'cover' }}
      />
      {[0, 1].map((k) => (
        <Img
          key={`m-${k}`}
          src={staticFile('assets/sprites/bg_canyon_mesas.png')}
          style={{
            position: 'absolute',
            bottom: isVertical ? '33%' : '22%',
            left: bgShift + k * width,
            width: width + 4,
            height: isVertical ? '32%' : '46%',
            objectFit: 'cover',
          }}
        />
      ))}
      {[0, 1].map((k) => (
        <Img
          key={`r-${k}`}
          src={staticFile('assets/sprites/bg_canyon_highway.png')}
          style={{
            position: 'absolute',
            bottom: 0,
            left: roadShift + k * width,
            width: width + 4,
            height: isVertical ? '40%' : '36%',
            objectFit: 'cover',
          }}
        />
      ))}

      <AbsoluteFill
        style={{
          background:
            'linear-gradient(180deg, rgba(8, 14, 26, 0.78) 0%, rgba(8, 14, 26, 0.1) 38%, rgba(8, 14, 26, 0.4) 100%)',
        }}
      />

      {/* Top Headline */}
      <div style={{ position: 'absolute', top: isVertical ? 120 : 48, left: 0, right: 0 }}>
        <KineticTitle
          eyebrow="MODULAR FLEET SYNERGIES"
          line1="COUPLE 12"
          line2="WAR CARS"
          accent="#38bdf8"
          accentGrad="linear-gradient(180deg, #e0f2fe 0%, #38bdf8 55%, #0284c7 100%)"
          isVertical={isVertical}
        />
      </div>

      {/* Live Rising DPS Odometer */}
      <div
        style={{
          position: 'absolute',
          top: isVertical ? 450 : 285,
          left: '50%',
          transform: 'translateX(-50%)',
          padding: '12px 30px',
          borderRadius: 20,
          background: 'rgba(8, 14, 26, 0.9)',
          border: '2.5px solid #fbbf24',
          boxShadow: '0 14px 36px rgba(0,0,0,0.55), 0 0 28px rgba(251,191,36,0.3)',
          display: 'flex',
          alignItems: 'center',
          gap: 14,
          zIndex: 25,
        }}
      >
        <Img src={staticFile('assets/icons/icon_scrap.png')} style={{ width: 38, height: 38 }} />
        <span
          style={{
            fontFamily: "'Chakra Petch', sans-serif",
            fontSize: isVertical ? 44 : 40,
            fontWeight: 700,
            color: '#fef08a',
            letterSpacing: 1,
          }}
        >
          DPS {dpsText}
        </span>
      </div>

      {/* Speeding Convoy Line — Flagship Rig + Magnetically Coupling Cars */}
      <div
        style={{
          position: 'absolute',
          top: roadY - (isVertical ? 120 : 140) + bounce,
          right: isVertical ? 45 : 140,
          display: 'flex',
          flexDirection: 'row-reverse',
          alignItems: 'flex-end',
          gap: isVertical ? 6 : 12,
          zIndex: 20,
        }}
      >
        <Img
          src={staticFile('assets/sprites/rig_t3.png')}
          style={{
            height: isVertical ? 148 : 190,
            objectFit: 'contain',
            filter: 'drop-shadow(0 14px 16px rgba(0,0,0,0.65))',
          }}
        />
        {cars.slice(0, isVertical ? 4 : 6).map((c) => {
          const p = spring({
            frame: Math.max(0, frame - c.enter),
            fps,
            config: { damping: 11, stiffness: 220, mass: 0.7 },
          });
          const visible = frame >= c.enter;
          if (!visible) return null;
          return (
            <div
              key={c.label}
              style={{
                transform: `translateY(${interpolate(p, [0, 1], [-180, 0])}px) scale(${interpolate(p, [0, 1], [1.22, 1])})`,
                opacity: p,
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
              }}
            >
              <Img
                src={staticFile(`assets/sprites/${c.file}`)}
                style={{
                  height: isVertical ? 112 : 146,
                  objectFit: 'contain',
                  filter: 'drop-shadow(0 12px 14px rgba(0,0,0,0.62))',
                }}
              />
            </div>
          );
        })}
      </div>

      {/* Bottom Synergy Feature Badges */}
      <div
        style={{
          position: 'absolute',
          bottom: isVertical ? 130 : 38,
          left: 0,
          right: 0,
          display: 'flex',
          justifyContent: 'center',
          flexWrap: 'wrap',
          gap: 12,
          padding: '0 32px',
          zIndex: 26,
        }}
      >
        {['GATLING', 'FLAMER', 'MISSILE', 'RAILGUN', 'TESLA', 'ORBITAL'].map((tag, i) => {
          const active = frame >= 12 + i * 19;
          return (
            <div
              key={tag}
              style={{
                padding: '8px 18px',
                borderRadius: 999,
                background: active ? 'rgba(245, 158, 11, 0.94)' : 'rgba(10, 15, 25, 0.75)',
                color: active ? '#0f172a' : '#94a3b8',
                border: `2px solid ${active ? '#fef08a' : 'rgba(148,163,184,0.3)'}`,
                fontFamily: "'Chakra Petch', sans-serif",
                fontSize: isVertical ? 22 : 19,
                fontWeight: 700,
                letterSpacing: 1.2,
                transform: `scale(${active ? 1.04 : 0.96})`,
              }}
            >
              {tag}
            </div>
          );
        })}
      </div>

      <ImpactFlash triggerFrames={[14, 33, 52, 71, 90, 109]} color="rgba(56, 189, 248, 0.22)" />
    </AbsoluteFill>
  );
};

/* ---------- SCENE 3 (267-417): 6 ULTIMATES & NITRO OVERDRIVE ---------- */
const Scene3Nitro: React.FC<{ isVertical: boolean }> = ({ isVertical }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const shakeX = Math.sin(frame * 3.1) * (frame < 30 ? 11 : 4);

  const empScale = interpolate(frame, [46, 92], [0.2, 2.8], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const empOp = interpolate(frame, [46, 62, 92], [0, 0.9, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  const beamOp = interpolate(frame, [95, 104, 134], [0, 1, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  const ults = [
    { icon: 'assets/icons/icon_salvo.png', name: 'MISSILE SALVO' },
    { icon: 'assets/icons/icon_emp.png', name: 'EMP PULSE' },
    { icon: 'assets/icons/icon_nitro.png', name: 'NITRO 2× ROF' },
    { icon: 'assets/icons/icon_repair.png', name: 'SHIELD REPAIR' },
  ];

  return (
    <AbsoluteFill style={{ background: '#180a05', overflow: 'hidden' }}>
      <Img
        src={staticFile('assets/sprites/bg_volcanic_sky.png')}
        style={{
          position: 'absolute',
          inset: 0,
          width: '108%',
          height: '108%',
          objectFit: 'cover',
          transform: `translateX(${shakeX - 18}px) scale(1.06)`,
          filter: 'contrast(1.15) saturate(1.25)',
        }}
      />
      <AbsoluteFill
        style={{
          background:
            'radial-gradient(circle at 50% 58%, rgba(249, 115, 22, 0.25) 0%, rgba(12, 8, 6, 0.78) 85%)',
        }}
      />

      <SpeedStreaks speed={76} color="rgba(251, 146, 60, 0.72)" />

      {/* Center Action Showcase: Blazing Rig + Nitro Flame + EMP Wave + Orbital Sky-Beam */}
      <div
        style={{
          position: 'absolute',
          top: isVertical ? '48%' : '56%',
          left: '50%',
          transform: `translate(-50%, -50%) translateX(${shakeX}px)`,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 20,
        }}
      >
        <Img
          src={staticFile('assets/sprites/vfx_nitro.png')}
          style={{
            position: 'absolute',
            left: isVertical ? -155 : -220,
            width: isVertical ? 260 : 340,
            filter: 'drop-shadow(0 0 32px rgba(249,115,22,0.95))',
            transform: `scale(${1 + Math.sin(frame * 1.4) * 0.1})`,
          }}
        />
        <Img
          src={staticFile('assets/sprites/rig_t3.png')}
          style={{
            width: isVertical ? 480 : 580,
            objectFit: 'contain',
            filter: 'drop-shadow(0 24px 36px rgba(0,0,0,0.85))',
          }}
        />
        <Img
          src={staticFile('assets/sprites/vfx_muzzle.png')}
          style={{
            position: 'absolute',
            right: isVertical ? -110 : -150,
            top: isVertical ? 18 : 26,
            width: isVertical ? 190 : 240,
            opacity: frame % 6 < 3 ? 1 : 0.35,
          }}
        />
      </div>

      {/* Expanding Cyan EMP Shockwave */}
      <Img
        src={staticFile('assets/sprites/vfx_emp.png')}
        style={{
          position: 'absolute',
          top: isVertical ? '48%' : '56%',
          left: '50%',
          width: 420,
          transform: `translate(-50%, -50%) scale(${empScale})`,
          opacity: empOp,
          zIndex: 22,
          mixBlendMode: 'screen',
        }}
      />

      {/* Orbital Sky-Beam Vertical Pillar */}
      {beamOp > 0.01 && (
        <div
          style={{
            position: 'absolute',
            top: 0,
            bottom: 0,
            right: isVertical ? '18%' : '22%',
            width: 110,
            background:
              'linear-gradient(90deg, transparent, rgba(251,191,36,0.7), #ffffff, rgba(251,191,36,0.7), transparent)',
            opacity: beamOp,
            boxShadow: '0 0 90px #f59e0b',
            zIndex: 24,
          }}
        />
      )}

      <div style={{ position: 'absolute', top: isVertical ? 120 : 44, left: 0, right: 0 }}>
        <KineticTitle
          eyebrow="ACTIVE TACTICAL CONTROL"
          line1="IGNITE NITRO"
          line2="OVERDRIVE"
          accent="#fdba74"
          accentGrad="linear-gradient(180deg, #fff7ed 0%, #fbbf24 45%, #ef4444 100%)"
          isVertical={isVertical}
        />
      </div>

      {/* Ultimate Skill Cards Bar */}
      <div
        style={{
          position: 'absolute',
          bottom: isVertical ? 125 : 42,
          left: '50%',
          transform: 'translateX(-50%)',
          display: 'grid',
          gridTemplateColumns: isVertical ? 'repeat(2, 1fr)' : 'repeat(4, 1fr)',
          gap: 14,
          width: isVertical ? 880 : 1240,
          zIndex: 28,
        }}
      >
        {ults.map((u, idx) => {
          const sp = spring({
            frame: Math.max(0, frame - idx * 8),
            fps,
            config: { damping: 12, stiffness: 200 },
          });
          return (
            <div
              key={u.name}
              style={{
                transform: `scale(${sp})`,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 12,
                padding: '14px 18px',
                borderRadius: 18,
                background: 'rgba(12, 16, 26, 0.9)',
                border: '2px solid rgba(251, 146, 60, 0.72)',
                boxShadow: '0 12px 30px rgba(0,0,0,0.55)',
              }}
            >
              <Img src={staticFile(u.icon)} style={{ width: 38, height: 38 }} />
              <span
                style={{
                  fontFamily: "'Chakra Petch', sans-serif",
                  fontSize: 22,
                  fontWeight: 700,
                  color: '#ffffff',
                }}
              >
                {u.name}
              </span>
            </div>
          );
        })}
      </div>

      <ImpactFlash triggerFrames={[2, 46, 96]} color="rgba(255, 224, 160, 0.6)" />
    </AbsoluteFill>
  );
};

/* ---------- SCENE 4 (417-567): 6 COLOSSAL CHASE BOSSES ---------- */
const Scene4Bosses: React.FC<{ isVertical: boolean }> = ({ isVertical }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const bossEnter = spring({
    frame: Math.max(0, frame - 8),
    fps,
    config: { damping: 12, stiffness: 150 },
  });
  const strobe = Math.sin(frame * 0.45) * 0.5 + 0.5;
  const hpPct = interpolate(frame, [20, 145], [100, 14], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const shakeX = frame > 25 && frame < 44 ? Math.sin(frame * 3.5) * 14 : 0;

  return (
    <AbsoluteFill style={{ background: '#140507', overflow: 'hidden' }}>
      <AbsoluteFill
        style={{
          background:
            'radial-gradient(circle at 50% 55%, rgba(185, 28, 28, 0.42) 0%, rgba(15, 5, 7, 0.95) 78%)',
        }}
      />
      {/* Pulsing Crimson Alert Strobe */}
      <AbsoluteFill
        style={{
          background: 'rgba(220, 38, 38, 0.22)',
          opacity: strobe,
          pointerEvents: 'none',
        }}
      />

      {/* Top & Bottom Hazard Caution Stripes */}
      {[true, false].map((isTop) => (
        <div
          key={String(isTop)}
          style={{
            position: 'absolute',
            [isTop ? 'top' : 'bottom']: 0,
            left: 0,
            right: 0,
            height: 28,
            background:
              'repeating-linear-gradient(-45deg, #facc15 0px, #facc15 28px, #111827 28px, #111827 56px)',
            zIndex: 35,
          }}
        />
      ))}

      <div style={{ position: 'absolute', top: isVertical ? 110 : 54, left: 0, right: 0 }}>
        <KineticTitle
          eyebrow="⚠ WARNING: COLOSSAL CHASE BOSS"
          line1="CRUSH 6"
          line2="COLOSSAL BOSSES"
          accent="#f87171"
          accentGrad="linear-gradient(180deg, #fef08a 0%, #fb923c 50%, #ef4444 100%)"
          isVertical={isVertical}
        />
      </div>

      {/* Animated Boss HP Bar */}
      <div
        style={{
          position: 'absolute',
          top: isVertical ? 430 : 284,
          left: '50%',
          transform: 'translateX(-50%)',
          width: isVertical ? 840 : 940,
          height: 36,
          borderRadius: 999,
          background: 'rgba(10, 12, 18, 0.92)',
          border: '2.5px solid #fde047',
          overflow: 'hidden',
          zIndex: 28,
          boxShadow: '0 10px 28px rgba(0,0,0,0.65)',
        }}
      >
        <div
          style={{
            width: `${hpPct}%`,
            height: '100%',
            background: 'linear-gradient(90deg, #991b1b, #ef4444, #f97316)',
          }}
        />
        <div
          style={{
            position: 'absolute',
            inset: 0,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontFamily: "'Chakra Petch', sans-serif",
            fontSize: 20,
            fontWeight: 700,
            color: '#ffffff',
            letterSpacing: 2,
          }}
        >
          STAGE 100 • OMEGA SKY-CITADEL
        </div>
      </div>

      {/* Towering 3-Boss Lineup */}
      <div
        style={{
          position: 'absolute',
          bottom: isVertical ? 220 : 88,
          left: '50%',
          transform: `translateX(-50%) translateX(${shakeX}px) scale(${interpolate(bossEnter, [0, 1], [1.35, 1])})`,
          opacity: bossEnter,
          display: 'flex',
          alignItems: 'flex-end',
          justifyContent: 'center',
          gap: isVertical ? -40 : 28,
          zIndex: 20,
        }}
      >
        <Img
          src={staticFile('assets/sprites/boss_leviathan.png')}
          style={{
            width: isVertical ? 320 : 440,
            objectFit: 'contain',
            opacity: 0.86,
            filter: 'drop-shadow(0 20px 30px rgba(0,0,0,0.8))',
          }}
        />
        <Img
          src={staticFile('assets/sprites/boss_omega.png')}
          style={{
            width: isVertical ? 470 : 620,
            objectFit: 'contain',
            zIndex: 24,
            filter: 'drop-shadow(0 26px 42px rgba(220,38,38,0.45))',
          }}
        />
        <Img
          src={staticFile('assets/sprites/boss_juggernaut.png')}
          style={{
            width: isVertical ? 320 : 440,
            objectFit: 'contain',
            opacity: 0.86,
            filter: 'drop-shadow(0 20px 30px rgba(0,0,0,0.8))',
          }}
        />
      </div>

      <Img
        src={staticFile('assets/sprites/vfx_explosion.png')}
        style={{
          position: 'absolute',
          bottom: isVertical ? 310 : 160,
          left: '54%',
          width: 260,
          opacity: frame > 105 && frame < 132 ? 1 : 0,
          zIndex: 30,
        }}
      />

      <ImpactFlash triggerFrames={[24, 110]} color="rgba(254, 202, 202, 0.55)" />
    </AbsoluteFill>
  );
};

/* ---------- SCENE 5 (567-720): LIVE v1.2.0 PHONE SHOWCASE + ZERO GACHA ---------- */
const Scene5Showcase: React.FC<{ isVertical: boolean }> = ({ isVertical }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const pLeft = spring({ frame, fps, config: { damping: 14, stiffness: 150 } });
  const pRight = spring({ frame: Math.max(0, frame - 10), fps, config: { damping: 14, stiffness: 150 } });
  const phoneW = isVertical ? 430 : 340;
  const phoneH = Math.round(phoneW * (844 / 390));

  const badges = [
    { label: '8 BIOMES', color: '#34d399' },
    { label: '12H OFFLINE HAUL', color: '#38bdf8' },
    { label: 'LIGHT & DARK MODE', color: '#fbbf24' },
    { label: 'ZERO GACHA', color: '#f97316' },
  ];

  return (
    <AbsoluteFill
      style={{
        background: 'linear-gradient(135deg, #0b1220 0%, #16243a 50%, #090e18 100%)',
        overflow: 'hidden',
      }}
    >
      <div
        style={{
          position: 'absolute',
          inset: 0,
          backgroundImage:
            'linear-gradient(rgba(255,255,255,0.04) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.04) 1px, transparent 1px)',
          backgroundSize: '56px 56px',
        }}
      />

      <div style={{ position: 'absolute', top: isVertical ? 96 : 36, left: 0, right: 0 }}>
        <KineticTitle
          eyebrow="CRAFTED FOR MOBILE"
          line1="PURE STRATEGY."
          line2="ZERO GACHA."
          accent="#34d399"
          accentGrad="linear-gradient(180deg, #fef08a 0%, #fbbf24 55%, #f59e0b 100%)"
          isVertical={isVertical}
        />
      </div>

      {/* Dual Real v1.2.0 Light & Dark Smartphones */}
      <div
        style={{
          position: 'absolute',
          top: isVertical ? 440 : 265,
          left: '50%',
          transform: 'translateX(-50%)',
          display: 'flex',
          alignItems: 'center',
          gap: isVertical ? 28 : 54,
          zIndex: 18,
        }}
      >
        {[
          { file: 'cap_01_canyon_battle.png', p: pLeft, rot: -4, glow: 'rgba(251,191,36,0.35)' },
          { file: 'cap_06_dark_fleet.png', p: pRight, rot: 4, glow: 'rgba(56,189,248,0.38)' },
          ...(!isVertical
            ? [{ file: 'cap_08_offline_haul.png', p: pRight, rot: 0, glow: 'rgba(52,211,153,0.35)' }]
            : []),
        ].map((ph) => (
          <div
            key={ph.file}
            style={{
              width: phoneW,
              height: phoneH,
              borderRadius: 42,
              padding: 11,
              background: 'linear-gradient(155deg, #475569, #0f172a)',
              boxShadow: `0 28px 64px rgba(0,0,0,0.72), 0 0 50px ${ph.glow}`,
              transform: `translateY(${interpolate(ph.p, [0, 1], [140, 0])}px) rotate(${ph.rot}deg)`,
              opacity: ph.p,
            }}
          >
            <div
              style={{
                width: '100%',
                height: '100%',
                borderRadius: 32,
                overflow: 'hidden',
                background: '#0b0f18',
              }}
            >
              <Img
                src={staticFile(`captures/${ph.file}`)}
                style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: 'top' }}
              />
            </div>
          </div>
        ))}
      </div>

      {/* 4 Animated Feature Pills */}
      <div
        style={{
          position: 'absolute',
          bottom: isVertical ? 120 : 34,
          left: '50%',
          transform: 'translateX(-50%)',
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'center',
          gap: 14,
          width: isVertical ? 940 : 1400,
          zIndex: 28,
        }}
      >
        {badges.map((b, i) => {
          const sp = spring({ frame: Math.max(0, frame - 18 - i * 8), fps, config: { damping: 12, stiffness: 200 } });
          return (
            <div
              key={b.label}
              style={{
                transform: `scale(${sp})`,
                padding: '12px 26px',
                borderRadius: 999,
                background: 'rgba(9, 14, 24, 0.92)',
                border: `2.5px solid ${b.color}`,
                fontFamily: "'Chakra Petch', sans-serif",
                fontSize: isVertical ? 26 : 22,
                fontWeight: 700,
                color: '#ffffff',
                letterSpacing: 1.5,
                boxShadow: `0 10px 28px rgba(0,0,0,0.5), 0 0 18px ${b.color}44`,
              }}
            >
              {b.label}
            </div>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};

/* ---------- SCENE 6 (720-900): EPIC TITLE CTA LOCKUP + F7 STUDIO OUTRO ---------- */
const Scene6Outro: React.FC<{ isVertical: boolean }> = ({ isVertical }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const isStudioCard = frame >= 112; // 27.73s -> 30.00s F7 Developer End Slate
  const iconPop = spring({ frame, fps, config: { damping: 11, stiffness: 190 } });
  const ctaPop = spring({ frame: Math.max(0, frame - 18), fps, config: { damping: 12, stiffness: 180 } });
  const f7Pop = spring({ frame: Math.max(0, frame - 114), fps, config: { damping: 13, stiffness: 160 } });

  if (isStudioCard) {
    return (
      <AbsoluteFill
        style={{
          background: 'radial-gradient(circle at 50% 48%, #161224 0%, #06050a 75%)',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 24,
        }}
      >
        <div
          style={{
            transform: `scale(${interpolate(f7Pop, [0, 1], [0.72, 1])})`,
            opacity: f7Pop,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: 22,
          }}
        >
          <Img
            src={staticFile('assets/brand/f7_mark.svg')}
            style={{
              width: isVertical ? 230 : 210,
              height: isVertical ? 230 : 210,
              objectFit: 'contain',
              filter: 'drop-shadow(0 0 38px rgba(251, 191, 36, 0.52))',
            }}
          />
          <div
            style={{
              fontFamily: "'Chakra Petch', sans-serif",
              fontSize: isVertical ? 58 : 54,
              fontWeight: 700,
              letterSpacing: 7,
              color: '#ffffff',
            }}
          >
            F7 DEVELOPER
          </div>
          <div
            style={{
              fontFamily: "'Plus Jakarta Sans', sans-serif",
              fontSize: isVertical ? 24 : 22,
              fontWeight: 700,
              letterSpacing: 3,
              color: '#fbbf24',
              textTransform: 'uppercase',
            }}
          >
            IRON CONVOY: IDLE BATTLE
          </div>
        </div>
      </AbsoluteFill>
    );
  }

  return (
    <AbsoluteFill style={{ background: '#090e18', overflow: 'hidden' }}>
      <Img
        src={staticFile('keyart/banner_art.jpg')}
        style={{
          position: 'absolute',
          inset: 0,
          width: '100%',
          height: '100%',
          objectFit: 'cover',
          opacity: 0.34,
          filter: 'blur(4px) saturate(1.2)',
        }}
      />
      <AbsoluteFill
        style={{
          background:
            'radial-gradient(circle at 50% 46%, rgba(245, 158, 11, 0.25) 0%, rgba(8, 12, 22, 0.92) 72%)',
        }}
      />

      <AbsoluteFill
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          gap: isVertical ? 36 : 26,
          padding: 48,
        }}
      >
        {/* App Icon Hero */}
        <div
          style={{
            transform: `scale(${iconPop})`,
            width: isVertical ? 300 : 240,
            height: isVertical ? 300 : 240,
            borderRadius: isVertical ? 68 : 54,
            overflow: 'hidden',
            border: '5px solid rgba(251, 191, 36, 0.85)',
            boxShadow: '0 28px 70px rgba(0,0,0,0.8), 0 0 65px rgba(245,158,11,0.45)',
          }}
        >
          <Img
            src={staticFile('keyart/icon_art.jpg')}
            style={{ width: '100%', height: '100%', objectFit: 'cover' }}
          />
        </div>

        {/* Title Lockup */}
        <div style={{ textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10 }}>
          <div
            style={{
              fontFamily: "'Chakra Petch', sans-serif",
              fontSize: isVertical ? 104 : 96,
              fontWeight: 700,
              lineHeight: 0.92,
              color: '#ffffff',
              textShadow: '0 7px 0 #070b14, 0 18px 40px rgba(0,0,0,0.8)',
            }}
          >
            IRON CONVOY
          </div>
          <div
            style={{
              padding: '8px 30px',
              borderRadius: 12,
              background: 'linear-gradient(90deg, #f59e0b, #ea580c)',
              fontFamily: "'Chakra Petch', sans-serif",
              fontSize: isVertical ? 36 : 32,
              fontWeight: 700,
              letterSpacing: 5,
              color: '#0f172a',
              boxShadow: '0 8px 26px rgba(234, 88, 12, 0.55)',
            }}
          >
            IDLE BATTLE
          </div>
        </div>

        {/* Google Play CTA Pill */}
        <div
          style={{
            transform: `scale(${ctaPop})`,
            opacity: ctaPop,
            marginTop: 8,
            padding: isVertical ? '22px 48px' : '18px 44px',
            borderRadius: 999,
            background: 'linear-gradient(180deg, #ffffff 0%, #e2e8f0 100%)',
            border: '3px solid #fbbf24',
            color: '#0f172a',
            fontFamily: "'Chakra Petch', sans-serif",
            fontSize: isVertical ? 36 : 32,
            fontWeight: 700,
            letterSpacing: 2,
            boxShadow: '0 18px 46px rgba(0,0,0,0.65), 0 0 36px rgba(251,191,36,0.45)',
          }}
        >
          ▶ PLAY FREE ON GOOGLE PLAY
        </div>
      </AbsoluteFill>

      <ImpactFlash triggerFrames={[0]} />
    </AbsoluteFill>
  );
};

export const PromoTrailer: React.FC = () => {
  const { width, height } = useVideoConfig();
  const isVertical = height > width;

  return (
    <AbsoluteFill style={{ background: '#070b14' }}>
      <Audio src={staticFile('audio/promo_master_30s.mp3')} />

      <Sequence from={0} durationInFrames={114}>
        <Scene1Hook isVertical={isVertical} />
      </Sequence>
      <Sequence from={114} durationInFrames={153}>
        <Scene2Fleet isVertical={isVertical} />
      </Sequence>
      <Sequence from={267} durationInFrames={150}>
        <Scene3Nitro isVertical={isVertical} />
      </Sequence>
      <Sequence from={417} durationInFrames={150}>
        <Scene4Bosses isVertical={isVertical} />
      </Sequence>
      <Sequence from={567} durationInFrames={153}>
        <Scene5Showcase isVertical={isVertical} />
      </Sequence>
      <Sequence from={720} durationInFrames={180}>
        <Scene6Outro isVertical={isVertical} />
      </Sequence>
    </AbsoluteFill>
  );
};
