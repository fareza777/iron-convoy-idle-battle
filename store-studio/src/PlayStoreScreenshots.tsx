import React from 'react';
import { AbsoluteFill, Img, staticFile } from 'remotion';

/* ==========================================================================
   8 ART-DIRECTED GOOGLE PLAY STORE SHOWCASE POSTERS (1080 x 1920 Portrait)
   Full-Hook Huge English Headlines • 3D Titanium Phone Mockups • Pop-Out Art
   Zero Boring Flat Boxes • 100% Unmanned Mechanical Vehicles (Prinsip Salaf)
   ========================================================================== */

const SpeedLines: React.FC<{ color?: string; opacity?: number }> = ({
  color = 'rgba(255,255,255,0.08)',
  opacity = 1,
}) => (
  <svg
    width="1080"
    height="1920"
    viewBox="0 0 1080 1920"
    style={{ position: 'absolute', inset: 0, pointerEvents: 'none', opacity }}
  >
    <g stroke={color} strokeWidth="3">
      {Array.from({ length: 18 }).map((_, i) => {
        const y = 80 + i * 105;
        return (
          <line
            key={i}
            x1={-120}
            y1={y + 180}
            x2={1220}
            y2={y - 160}
            strokeWidth={i % 3 === 0 ? 4 : 2}
          />
        );
      })}
    </g>
  </svg>
);

const TacticalGrid: React.FC<{ color?: string }> = ({ color = 'rgba(255,255,255,0.045)' }) => (
  <div
    style={{
      position: 'absolute',
      inset: 0,
      backgroundImage: `linear-gradient(${color} 1px, transparent 1px), linear-gradient(90deg, ${color} 1px, transparent 1px)`,
      backgroundSize: '64px 64px',
      pointerEvents: 'none',
    }}
  />
);

const PosterHeader: React.FC<{
  eyebrow: string;
  line1: string;
  line2: string;
  sub: string;
  accentColor: string;
  accentGrad: string;
}> = ({ eyebrow, line1, line2, sub, accentColor, accentGrad }) => (
  <div
    style={{
      position: 'relative',
      zIndex: 10,
      paddingTop: 68,
      paddingLeft: 56,
      paddingRight: 56,
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      textAlign: 'center',
      gap: 14,
    }}
  >
    <div
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 10,
        padding: '9px 24px',
        borderRadius: 999,
        background: 'rgba(10, 15, 25, 0.72)',
        border: `2px solid ${accentColor}`,
        color: accentColor,
        fontFamily: "'Chakra Petch', sans-serif",
        fontSize: 22,
        fontWeight: 700,
        letterSpacing: 3.2,
        textTransform: 'uppercase',
        boxShadow: '0 8px 24px rgba(0,0,0,0.35)',
      }}
    >
      {eyebrow}
    </div>

    <div
      style={{
        fontFamily: "'Chakra Petch', sans-serif",
        fontWeight: 700,
        fontSize: 88,
        lineHeight: 0.94,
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
          textShadow: '0 6px 0 rgba(7, 11, 20, 0.92), 0 14px 32px rgba(0, 0, 0, 0.55)',
        }}
      >
        {line1}
      </span>
      <span
        style={{
          background: accentGrad,
          WebkitBackgroundClip: 'text',
          WebkitTextFillColor: 'transparent',
          filter: 'drop-shadow(0 6px 0 rgba(7, 11, 20, 0.95)) drop-shadow(0 12px 26px rgba(0,0,0,0.5))',
        }}
      >
        {line2}
      </span>
    </div>

    <div
      style={{
        fontFamily: "'Plus Jakarta Sans', sans-serif",
        fontSize: 28,
        fontWeight: 700,
        color: 'rgba(241, 245, 249, 0.92)',
        letterSpacing: 0.2,
        textShadow: '0 3px 14px rgba(0,0,0,0.65)',
        maxWidth: 920,
      }}
    >
      {sub}
    </div>
  </div>
);

