import React from 'react';
import {
  AbsoluteFill,
  Audio,
  Img,
  OffthreadVideo,
  Sequence,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';

export type TrailerProps = {
  orientation: 'landscape' | 'portrait';
};

const FONT_CSS = `
  @import url('https://fonts.googleapis.com/css2?family=Cinzel:wght@800;900&family=Montserrat:wght@800;900&display=swap');
`;

const GOLD_TEXT: React.CSSProperties = {
  fontFamily: "'Cinzel', Georgia, serif",
  fontWeight: 900,
  background: 'linear-gradient(180deg, #ffffff 0%, #ffe699 42%, #eb9e2d 78%, #b3560d 100%)',
  WebkitBackgroundClip: 'text',
  WebkitTextFillColor: 'transparent',
  filter: 'drop-shadow(0 6px 0 #261004) drop-shadow(0 16px 30px rgba(0,0,0,0.8))',
  textTransform: 'uppercase',
  lineHeight: 0.98,
  letterSpacing: '0.025em',
};

const SandSparksLayer: React.FC<{ count?: number; color?: string }> = ({
  count = 26,
  color = '#ffd978',
}) => {
  const frame = useCurrentFrame();
  const { width, height } = useVideoConfig();
  return (
    <AbsoluteFill style={{ pointerEvents: 'none', overflow: 'hidden' }}>
      {Array.from({ length: count }).map((_, i) => {
        const seed = (i * 137.5) % 100;
        const speed = 3.2 + (i % 5) * 1.6;
        const x = ((seed * 19.7 + frame * speed * 2.1) % (width + 120)) - 60;
        const y = ((i * 89.3 + height - frame * speed * 1.1) % (height + 120)) - 60;
        const sz = 4 + (i % 4) * 3;
        const op = 0.25 + 0.55 * Math.abs(Math.sin(frame * 0.08 + i));
        return (
          <div
            key={i}
            style={{
              position: 'absolute',
              left: x,
              top: y,
              width: sz * 2.8,
              height: sz * 0.75,
              borderRadius: 99,
              background: color,
              opacity: op,
              transform: 'rotate(-16deg)',
              boxShadow: `0 0 ${sz * 2}px ${color}`,
            }}
          />
        );
      })}
    </AbsoluteFill>
  );
};

const GeoLattice: React.FC<{ opacity?: number }> = ({ opacity = 0.11 }) => (
  <AbsoluteFill
    style={{
      pointerEvents: 'none',
      opacity,
      backgroundImage:
        'repeating-linear-gradient(45deg, rgba(255,214,112,0.55) 0 1px, transparent 1px 48px), repeating-linear-gradient(-45deg, rgba(255,214,112,0.55) 0 1px, transparent 1px 48px)',
    }}
  />
);

const FlashCut: React.FC<{ color?: string }> = ({ color = '#ffe399' }) => {
  const frame = useCurrentFrame();
  const op = interpolate(frame, [0, 3, 12], [0.92, 0.45, 0], {
    extrapolateRight: 'clamp',
  });
  return (
    <AbsoluteFill
      style={{
        background: color,
        opacity: op,
        pointerEvents: 'none',
        mixBlendMode: 'screen',
      }}
    />
  );
};

const PhoneFrame: React.FC<{
  videoSrc?: string;
  imgSrc?: string;
  width: number;
  height: number;
  rotateY?: number;
  rotateZ?: number;
  darkBezel?: boolean;
  startFrom?: number;
}> = ({
  videoSrc,
  imgSrc,
  width,
  height,
  rotateY = -8,
  rotateZ = -2,
  darkBezel = false,
  startFrom = 0,
}) => {
  const bezelBg = darkBezel
    ? 'linear-gradient(145deg, #98b9ff 0%, #2c4374 30%, #0e1426 65%, #e3a23d 100%)'
    : 'linear-gradient(145deg, #f5c668 0%, #8e4e16 28%, #251308 62%, #d9993c 100%)';

  return (
    <div
      style={{
        width,
        height,
        padding: Math.round(width * 0.025),
        borderRadius: Math.round(width * 0.085),
        background: bezelBg,
        boxShadow:
          '0 34px 78px rgba(0,0,0,0.78), 0 0 0 3px rgba(255,224,140,0.55), inset 0 2px 5px rgba(255,245,204,0.65)',
        transform: `perspective(1500px) rotateY(${rotateY}deg) rotateZ(${rotateZ}deg)`,
        position: 'relative',
      }}
    >
      <div
        style={{
          width: '100%',
          height: '100%',
          borderRadius: Math.round(width * 0.062),
          overflow: 'hidden',
          position: 'relative',
          background: '#120a05',
          border: '2px solid #160a03',
        }}
      >
        <div
          style={{
            position: 'absolute',
            top: 5,
            left: '50%',
            transform: 'translateX(-50%)',
            width: Math.round(width * 0.12),
            height: 5,
            borderRadius: 99,
            background: 'rgba(18,9,4,0.7)',
            zIndex: 10,
          }}
        />
        {videoSrc ? (
          <OffthreadVideo
            src={staticFile(videoSrc)}
            startFrom={startFrom}
            muted
            style={{ width: '100%', height: '100%', objectFit: 'cover' }}
          />
        ) : imgSrc ? (
          <Img
            src={staticFile(imgSrc)}
            style={{ width: '100%', height: '100%', objectFit: 'cover' }}
          />
        ) : null}
      </div>
    </div>
  );
};

const PillBadge: React.FC<{
  text: string;
  tone?: 'teal' | 'copper' | 'crimson' | 'night';
  fontSize?: number;
}> = ({ text, tone = 'teal', fontSize = 24 }) => {
  const styles: Record<string, React.CSSProperties> = {
    teal: {
      background: 'linear-gradient(135deg, #0b6e73, #17aeb2)',
      border: '2.5px solid #80fff8',
      color: '#ffffff',
    },
    copper: {
      background: 'linear-gradient(135deg, #8c340b, #d96e1c)',
      border: '2.5px solid #ffd87a',
      color: '#fff8e4',
    },
    crimson: {
      background: 'linear-gradient(135deg, #87110a, #de3a18)',
      border: '2.5px solid #ffae66',
      color: '#fff4e0',
    },
    night: {
      background: 'linear-gradient(135deg, #1b2852, #324f91)',
      border: '2.5px solid #9cc2ff',
      color: '#eef5ff',
    },
  };
  return (
    <div
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        padding: `${Math.round(fontSize * 0.44)}px ${Math.round(fontSize * 1.15)}px`,
        borderRadius: 99,
        fontFamily: "'Montserrat', sans-serif",
        fontSize,
        fontWeight: 900,
        letterSpacing: '0.15em',
        textTransform: 'uppercase',
        boxShadow: '0 10px 28px rgba(0,0,0,0.48)',
        ...styles[tone],
      }}
    >
      {text}
    </div>
  );
};