const PhoneMockup: React.FC<{
  captureFile: string;
  width?: number;
  tiltDeg?: number;
  glowColor?: string;
  style?: React.CSSProperties;
}> = ({
  captureFile,
  width = 650,
  tiltDeg = 0,
  glowColor = 'rgba(245, 158, 11, 0.35)',
  style,
}) => {
  const height = Math.round(width * (844 / 390));
  return (
    <div
      style={{
        position: 'relative',
        width,
        height,
        borderRadius: 58,
        padding: 15,
        background: 'linear-gradient(155deg, #475569 0%, #1e293b 35%, #0f172a 70%, #334155 100%)',
        boxShadow: `0 38px 90px rgba(0, 0, 0, 0.72), 0 0 80px ${glowColor}, inset 0 2px 2px rgba(255,255,255,0.32)`,
        transform: `rotate(${tiltDeg}deg)`,
        ...style,
      }}
    >
      {/* Inner screen frame */}
      <div
        style={{
          position: 'relative',
          width: '100%',
          height: '100%',
          borderRadius: 44,
          overflow: 'hidden',
          background: '#0b0f18',
          border: '2px solid rgba(0,0,0,0.85)',
        }}
      >
        <Img
          src={staticFile(`captures/${captureFile}`)}
          style={{
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            objectPosition: 'top center',
          }}
        />
        {/* Subtle top Dynamic Island speaker pill */}
        <div
          style={{
            position: 'absolute',
            top: 10,
            left: '50%',
            transform: 'translateX(-50%)',
            width: 118,
            height: 22,
            borderRadius: 99,
            background: '#05070c',
            boxShadow: '0 2px 6px rgba(0,0,0,0.4)',
          }}
        />
        {/* Diagonal crisp glass highlight */}
        <div
          style={{
            position: 'absolute',
            inset: 0,
            background:
              'linear-gradient(132deg, rgba(255,255,255,0.14) 0%, rgba(255,255,255,0.03) 26%, transparent 45%)',
            pointerEvents: 'none',
          }}
        />
      </div>
    </div>
  );
};

const FloatingStatChip: React.FC<{
  icon?: string;
  label: string;
  value: string;
  accent?: string;
  style?: React.CSSProperties;
}> = ({ icon, label, value, accent = '#fbbf24', style }) => (
  <div
    style={{
      position: 'absolute',
      zIndex: 25,
      display: 'flex',
      alignItems: 'center',
      gap: 14,
      padding: '14px 22px',
      borderRadius: 20,
      background: 'rgba(11, 16, 28, 0.92)',
      border: `2.5px solid ${accent}`,
      boxShadow: `0 18px 40px rgba(0,0,0,0.6), 0 0 28px ${accent}44`,
      ...style,
    }}
  >
    {icon && (
      <Img src={staticFile(icon)} style={{ width: 44, height: 44, objectFit: 'contain' }} />
    )}
    <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      <span
        style={{
          fontFamily: "'Chakra Petch', sans-serif",
          fontSize: 32,
          fontWeight: 700,
          lineHeight: 1,
          color: '#ffffff',
        }}
      >
        {value}
      </span>
      <span
        style={{
          fontFamily: "'Plus Jakarta Sans', sans-serif",
          fontSize: 16,
          fontWeight: 700,
          letterSpacing: 1,
          textTransform: 'uppercase',
          color: accent,
        }}
      >
        {label}
      </span>
    </div>
  </div>
);

/* ==========================================================================
   SHOT 1: HOOK — BUILD THE ULTIMATE WAR CONVOY
   ========================================================================== */
export const StoreShot1: React.FC = () => (
  <AbsoluteFill
    style={{
      background: 'linear-gradient(168deg, #0d213d 0%, #1d4e89 34%, #b45309 78%, #1e130c 100%)',
      overflow: 'hidden',
    }}
  >
    <Img
      src={staticFile('keyart/banner_art.jpg')}
      style={{
        position: 'absolute',
        inset: 0,
        width: '100%',
        height: '100%',
        objectFit: 'cover',
        opacity: 0.24,
        filter: 'blur(3px) saturate(1.2)',
      }}
    />
    <TacticalGrid />
    <SpeedLines color="rgba(253, 224, 71, 0.14)" />
    <div
      style={{
        position: 'absolute',
        top: 520,
        left: '50%',
        transform: 'translateX(-50%)',
        width: 960,
        height: 960,
        borderRadius: '50%',
        background: 'radial-gradient(circle, rgba(251, 191, 36, 0.34) 0%, transparent 68%)',
      }}
    />

    <PosterHeader
      eyebrow="NON-STOP HIGHWAY ACTION"
      line1="BUILD THE ULTIMATE"
      line2="WAR CONVOY"
      sub="Auto-Fire • Instant Action • Explosive Tactical Progression"
      accentColor="#fde047"
      accentGrad="linear-gradient(180deg, #fef08a 0%, #f59e0b 65%, #ea580c 100%)"
    />

    <div
      style={{
        position: 'absolute',
        top: 455,
        left: '50%',
        transform: 'translateX(-50%)',
        zIndex: 8,
      }}
    >
      <PhoneMockup captureFile="cap_01_canyon_battle.png" width={670} tiltDeg={-2.2} />
    </div>

    {/* Pop-out Action VFX + Hero Battle Rig breaking out of bottom-right */}
    <Img
      src={staticFile('assets/sprites/vfx_explosion.png')}
      style={{
        position: 'absolute',
        bottom: 240,
        right: -30,
        width: 310,
        zIndex: 18,
        filter: 'drop-shadow(0 0 28px rgba(249,115,22,0.85))',
      }}
    />
    <Img
      src={staticFile('assets/sprites/rig_t3.png')}
      style={{
        position: 'absolute',
        bottom: 58,
        left: -34,
        width: 490,
        zIndex: 22,
        transform: 'rotate(-4deg)',
        filter: 'drop-shadow(0 26px 32px rgba(0,0,0,0.78))',
      }}
    />

    <FloatingStatChip
      icon="assets/icons/icon_scrap.png"
      value="334K DPS"
      label="FULL FLEET FIREPOWER"
      accent="#fbbf24"
      style={{ top: 530, right: 34, transform: 'rotate(3deg)' }}
    />
    <FloatingStatChip
      icon="assets/icons/icon_nitro.png"
      value="60 FPS"
      label="SMOOTH 2D COMBAT"
      accent="#38bdf8"
      style={{ bottom: 130, right: 38, transform: 'rotate(-2deg)' }}
    />
  </AbsoluteFill>
);

/* ==========================================================================
   SHOT 2: COUPLE 12 MODULAR WAR CARS
   ========================================================================== */