/* ============================================================================
   SCENE 1 (0.0s - 3.6s | f 0..108): EXPLOSIVE 3-SECOND HOOK
   ============================================================================ */
const Scene1Hook: React.FC<{ isPortrait: boolean }> = ({ isPortrait }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const slam = spring({ frame: Math.max(0, frame - 3), fps, config: { damping: 11, stiffness: 190 } });
  const subSlam = spring({ frame: Math.max(0, frame - 24), fps, config: { damping: 12, stiffness: 150 } });
  const phoneIn = spring({ frame: Math.max(0, frame - 10), fps, config: { damping: 14, stiffness: 120 } });
  const ramIn = spring({ frame: Math.max(0, frame - 42), fps, config: { damping: 10, stiffness: 180 } });

  // Explosive camera shake right at frame 4 (ram boom!)
  const shakeAmt = frame >= 3 && frame < 15 ? (15 - frame) * 1.6 : 0;
  const sx = Math.sin(frame * 4.7) * shakeAmt;
  const sy = Math.cos(frame * 5.9) * shakeAmt;
  const bgScale = interpolate(frame, [0, 108], [1.04, 1.16]);

  return (
    <AbsoluteFill style={{ transform: `translate(${sx}px, ${sy}px)` }}>
      <Img
        src={staticFile('assets/splash_dune_caravan.webp')}
        style={{
          position: 'absolute',
          inset: 0,
          width: '100%',
          height: '100%',
          objectFit: 'cover',
          transform: `scale(${bgScale})`,
          filter: 'saturate(1.28) contrast(1.1)',
        }}
      />
      <AbsoluteFill
        style={{
          background: isPortrait
            ? 'linear-gradient(180deg, rgba(16,28,38,0.92) 0%, rgba(28,16,7,0.72) 34%, rgba(24,12,5,0.42) 66%, rgba(16,8,3,0.92) 100%)'
            : 'linear-gradient(95deg, rgba(14,24,34,0.95) 0%, rgba(26,15,6,0.82) 48%, rgba(24,12,5,0.34) 76%, rgba(16,8,3,0.78) 100%)',
        }}
      />
      <GeoLattice />
      <SandSparksLayer count={30} />

      <div
        style={{
          position: 'absolute',
          inset: 0,
          display: 'flex',
          flexDirection: isPortrait ? 'column' : 'row',
          alignItems: 'center',
          justifyContent: isPortrait ? 'space-between' : 'space-between',
          padding: isPortrait ? '96px 56px 70px' : '64px 96px',
          gap: isPortrait ? 34 : 56,
        }}
      >
        {/* Left/Top Kinetic Hook Text */}
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: isPortrait ? 'center' : 'flex-start',
            textAlign: isPortrait ? 'center' : 'left',
            gap: 20,
            maxWidth: isPortrait ? 960 : 920,
            zIndex: 10,
          }}
        >
          <div style={{ transform: `scale(${slam})`, opacity: slam }}>
            <PillBadge text="F7 DEVELOPER PRESENTS" tone="teal" fontSize={isPortrait ? 24 : 20} />
          </div>
          <div
            style={{
              ...GOLD_TEXT,
              fontSize: isPortrait ? 92 : 96,
              transform: `scale(${interpolate(slam, [0, 1], [1.45, 1])})`,
              opacity: slam,
            }}
          >
            THE DESERT HAS
            <br />
            NO MERCY.
          </div>
          <div
            style={{
              fontFamily: "'Montserrat', sans-serif",
              fontSize: isPortrait ? 38 : 36,
              fontWeight: 900,
              color: '#fff6dd',
              textShadow: '0 4px 16px rgba(0,0,0,0.95)',
              transform: `translateY(${interpolate(subSlam, [0, 1], [40, 0])}px)`,
              opacity: subSlam,
            }}
          >
            BUILD THE <span style={{ color: '#70fff8' }}>SANDSHIP</span> THAT BREAKS IT.
          </div>
        </div>

        {/* Right/Bottom Live Battle Phone + Pop-Out 3D Rammer */}
        <div
          style={{
            position: 'relative',
            transform: `translateY(${interpolate(phoneIn, [0, 1], [140, 0])}px) scale(${interpolate(phoneIn, [0, 1], [0.88, 1])})`,
            opacity: phoneIn,
            zIndex: 8,
          }}
        >
          <PhoneFrame
            videoSrc="clips/clip_battle_day.mp4"
            width={isPortrait ? 580 : 460}
            height={isPortrait ? 1140 : 910}
            rotateY={-10}
            rotateZ={-2}
          />
          <Img
            src={staticFile('assets/loco_rammer.png')}
            style={{
              position: 'absolute',
              width: isPortrait ? 270 : 230,
              right: isPortrait ? -70 : -65,
              top: isPortrait ? 90 : 70,
              transform: `scale(${ramIn}) rotate(-16deg)`,
              filter: 'drop-shadow(0 24px 32px rgba(0,0,0,0.82))',
            }}
          />
          <div
            style={{
              position: 'absolute',
              left: isPortrait ? -55 : -75,
              bottom: isPortrait ? 180 : 140,
              padding: '14px 26px',
              borderRadius: 16,
              background: 'linear-gradient(180deg, #4b2009, #1d0c04)',
              border: '3px solid #ffba42',
              color: '#ffae34',
              fontFamily: "'Montserrat', sans-serif",
              fontSize: isPortrait ? 34 : 30,
              fontWeight: 900,
              boxShadow: '0 16px 36px rgba(0,0,0,0.75)',
              transform: `scale(${ramIn}) rotate(-5deg)`,
            }}
          >
            89 RAM!
          </div>
        </div>
      </div>

      <FlashCut color="#ffdf88" />
    </AbsoluteFill>
  );
};