export const StoreShot2: React.FC = () => {
  const showcaseCars = [
    { file: 'car_gatling.png', name: 'TWIN GATLING' },
    { file: 'car_missile.png', name: 'MISSILE POD' },
    { file: 'car_tesla.png', name: 'TESLA COIL' },
    { file: 'car_orbital.png', name: 'ORBITAL LASER' },
  ];
  return (
    <AbsoluteFill
      style={{
        background: 'linear-gradient(165deg, #0b1628 0%, #172a4a 44%, #1e3a5f 78%, #0a101c 100%)',
        overflow: 'hidden',
      }}
    >
      <TacticalGrid color="rgba(56, 189, 248, 0.07)" />
      <SpeedLines color="rgba(56, 189, 248, 0.12)" />
      <div
        style={{
          position: 'absolute',
          top: 560,
          left: '50%',
          transform: 'translateX(-50%)',
          width: 980,
          height: 980,
          borderRadius: '50%',
          background: 'radial-gradient(circle, rgba(56, 189, 248, 0.25) 0%, transparent 66%)',
        }}
      />

      <PosterHeader
        eyebrow="DEEP MODULAR STRATEGY"
        line1="COUPLE 12"
        line2="MODULAR WAR CARS"
        sub="Gatling • Flamer • Railgun • Tesla • Cryo • Orbital Strike"
        accentColor="#38bdf8"
        accentGrad="linear-gradient(180deg, #e0f2fe 0%, #38bdf8 60%, #0284c7 100%)"
      />

      <div
        style={{
          position: 'absolute',
          top: 445,
          left: '50%',
          transform: 'translateX(-50%)',
          zIndex: 8,
        }}
      >
        <PhoneMockup
          captureFile="cap_01_canyon_battle.png"
          width={620}
          tiltDeg={2}
          glowColor="rgba(56, 189, 248, 0.35)"
        />
      </div>

      {/* Bottom Floating Modular Showcase Dock */}
      <div
        style={{
          position: 'absolute',
          bottom: 48,
          left: 36,
          right: 36,
          zIndex: 25,
          display: 'grid',
          gridTemplateColumns: 'repeat(4, 1fr)',
          gap: 14,
          padding: 18,
          borderRadius: 28,
          background: 'rgba(10, 16, 28, 0.92)',
          border: '2px solid rgba(56, 189, 248, 0.55)',
          boxShadow: '0 24px 54px rgba(0,0,0,0.75)',
        }}
      >
        {showcaseCars.map((c) => (
          <div
            key={c.name}
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: 8,
              padding: '12px 8px',
              borderRadius: 18,
              background: 'linear-gradient(180deg, rgba(30, 46, 72, 0.9), rgba(15, 23, 42, 0.95))',
              border: '1.5px solid rgba(148, 163, 184, 0.25)',
            }}
          >
            <Img
              src={staticFile(`assets/sprites/${c.file}`)}
              style={{
                width: 190,
                height: 112,
                objectFit: 'contain',
                filter: 'drop-shadow(0 8px 12px rgba(0,0,0,0.55))',
              }}
            />
            <span
              style={{
                fontFamily: "'Chakra Petch', sans-serif",
                fontSize: 18,
                fontWeight: 700,
                color: '#fef08a',
                letterSpacing: 0.8,
              }}
            >
              {c.name}
            </span>
          </div>
        ))}
      </div>

      <FloatingStatChip
        value="2x–5x"
        label="MILESTONE SPIKES"
        accent="#fbbf24"
        style={{ top: 530, left: 32, transform: 'rotate(-4deg)' }}
      />
    </AbsoluteFill>
  );
};

/* ==========================================================================
   SHOT 3: CRUSH 6 COLOSSAL CHASE BOSSES
   ========================================================================== */
export const StoreShot3: React.FC = () => (
  <AbsoluteFill
    style={{
      background: 'linear-gradient(168deg, #1b090d 0%, #450a0a 36%, #991b1b 74%, #120608 100%)',
      overflow: 'hidden',
    }}
  >
    <TacticalGrid color="rgba(248, 113, 113, 0.08)" />
    <SpeedLines color="rgba(251, 146, 60, 0.16)" />

    {/* Hazard diagonal caution stripe top & bottom */}
    <div
      style={{
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        height: 22,
        background:
          'repeating-linear-gradient(-45deg, #facc15 0px, #facc15 24px, #111827 24px, #111827 48px)',
      }}
    />

    <PosterHeader
      eyebrow="⚠ WARNING: SIEGE PURSUIT"
      line1="CRUSH 6 COLOSSAL"
      line2="CHASE BOSSES"
      sub="Interrupt Siege Volleys • Conquer Stage 100 Sky-Citadel"
      accentColor="#f87171"
      accentGrad="linear-gradient(180deg, #fef08a 0%, #fb923c 50%, #ef4444 100%)"
    />

    <div
      style={{
        position: 'absolute',
        top: 460,
        left: 72,
        zIndex: 8,
      }}
    >
      <PhoneMockup
        captureFile="cap_02_boss_stage.png"
        width={610}
        tiltDeg={-3}
        glowColor="rgba(239, 68, 68, 0.45)"
      />
    </div>

    {/* Massive Colossal Bosses bursting out on the right */}
    <Img
      src={staticFile('assets/sprites/boss_omega.png')}
      style={{
        position: 'absolute',
        top: 520,
        right: -55,
        width: 520,
        zIndex: 18,
        filter: 'drop-shadow(0 28px 34px rgba(0,0,0,0.8))',
      }}
    />
    <Img
      src={staticFile('assets/sprites/boss_juggernaut.png')}
      style={{
        position: 'absolute',
        bottom: 58,
        right: -45,
        width: 540,
        zIndex: 22,
        filter: 'drop-shadow(0 28px 36px rgba(0,0,0,0.85))',
      }}
    />
    <Img
      src={staticFile('assets/sprites/vfx_explosion.png')}
      style={{
        position: 'absolute',
        bottom: 340,
        right: 260,
        width: 240,
        zIndex: 24,
      }}
    />

    <FloatingStatChip
      icon="assets/icons/icon_emp.png"
      value="STAGE 100"
      label="OMEGA FINALE + ENDLESS"
      accent="#facc15"
      style={{ bottom: 86, left: 40, transform: 'rotate(2deg)' }}
    />
  </AbsoluteFill>
);