/* ============================================================================
   SCENE 2 (3.6s - 8.6s | f 108..258): POSITIONAL SYNERGIES & STEAM LOOPS
   ============================================================================ */
const Scene2Synergy: React.FC<{ isPortrait: boolean }> = ({ isPortrait }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const titleIn = spring({ frame, fps, config: { damping: 13, stiffness: 160 } });
  const c1 = spring({ frame: Math.max(0, frame - 12), fps, config: { damping: 12, stiffness: 170 } });
  const c2 = spring({ frame: Math.max(0, frame - 28), fps, config: { damping: 12, stiffness: 170 } });
  const c3 = spring({ frame: Math.max(0, frame - 44), fps, config: { damping: 12, stiffness: 170 } });
  const pulseY = (frame * 6) % 100;

  return (
    <AbsoluteFill>
      <Img
        src={staticFile('assets/bg_desert_vista_light.webp')}
        style={{
          position: 'absolute',
          inset: 0,
          width: '100%',
          height: '100%',
          objectFit: 'cover',
          filter: 'saturate(1.22) contrast(1.06)',
        }}
      />
      <AbsoluteFill
        style={{
          background:
            'linear-gradient(160deg, rgba(8,46,52,0.95) 0%, rgba(16,24,28,0.84) 48%, rgba(14,22,26,0.92) 100%)',
        }}
      />
      <GeoLattice opacity={0.14} />
      <SandSparksLayer count={24} color="#6dfbf4" />

      <div
        style={{
          position: 'absolute',
          inset: 0,
          display: 'flex',
          flexDirection: isPortrait ? 'column' : 'row',
          alignItems: 'center',
          justifyContent: 'space-around',
          padding: isPortrait ? '90px 54px 70px' : '64px 86px',
          gap: isPortrait ? 34 : 50,
        }}
      >
        {/* Animated Live 3-Carriage Synergy Diagram */}
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: isPortrait ? 'center' : 'flex-start',
            textAlign: isPortrait ? 'center' : 'left',
            gap: 22,
            maxWidth: isPortrait ? 960 : 880,
          }}
        >
          <PillBadge text="POSITIONAL LINK SYNERGY" tone="teal" fontSize={isPortrait ? 24 : 20} />
          <div
            style={{
              ...GOLD_TEXT,
              fontSize: isPortrait ? 82 : 82,
              transform: `translateY(${interpolate(titleIn, [0, 1], [45, 0])}px)`,
              opacity: titleIn,
            }}
          >
            CHAIN STEAM &amp;
            <br />
            WATER LOOPS
          </div>

          {/* 3 Live Linked 3D Blender Carriages */}
          <div
            style={{
              display: 'flex',
              flexDirection: 'row',
              alignItems: 'center',
              gap: 18,
              padding: '22px 26px',
              borderRadius: 24,
              background: 'rgba(10, 26, 30, 0.90)',
              border: '3px solid #59f2ea',
              boxShadow: '0 24px 52px rgba(0,0,0,0.68)',
            }}
          >
            {[
              { img: 'assets/car_boiler.png', label: 'HEAT VENT', anim: c1, col: '#ffae34' },
              { img: 'assets/car_cistern.png', label: 'CONDENSER', anim: c2, col: '#6bf8f0' },
              { img: 'assets/car_artillery.png', label: '2.0× ROF', anim: c3, col: '#ffe275' },
            ].map((item, idx) => (
              <React.Fragment key={item.label}>
                <div
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    gap: 8,
                    transform: `scale(${item.anim})`,
                    opacity: item.anim,
                  }}
                >
                  <Img
                    src={staticFile(item.img)}
                    style={{
                      width: isPortrait ? 168 : 165,
                      filter: 'drop-shadow(0 12px 18px rgba(0,0,0,0.75))',
                    }}
                  />
                  <div
                    style={{
                      padding: '5px 14px',
                      borderRadius: 99,
                      background: 'rgba(26,14,6,0.94)',
                      border: `2px solid ${item.col}`,
                      color: item.col,
                      fontSize: 17,
                      fontWeight: 900,
                      letterSpacing: '0.08em',
                    }}
                  >
                    {item.label}
                  </div>
                </div>
                {idx < 2 && (
                  <div
                    style={{
                      width: 54,
                      height: 12,
                      borderRadius: 99,
                      background: 'linear-gradient(90deg, #ffae34, #4ef5ed)',
                      position: 'relative',
                      overflow: 'hidden',
                    }}
                  >
                    <div
                      style={{
                        position: 'absolute',
                        top: 0,
                        bottom: 0,
                        left: `${pulseY - 25}%`,
                        width: 24,
                        background: '#ffffff',
                        borderRadius: 99,
                        filter: 'blur(2px)',
                      }}
                    />
                  </div>
                )}
              </React.Fragment>
            ))}
          </div>

          <div
            style={{
              fontFamily: "'Montserrat', sans-serif",
              fontSize: isPortrait ? 30 : 28,
              fontWeight: 900,
              color: '#dffef9',
              textShadow: '0 3px 12px rgba(0,0,0,0.85)',
            }}
          >
            REORDER 3 TO 7 CARRIAGES MID-BATTLE · <span style={{ color: '#ffd85e' }}>7 SYNERGY TAGS</span>
          </div>
        </div>

        {/* Live Battle Video Showcase */}
        <PhoneFrame
          videoSrc="clips/clip_battle_day.mp4"
          startFrom={45}
          width={isPortrait ? 520 : 450}
          height={isPortrait ? 1020 : 890}
          rotateY={9}
          rotateZ={2}
        />
      </div>

      <FlashCut color="#70fff8" />
    </AbsoluteFill>
  );
};

/* ============================================================================
   SCENE 3 (8.6s - 13.6s | f 258..408): BRONZE COMMAND ORDERS + 0.25x SLOW-MO AIM
   ============================================================================ */
const Scene3Orders: React.FC<{ isPortrait: boolean }> = ({ isPortrait }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const titleIn = spring({ frame, fps, config: { damping: 12, stiffness: 165 } });
  const card1 = spring({ frame: Math.max(0, frame - 14), fps, config: { damping: 11, stiffness: 150 } });
  const card2 = spring({ frame: Math.max(0, frame - 26), fps, config: { damping: 11, stiffness: 150 } });
  const card3 = spring({ frame: Math.max(0, frame - 38), fps, config: { damping: 11, stiffness: 150 } });

  const blastProg = interpolate(frame, [52, 76], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });

  const cards = [
    { cost: '16S', cls: '#b54f0e', title: 'BROADSIDE VOLLEY', tag: 'ZONE', anim: card1, rot: -12, y: 18 },
    { cost: '12W', cls: '#0d7378', title: 'BOILER OVERDRIVE', tag: 'CONVOY', anim: card2, rot: 0, y: -16 },
    { cost: '20S', cls: '#b54f0e', title: 'MORTAR BARRAGE', tag: 'ARTILLERY', anim: card3, rot: 12, y: 18 },
  ];

  return (
    <AbsoluteFill>
      <Img
        src={staticFile('assets/bg_salvage_yard.webp')}
        style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover' }}
      />
      <AbsoluteFill
        style={{
          background:
            'linear-gradient(155deg, rgba(44,18,6,0.94) 0%, rgba(36,16,6,0.82) 48%, rgba(20,9,3,0.95) 100%)',
        }}
      />
      <GeoLattice />
      <SandSparksLayer count={26} color="#ffae34" />

      {/* Expanding golden artillery blast ring synced to 10.4s mortar thump! */}
      {blastProg > 0 && blastProg < 1 && (
        <div
          style={{
            position: 'absolute',
            left: '50%',
            top: '50%',
            width: 140 + blastProg * 950,
            height: 140 + blastProg * 950,
            borderRadius: '50%',
            border: `${Math.max(2, (1 - blastProg) * 18)}px solid #ffba42`,
            transform: 'translate(-50%, -50%)',
            opacity: (1 - blastProg) * 0.85,
            pointerEvents: 'none',
          }}
        />
      )}

      <div
        style={{
          position: 'absolute',
          inset: 0,
          display: 'flex',
          flexDirection: isPortrait ? 'column' : 'row',
          alignItems: 'center',
          justifyContent: 'space-around',
          padding: isPortrait ? '90px 48px 70px' : '64px 86px',
          gap: isPortrait ? 30 : 48,
        }}
      >
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: isPortrait ? 'center' : 'flex-start',
            textAlign: isPortrait ? 'center' : 'left',
            gap: 24,
            maxWidth: isPortrait ? 960 : 880,
            zIndex: 12,
          }}
        >
          <PillBadge text="0.25× TACTICAL SLOW-MO AIM" tone="copper" fontSize={isPortrait ? 24 : 20} />
          <div
            style={{
              ...GOLD_TEXT,
              fontSize: isPortrait ? 82 : 84,
              transform: `scale(${interpolate(titleIn, [0, 1], [1.22, 1])})`,
              opacity: titleIn,
            }}
          >
            UNLEASH BRONZE
            <br />
            COMMAND ORDERS
          </div>

          {/* 3 Fanned Hammered Bronze Command Tablets */}
          <div style={{ display: 'flex', gap: 18, alignItems: 'center', marginTop: 10 }}>
            {cards.map((c) => (
              <div
                key={c.title}
                style={{
                  width: isPortrait ? 255 : 235,
                  height: isPortrait ? 335 : 310,
                  backgroundImage: `url(${staticFile('assets/card_frame_bronze.webp')})`,
                  backgroundSize: '100% 100%',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '44px 30px 50px',
                  textAlign: 'center',
                  transform: `translateY(${interpolate(c.anim, [0, 1], [180, c.y])}px) rotate(${c.rot}deg) scale(${c.anim})`,
                  opacity: c.anim,
                  filter: 'drop-shadow(0 24px 34px rgba(0,0,0,0.82))',
                }}
              >
                <div
                  style={{
                    padding: '5px 16px',
                    borderRadius: 99,
                    background: c.cls,
                    border: '2px solid #ffe299',
                    color: '#fff',
                    fontFamily: "'Montserrat', sans-serif",
                    fontSize: 21,
                    fontWeight: 900,
                  }}
                >
                  {c.cost}
                </div>
                <div
                  style={{
                    fontFamily: "'Cinzel', Georgia, serif",
                    fontSize: 23,
                    fontWeight: 900,
                    color: '#220e04',
                    lineHeight: 1.08,
                  }}
                >
                  {c.title}
                </div>
                <div
                  style={{
                    fontFamily: "'Montserrat', sans-serif",
                    fontSize: 16,
                    fontWeight: 900,
                    color: '#6b3a14',
                    letterSpacing: '0.1em',
                  }}
                >
                  {c.tag}
                </div>
              </div>
            ))}
          </div>
        </div>

        <PhoneFrame
          imgSrc="assets/raw_03_orders_slowmo.png"
          width={isPortrait ? 500 : 450}
          height={isPortrait ? 980 : 890}
          rotateY={-8}
          rotateZ={-2}
        />
      </div>

      <FlashCut color="#ffba42" />
    </AbsoluteFill>
  );
};