/* ==========================================================================
   SHOT 4: IGNITE NITRO & 6 TACTICAL ULTIMATES
   ========================================================================== */
export const StoreShot4: React.FC = () => (
  <AbsoluteFill
    style={{
      background: 'linear-gradient(168deg, #1b0d06 0%, #7c2d12 38%, #c2410c 72%, #0e0a09 100%)',
      overflow: 'hidden',
    }}
  >
    <Img
      src={staticFile('assets/sprites/bg_volcanic_sky.png')}
      style={{
        position: 'absolute',
        inset: 0,
        width: '100%',
        height: '100%',
        objectFit: 'cover',
        opacity: 0.35,
      }}
    />
    <SpeedLines color="rgba(254, 215, 170, 0.16)" />

    <PosterHeader
      eyebrow="ACTIVE COMBAT CONTROL"
      line1="IGNITE NITRO &"
      line2="6 ULTIMATES"
      sub="Missile Salvo • EMP Pulse • Cryo Nova • Orbital Sky-Beam"
      accentColor="#fdba74"
      accentGrad="linear-gradient(180deg, #fff7ed 0%, #fbbf24 48%, #f97316 100%)"
    />

    <div
      style={{
        position: 'absolute',
        top: 455,
        left: '50%',
        transform: 'translateX(-50%)',
        zIndex: 8,
      }}
    >
      <PhoneMockup
        captureFile="cap_03_nitro_weapons.png"
        width={650}
        tiltDeg={2.4}
        glowColor="rgba(249, 115, 22, 0.55)"
      />
    </div>

    <Img
      src={staticFile('assets/sprites/vfx_nitro.png')}
      style={{
        position: 'absolute',
        bottom: 240,
        left: -40,
        width: 380,
        zIndex: 19,
        transform: 'rotate(-16deg)',
        filter: 'drop-shadow(0 0 28px rgba(249,115,22,0.85))',
      }}
    />
    <Img
      src={staticFile('assets/sprites/vfx_emp.png')}
      style={{
        position: 'absolute',
        top: 660,
        right: -50,
        width: 340,
        zIndex: 19,
        filter: 'drop-shadow(0 0 24px rgba(56,189,248,0.8))',
      }}
    />

    <FloatingStatChip
      icon="assets/icons/icon_nitro.png"
      value="2× FIRE RATE"
      label="NITRO OVERDRIVE"
      accent="#f97316"
      style={{ bottom: 110, left: 36, transform: 'rotate(-2deg)' }}
    />
    <FloatingStatChip
      icon="assets/icons/icon_salvo.png"
      value="SWAP 3 OF 6"
      label="CUSTOM LOADOUT"
      accent="#38bdf8"
      style={{ top: 530, right: 32, transform: 'rotate(3deg)' }}
    />
  </AbsoluteFill>
);