/* ============================================================================
   SCENE 4 (13.6s - 18.6s | f 408..558): COLOSSAL BOSS DREADNOUGHT SHOWDOWN
   ============================================================================ */
const Scene4Boss: React.FC<{ isPortrait: boolean }> = ({ isPortrait }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const bossSlam = spring({ frame: Math.max(0, frame - 4), fps, config: { damping: 10, stiffness: 170 } });
  const shake = frame < 18 ? (18 - frame) * 1.4 : 0;
  const sx = Math.sin(frame * 5.3) * shake;
  const sy = Math.cos(frame * 6.1) * shake;
  const reticleRot = frame * 3.2;

  return (
    <AbsoluteFill style={{ transform: `translate(${sx}px, ${sy}px)` }}>
      <Img
        src={staticFile('assets/bg_desert_vista_dark.webp')}
        style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover' }}
      />
      <AbsoluteFill
        style={{
          background:
            'radial-gradient(circle at 50% 45%, rgba(220,52,18,0.42) 0%, rgba(44,10,4,0.92) 66%, rgba(16,4,2,0.98) 100%)',
        }}
      />
      <GeoLattice opacity={0.14} />
      <SandSparksLayer count={32} color="#ff6c36" />

      <div
        style={{
          position: 'absolute',
          inset: 0,
          display: 'flex',
          flexDirection: isPortrait ? 'column' : 'row',
          alignItems: 'center',
          justifyContent: 'space-around',
          padding: isPortrait ? '86px 50px 70px' : '64px 86px',
          gap: isPortrait ? 30 : 48,
        }}
      >
        {/* Left/Top Colossal 3D Blender Dreadnought + Weakpoint Target Reticles */}
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: isPortrait ? 'center' : 'flex-start',
            textAlign: isPortrait ? 'center' : 'left',
            gap: 20,
            maxWidth: isPortrait ? 960 : 880,
          }}
        >
          <PillBadge text="WARNING · MEGA-CRAWLER BOSS" tone="crimson" fontSize={isPortrait ? 24 : 20} />
          <div style={{ ...GOLD_TEXT, fontSize: isPortrait ? 80 : 82 }}>
            SHATTER COLOSSAL
            <br />
            DREADNOUGHTS
          </div>

          <div
            style={{
              position: 'relative',
              width: isPortrait ? 460 : 440,
              height: isPortrait ? 400 : 390,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              transform: `scale(${bossSlam})`,
            }}
          >
            <Img
              src={staticFile('assets/boss_dreadnought.png')}
              style={{
                width: isPortrait ? 390 : 380,
                filter: 'drop-shadow(0 28px 40px rgba(0,0,0,0.9))',
              }}
            />
            {/* Spinning Tactical Weakpoint Reticles */}
            {[
              { left: 32, top: 140, label: 'MORTAR POD' },
              { right: 24, top: 140, label: 'ARMOR PLOW' },
            ].map((wp) => (
              <div
                key={wp.label}
                style={{
                  position: 'absolute',
                  left: wp.left,
                  right: wp.right,
                  top: wp.top,
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  gap: 6,
                }}
              >
                <div
                  style={{
                    width: 68,
                    height: 68,
                    borderRadius: '50%',
                    border: '4px dashed #ffae34',
                    transform: `rotate(${reticleRot}deg)`,
                    boxShadow: '0 0 22px rgba(255,96,36,0.75)',
                  }}
                />
                <div
                  style={{
                    padding: '4px 12px',
                    borderRadius: 6,
                    background: 'rgba(135,16,8,0.94)',
                    border: '1.5px solid #ffba66',
                    color: '#fff4d8',
                    fontFamily: "'Montserrat', sans-serif",
                    fontSize: 15,
                    fontWeight: 900,
                  }}
                >
                  {wp.label}
                </div>
              </div>
            ))}
          </div>

          <div
            style={{
              fontFamily: "'Montserrat', sans-serif",
              fontSize: isPortrait ? 28 : 26,
              fontWeight: 900,
              color: '#ffe2c2',
            }}
          >
            DESTROY SUBSYSTEMS · <span style={{ color: '#ffae34' }}>EXPOSE THE FURNACE CORE</span>
          </div>
        </div>

        {/* Live Boss Fight Footage */}
        <PhoneFrame
          videoSrc="clips/clip_boss_fight.mp4"
          width={isPortrait ? 500 : 450}
          height={isPortrait ? 980 : 890}
          rotateY={8}
          rotateZ={2}
        />
      </div>

      <FlashCut color="#ff5e2b" />
    </AbsoluteFill>
  );
};