/* ==========================================================================
   SHOT 5: EVOLVE 8 APEX CHASSIS TIERS
   ========================================================================== */
export const StoreShot5: React.FC = () => (
  <AbsoluteFill
    style={{
      background: 'linear-gradient(168deg, #0d1321 0%, #1e293b 42%, #78350f 82%, #0c0a09 100%)',
      overflow: 'hidden',
    }}
  >
    <TacticalGrid color="rgba(251, 191, 36, 0.06)" />
    <SpeedLines color="rgba(251, 191, 36, 0.1)" />

    <PosterHeader
      eyebrow="PERMANENT GARAGE EVOLUTION"
      line1="EVOLVE 8 APEX"
      line2="BATTLE CHASSIS"
      sub="Upgrade from Mk.1 Scout to Mk.8 Apex Sovereign"
      accentColor="#fbbf24"
      accentGrad="linear-gradient(180deg, #fef9c3 0%, #fbbf24 60%, #d97706 100%)"
    />

    {/* Evolution progression showcase banner across middle-top */}
    <div
      style={{
        position: 'relative',
        zIndex: 15,
        margin: '34px 40px 0',
        padding: '18px 20px',
        borderRadius: 24,
        background: 'rgba(10, 15, 25, 0.88)',
        border: '2px solid rgba(251, 191, 36, 0.5)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        boxShadow: '0 18px 42px rgba(0,0,0,0.55)',
      }}
    >
      {[
        { img: 'rig_t1.png', tag: 'MK.1 SCOUT', mult: '1× DMG' },
        { img: 'rig_t2.png', tag: 'MK.4 TITAN', mult: '3.5× DMG' },
        { img: 'rig_t3.png', tag: 'MK.8 APEX', mult: '24× DMG' },
      ].map((t, idx) => (
        <React.Fragment key={t.tag}>
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
            <Img
              src={staticFile(`assets/sprites/${t.img}`)}
              style={{
                width: 220,
                height: 120,
                objectFit: 'contain',
                filter: 'drop-shadow(0 10px 14px rgba(0,0,0,0.65))',
              }}
            />
            <span
              style={{
                fontFamily: "'Chakra Petch', sans-serif",
                fontSize: 20,
                fontWeight: 700,
                color: '#ffffff',
              }}
            >
              {t.tag}
            </span>
            <span
              style={{
                fontFamily: "'Chakra Petch', sans-serif",
                fontSize: 18,
                fontWeight: 700,
                color: '#fbbf24',
              }}
            >
              {t.mult}
            </span>
          </div>
          {idx < 2 && (
            <span
              style={{
                fontFamily: "'Chakra Petch', sans-serif",
                fontSize: 44,
                fontWeight: 700,
                color: '#f59e0b',
              }}
            >
              →
            </span>
          )}
        </React.Fragment>
      ))}
    </div>

    <div
      style={{
        position: 'absolute',
        top: 660,
        left: '50%',
        transform: 'translateX(-50%)',
        zIndex: 8,
      }}
    >
      <PhoneMockup captureFile="cap_07_codex_bosses.png" width={635} tiltDeg={-1.5} />
    </div>

    <FloatingStatChip
      icon="assets/icons/icon_trophy.png"
      value="16 HOSTILES"
      label="ILLUSTRATED CODEX"
      accent="#fbbf24"
      style={{ bottom: 88, right: 36, transform: 'rotate(2deg)' }}
    />
  </AbsoluteFill>
);

/* ==========================================================================
   SHOT 6: CONQUER 8 HOSTILE BIOMES
   ========================================================================== */