/* ============================================================================
   SCENE 5 (18.6s - 23.7s | f 558..710): 220+ MODULES · 4 DUNESCAPES · DAY & NIGHT
   ============================================================================ */
const Scene5DepthAndThemes: React.FC<{ isPortrait: boolean }> = ({ isPortrait }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const countVal = Math.min(220, Math.round(interpolate(frame, [4, 58], [0, 220], { extrapolateRight: 'clamp' })));
  const nightWipe = interpolate(frame, [74, 102], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const isNightPhase = nightWipe > 0.45;

  const locos = [
    'assets/loco_rammer.png',
    'assets/loco_glider.png',
    'assets/loco_solar.png',
    'assets/loco_hauler.png',
    'assets/loco_siege.png',
  ];

  return (
    <AbsoluteFill>
      {/* Sunlit Day Background */}
      <Img
        src={staticFile('assets/bg_bazaar_oasis.webp')}
        style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover' }}
      />
      <AbsoluteFill
        style={{
          background:
            'linear-gradient(160deg, rgba(24,38,42,0.92) 0%, rgba(34,20,10,0.82) 52%, rgba(16,10,5,0.94) 100%)',
        }}
      />

      {/* Dramatic Diagonal Wipe into Starlit Night Theme! */}
      <AbsoluteFill
        style={{
          clipPath: `polygon(0 0, ${nightWipe * 140}% 0, ${Math.max(0, nightWipe * 140 - 35)}% 100%, 0 100%)`,
          background:
            'linear-gradient(155deg, rgba(10,16,38,0.96) 0%, rgba(16,24,52,0.88) 55%, rgba(8,10,22,0.97) 100%)',
        }}
      />
      <GeoLattice opacity={0.12} />
      <SandSparksLayer count={24} color={isNightPhase ? '#9ec2ff' : '#ffd86b'} />

      <div
        style={{
          position: 'absolute',
          inset: 0,
          display: 'flex',
          flexDirection: isPortrait ? 'column' : 'row',
          alignItems: 'center',
          justifyContent: 'space-around',
          padding: isPortrait ? '88px 50px 70px' : '64px 86px',
          gap: isPortrait ? 32 : 48,
        }}
      >
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: isPortrait ? 'center' : 'flex-start',
            textAlign: isPortrait ? 'center' : 'left',
            gap: 22,
            maxWidth: isPortrait ? 960 : 880,
            zIndex: 12,
          }}
        >
          <PillBadge
            text={isNightPhase ? 'SUNLIT DAY & STARLIT NIGHT' : 'ENDLESS ENGINEERING DEPTH'}
            tone={isNightPhase ? 'night' : 'teal'}
            fontSize={isPortrait ? 24 : 20}
          />
          <div style={{ ...GOLD_TEXT, fontSize: isPortrait ? 84 : 86 }}>
            {countVal}+ MODULES
            <br />
            4 DUNESCAPES
          </div>

          {/* 5 Lead Locomotives Cascading Lineup */}
          <div style={{ display: 'flex', gap: 14, alignItems: 'center', flexWrap: 'wrap', justifyContent: 'center' }}>
            {locos.map((l, idx) => {
              const s = spring({ frame: Math.max(0, frame - idx * 6), fps, config: { damping: 12, stiffness: 180 } });
              return (
                <div
                  key={l}
                  style={{
                    width: isPortrait ? 156 : 148,
                    height: isPortrait ? 156 : 148,
                    borderRadius: 22,
                    background: 'rgba(18,12,7,0.88)',
                    border: '2.5px solid #e6b04c',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    transform: `scale(${s})`,
                    boxShadow: '0 14px 28px rgba(0,0,0,0.65)',
                  }}
                >
                  <Img src={staticFile(l)} style={{ width: '86%', height: '86%', objectFit: 'contain' }} />
                </div>
              );
            })}
          </div>

          <div
            style={{
              fontFamily: "'Montserrat', sans-serif",
              fontSize: isPortrait ? 29 : 27,
              fontWeight: 900,
              color: isNightPhase ? '#dbeaff' : '#fff3d4',
            }}
          >
            5 LOCOMOTIVES · 15 DIFFICULTY TIERS · <span style={{ color: '#70fff8' }}>DAILY SEED &amp; ENDLESS</span>
          </div>
        </div>

        {/* Cross-fade from Parchment Map -> Live Starlit Night Battle Video! */}
        <div style={{ position: 'relative' }}>
          {!isNightPhase ? (
            <PhoneFrame
              imgSrc="assets/raw_05_map.png"
              width={isPortrait ? 510 : 450}
              height={isPortrait ? 1000 : 890}
              rotateY={-7}
              rotateZ={-1.5}
            />
          ) : (
            <PhoneFrame
              videoSrc="clips/clip_battle_night.mp4"
              width={isPortrait ? 510 : 450}
              height={isPortrait ? 1000 : 890}
              rotateY={-7}
              rotateZ={-1.5}
              darkBezel
            />
          )}
        </div>
      </div>

      <FlashCut color="#ffe8a6" />
    </AbsoluteFill>
  );
};