export const StoreShot6: React.FC = () => {
  const biomeStrips = [
    'bg_canyon_sky.png',
    'bg_volcanic_sky.png',
    'bg_tundra_sky.png',
    'bg_orbital_sky.png',
  ];
  return (
    <AbsoluteFill style={{ background: '#090e18', overflow: 'hidden' }}>
      {/* 4-Biome Vertical Split Mosaic Background */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          display: 'grid',
          gridTemplateColumns: 'repeat(4, 1fr)',
          opacity: 0.58,
        }}
      >
        {biomeStrips.map((bg) => (
          <div key={bg} style={{ overflow: 'hidden', borderRight: '2px solid rgba(255,255,255,0.18)' }}>
            <Img
              src={staticFile(`assets/sprites/${bg}`)}
              style={{ width: '100%', height: '100%', objectFit: 'cover' }}
            />
          </div>
        ))}
      </div>
      <div
        style={{
          position: 'absolute',
          inset: 0,
          background:
            'linear-gradient(180deg, rgba(8, 12, 22, 0.88) 0%, rgba(8, 12, 22, 0.35) 34%, rgba(8, 12, 22, 0.72) 100%)',
        }}
      />

      <PosterHeader
        eyebrow="DYNAMIC WEATHER & PARALLAX"
        line1="CONQUER 8"
        line2="HOSTILE BIOMES"
        sub="Sunlit Canyon • Volcanic Ridge • Glacier Pass • Orbital Bridge"
        accentColor="#34d399"
        accentGrad="linear-gradient(180deg, #d1fae5 0%, #34d399 55%, #059669 100%)"
      />

      <div
        style={{
          position: 'absolute',
          top: 455,
          left: '50%',
          transform: 'translateX(-50%)',
          zIndex: 8,
        }}
      >
        <PhoneMockup
          captureFile="cap_05_biomes.png"
          width={655}
          tiltDeg={-2}
          glowColor="rgba(52, 211, 153, 0.4)"
        />
      </div>

      <FloatingStatChip
        icon="assets/icons/icon_blueprint.png"
        value="UP TO 8.5×"
        label="BIOME SCRAP MULTIPLIER"
        accent="#34d399"
        style={{ bottom: 102, left: 36, transform: 'rotate(-2.5deg)' }}
      />
      <FloatingStatChip
        value="12 PERKS"
        label="SECTOR PRESTIGE TREE"
        accent="#38bdf8"
        style={{ top: 535, right: 32, transform: 'rotate(2.5deg)' }}
      />
    </AbsoluteFill>
  );
};

/* ==========================================================================
   SHOT 7: UPGRADE EVEN WHILE OFFLINE
   ========================================================================== */
export const StoreShot7: React.FC = () => (
  <AbsoluteFill
    style={{
      background: 'linear-gradient(168deg, #071928 0%, #0c3554 42%, #0f172a 85%, #060b14 100%)',
      overflow: 'hidden',
    }}
  >
    <TacticalGrid color="rgba(56, 189, 248, 0.08)" />
    <SpeedLines color="rgba(56, 189, 248, 0.1)" />

    <PosterHeader
      eyebrow="TRUE IDLE PROGRESSION"
      line1="UPGRADE EVEN"
      line2="WHILE OFFLINE"
      sub="12-Hour Auto-Haul • 12 Tech Labs • 3 Offline Queue Slots"
      accentColor="#38bdf8"
      accentGrad="linear-gradient(180deg, #f0f9ff 0%, #38bdf8 55%, #0284c7 100%)"
    />

    {/* Back tilted Lab phone + Front Offline Haul phone */}
    <div style={{ position: 'absolute', top: 525, left: 36, zIndex: 6 }}>
      <PhoneMockup
        captureFile="cap_04_tech_lab.png"
        width={520}
        tiltDeg={-7}
        glowColor="rgba(56, 189, 248, 0.25)"
      />
    </div>
    <div style={{ position: 'absolute', top: 475, right: 38, zIndex: 12 }}>
      <PhoneMockup
        captureFile="cap_08_offline_haul.png"
        width={575}
        tiltDeg={3.5}
        glowColor="rgba(251, 191, 36, 0.42)"
      />
    </div>

    <FloatingStatChip
      icon="assets/icons/icon_core.png"
      value="3× QUEUE"
      label="OFFLINE TECH RESEARCH"
      accent="#38bdf8"
      style={{ bottom: 112, left: 42, transform: 'rotate(-2deg)' }}
    />
    <FloatingStatChip
      icon="assets/icons/icon_scrap.png"
      value="UP TO 12H"
      label="PASSIVE SCRAP VAULT"
      accent="#fbbf24"
      style={{ top: 448, left: 40, transform: 'rotate(-3deg)' }}
    />
  </AbsoluteFill>
);