/* ============================================================================
   SCENE 6 (23.7s - 30.0s | f 710..900): EPIC LOGO LOCKUP & GOOGLE PLAY CTA
   ============================================================================ */
const Scene6CTA: React.FC<{ isPortrait: boolean }> = ({ isPortrait }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const iconPop = spring({ frame: Math.max(0, frame - 3), fps, config: { damping: 10, stiffness: 155 } });
  const titlePop = spring({ frame: Math.max(0, frame - 16), fps, config: { damping: 12, stiffness: 140 } });
  const ctaPop = spring({ frame: Math.max(0, frame - 34), fps, config: { damping: 11, stiffness: 150 } });
  const sheenX = interpolate(frame, [20, 70], [-140, 240], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const ctaPulse = 1 + Math.sin(frame * 0.22) * 0.032;

  return (
    <AbsoluteFill>
      <Img
        src={staticFile('assets/splash_dune_caravan.webp')}
        style={{
          position: 'absolute',
          inset: 0,
          width: '100%',
          height: '100%',
          objectFit: 'cover',
          filter: 'saturate(1.25) brightness(0.42)',
        }}
      />
      <AbsoluteFill
        style={{
          background:
            'radial-gradient(circle at 50% 42%, rgba(255,196,68,0.28) 0%, rgba(22,12,5,0.88) 62%, rgba(12,6,2,0.97) 100%)',
        }}
      />
      <GeoLattice opacity={0.15} />
      <SandSparksLayer count={34} color="#ffe07d" />

      <div
        style={{
          position: 'absolute',
          inset: 0,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          textAlign: 'center',
          padding: isPortrait ? '80px 56px' : '50px 100px',
          gap: isPortrait ? 30 : 20,
        }}
      >
        {/* Ultra-Vivid App Icon Hero Slam with Metallic Sheen Sweep */}
        <div
          style={{
            position: 'relative',
            width: isPortrait ? 280 : 220,
            height: isPortrait ? 280 : 220,
            borderRadius: isPortrait ? 62 : 48,
            overflow: 'hidden',
            border: '5px solid #ffd86e',
            boxShadow: '0 28px 66px rgba(0,0,0,0.82), 0 0 48px rgba(255,196,68,0.45)',
            transform: `scale(${iconPop})`,
          }}
        >
          <Img
            src={staticFile('assets/app_icon_1024x1024.png')}
            style={{ width: '100%', height: '100%', objectFit: 'cover' }}
          />
          <div
            style={{
              position: 'absolute',
              top: -40,
              bottom: -40,
              left: `${sheenX}%`,
              width: 75,
              background: 'linear-gradient(90deg, transparent, rgba(255,255,255,0.65), transparent)',
              transform: 'rotate(22deg)',
            }}
          />
        </div>

        <div
          style={{
            ...GOLD_TEXT,
            fontSize: isPortrait ? 104 : 96,
            transform: `scale(${titlePop})`,
            opacity: titlePop,
          }}
        >
          DUNE CARAVAN
        </div>

        <div
          style={{
            padding: '10px 36px',
            borderRadius: 10,
            background: 'linear-gradient(90deg, #7d360d 0%, #c4641c 50%, #7d360d 100%)',
            border: '3px solid #ffd46a',
            color: '#fff6dc',
            fontFamily: "'Cinzel', Georgia, serif",
            fontSize: isPortrait ? 34 : 30,
            fontWeight: 900,
            letterSpacing: '0.2em',
            boxShadow: '0 14px 30px rgba(0,0,0,0.65)',
            transform: `scale(${titlePop})`,
            opacity: titlePop,
          }}
        >
          SANDSHIP CONVOY
        </div>

        <div
          style={{
            fontFamily: "'Montserrat', sans-serif",
            fontSize: isPortrait ? 30 : 26,
            fontWeight: 900,
            color: '#e0fffb',
            letterSpacing: '0.08em',
            opacity: titlePop,
          }}
        >
          PURE TACTICAL ROGUELITE · <span style={{ color: '#ffd866' }}>ZERO GACHA</span> · OFFLINE READY
        </div>

        {/* High-Conversion Google Play CTA Button */}
        <div
          style={{
            marginTop: isPortrait ? 18 : 8,
            padding: isPortrait ? '24px 56px' : '18px 48px',
            borderRadius: 99,
            background: 'linear-gradient(135deg, #0d7a7e 0%, #19bfb8 52%, #0d7a7e 100%)',
            border: '4px solid #96fff9',
            color: '#ffffff',
            fontFamily: "'Montserrat', sans-serif",
            fontSize: isPortrait ? 36 : 30,
            fontWeight: 900,
            letterSpacing: '0.12em',
            textTransform: 'uppercase',
            boxShadow: '0 22px 48px rgba(0,0,0,0.72), 0 0 38px rgba(32,224,216,0.48)',
            transform: `scale(${ctaPop * ctaPulse})`,
            opacity: ctaPop,
          }}
        >
          PLAY NOW ON GOOGLE PLAY
        </div>

        <div
          style={{
            marginTop: isPortrait ? 14 : 4,
            padding: '8px 22px',
            borderRadius: 8,
            background: 'rgba(18,10,4,0.86)',
            border: '2px solid rgba(246,198,96,0.75)',
            color: '#ffe399',
            fontFamily: "'Montserrat', sans-serif",
            fontSize: 20,
            fontWeight: 900,
            letterSpacing: '0.2em',
            opacity: ctaPop,
          }}
        >
          F7 DEVELOPER
        </div>
      </div>

      <FlashCut color="#fff0b8" />
    </AbsoluteFill>
  );
};

export const DuneCaravanTrailer: React.FC<TrailerProps> = ({ orientation }) => {
  const isPortrait = orientation === 'portrait';
  return (
    <AbsoluteFill style={{ backgroundColor: '#140b05' }}>
      <style>{FONT_CSS}</style>
      {/* 100% Non-Musical Master Audio Track: English VO + Layered Tactile Desert Foley SFX */}
      <Audio src={staticFile('trailer_audio_master.mp3')} />

      <Sequence from={0} durationInFrames={108}>
        <Scene1Hook isPortrait={isPortrait} />
      </Sequence>
      <Sequence from={108} durationInFrames={150}>
        <Scene2Synergy isPortrait={isPortrait} />
      </Sequence>
      <Sequence from={258} durationInFrames={150}>
        <Scene3Orders isPortrait={isPortrait} />
      </Sequence>
      <Sequence from={408} durationInFrames={150}>
        <Scene4Boss isPortrait={isPortrait} />
      </Sequence>
      <Sequence from={558} durationInFrames={152}>
        <Scene5DepthAndThemes isPortrait={isPortrait} />
      </Sequence>
      <Sequence from={710} durationInFrames={190}>
        <Scene6CTA isPortrait={isPortrait} />
      </Sequence>
    </AbsoluteFill>
  );
};