/* ==========================================================================
   SHOT 8: PURE STRATEGY. ZERO GACHA. (LIGHT + DARK MODE SHOWCASE)
   ========================================================================== */
export const StoreShot8: React.FC = () => (
  <AbsoluteFill style={{ background: '#0c111a', overflow: 'hidden' }}>
    {/* Diagonal Light Mode (Left) vs Dark Mode (Right) Split Background */}
    <div
      style={{
        position: 'absolute',
        inset: 0,
        background: 'linear-gradient(112deg, #f5f1e9 0%, #ebe2d2 49.6%, #f59e0b 49.8%, #f59e0b 50.3%, #0e1522 50.5%, #090d16 100%)',
      }}
    />
    {/* Header backdrop band so huge text stays 100% razor legible across the split */}
    <div
      style={{
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        height: 440,
        background: 'linear-gradient(180deg, rgba(10, 15, 26, 0.94) 0%, rgba(10, 15, 26, 0.86) 76%, transparent 100%)',
      }}
    />

    <PosterHeader
      eyebrow="100% FAIR • LIGHT & DARK MODE"
      line1="PURE STRATEGY."
      line2="ZERO GACHA."
      sub="Zero Paywalls • Offline Playable • Crafted by F7 Developer"
      accentColor="#fbbf24"
      accentGrad="linear-gradient(180deg, #fef08a 0%, #fbbf24 55%, #f97316 100%)"
    />

    {/* Left: Crisp Light Mode Phone */}
    <div style={{ position: 'absolute', top: 485, left: 32, zIndex: 10 }}>
      <PhoneMockup
        captureFile="cap_01_canyon_battle.png"
        width={535}
        tiltDeg={-4.5}
        glowColor="rgba(245, 158, 11, 0.25)"
      />
    </div>

    {/* Right: Sleek Dark Mode Phone */}
    <div style={{ position: 'absolute', top: 535, right: 32, zIndex: 14 }}>
      <PhoneMockup
        captureFile="cap_06_dark_fleet.png"
        width={535}
        tiltDeg={4.5}
        glowColor="rgba(56, 189, 248, 0.4)"
      />
    </div>

    {/* Bottom F7 Developer + Play Free Lockup */}
    <div
      style={{
        position: 'absolute',
        bottom: 54,
        left: '50%',
        transform: 'translateX(-50%)',
        zIndex: 25,
        display: 'flex',
        alignItems: 'center',
        gap: 20,
        padding: '16px 30px',
        borderRadius: 999,
        background: 'rgba(9, 13, 22, 0.95)',
        border: '2.5px solid #fbbf24',
        boxShadow: '0 20px 50px rgba(0,0,0,0.65)',
        whiteSpace: 'nowrap',
      }}
    >
      <Img
        src={staticFile('assets/brand/f7_mark.svg')}
        style={{ width: 46, height: 46, objectFit: 'contain' }}
      />
      <div style={{ display: 'flex', flexDirection: 'column' }}>
        <span
          style={{
            fontFamily: "'Chakra Petch', sans-serif",
            fontSize: 30,
            fontWeight: 700,
            color: '#ffffff',
            letterSpacing: 1.5,
          }}
        >
          FREE ON GOOGLE PLAY
        </span>
        <span
          style={{
            fontFamily: "'Plus Jakarta Sans', sans-serif",
            fontSize: 17,
            fontWeight: 700,
            color: '#fbbf24',
            letterSpacing: 1.2,
          }}
        >
          F7 DEVELOPER • OFFLINE READY
        </span>
      </div>
    </div>
  </AbsoluteFill>
);
