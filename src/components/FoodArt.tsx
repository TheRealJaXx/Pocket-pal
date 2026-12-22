import React from 'react';

interface ArtProps {
  className?: string;
}

const OUTLINE = '#2d1e14';

export const HamburgerArt: React.FC<ArtProps> = ({ className = 'w-20 h-20' }) => (
  <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
    {/* Soft drop shadow */}
    <ellipse cx="32" cy="54" rx="22" ry="5" fill="rgba(45,30,20,0.16)" />
    {/* Bottom bun */}
    <path
      d="M11 41 H53 C53 48 45 52 32 52 C19 52 11 48 11 41 Z"
      fill="#e59e48"
      stroke={OUTLINE}
      strokeWidth="3"
      strokeLinejoin="round"
    />
    <path d="M16 46 Q32 50 48 46" stroke="#c77f2f" strokeWidth="2.5" strokeLinecap="round" fill="none" />
    {/* Patty */}
    <rect
      x="9"
      y="34"
      width="46"
      height="9"
      rx="4.5"
      fill="#753d22"
      stroke={OUTLINE}
      strokeWidth="3"
    />
    <ellipse cx="22" cy="37" rx="4" ry="1.5" fill="#92502f" opacity="0.7" />
    {/* Melted cheese */}
    <path
      d="M10 31 H54 L50 38 L42 35 L33 41 L23 35 L15 39 Z"
      fill="#f8cb3e"
      stroke={OUTLINE}
      strokeWidth="2.6"
      strokeLinejoin="round"
    />
    {/* Crisp lettuce */}
    <path
      d="M9 29 Q13 24 18 28 Q23 23 29 28 Q34 23 40 28 Q46 23 51 28 Q54 25 56 29 Q54 34 49 32 Q44 35 38 32 Q32 35 26 32 Q20 35 14 32 Q10 34 9 29 Z"
      fill="#66b348"
      stroke={OUTLINE}
      strokeWidth="2.6"
      strokeLinejoin="round"
    />
    {/* Tomato peeks */}
    <rect x="14" y="25" width="36" height="5" rx="2.5" fill="#db4437" stroke={OUTLINE} strokeWidth="2.5" />
    {/* Top dome bun */}
    <path
      d="M11 26 C11 11 20 8 32 8 C44 8 53 11 53 26 Z"
      fill="#eda84f"
      stroke={OUTLINE}
      strokeWidth="3"
      strokeLinejoin="round"
    />
    {/* Bun highlight */}
    <path
      d="M18 19 C20 13 26 11 33 11"
      stroke="#ffd58c"
      strokeWidth="3"
      strokeLinecap="round"
      fill="none"
    />
    {/* Sesame seeds */}
    <ellipse cx="23" cy="18" rx="2" ry="1.2" transform="rotate(-18 23 18)" fill="#fff5da" />
    <ellipse cx="32" cy="15" rx="2.1" ry="1.2" transform="rotate(10 32 15)" fill="#fff5da" />
    <ellipse cx="41" cy="18" rx="2" ry="1.2" transform="rotate(20 41 18)" fill="#fff5da" />
    <ellipse cx="28" cy="21" rx="1.8" ry="1.1" transform="rotate(-8 28 21)" fill="#fff5da" />
    <ellipse cx="38" cy="22" rx="1.8" ry="1.1" transform="rotate(12 38 22)" fill="#fff5da" />
  </svg>
);

export const ColaArt: React.FC<ArtProps> = ({ className = 'w-20 h-20' }) => (
  <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
    {/* Soft drop shadow */}
    <ellipse cx="32" cy="56" rx="15" ry="4.5" fill="rgba(45,30,20,0.16)" />
    {/* Bent striped straw */}
    <path
      d="M33 21 L37 7 L47 9"
      stroke={OUTLINE}
      strokeWidth="6.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      fill="none"
    />
    <path
      d="M33 21 L37 7 L47 9"
      stroke="#fff8ee"
      strokeWidth="3.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      fill="none"
    />
    <path d="M35 14 L38.5 15" stroke="#d9382e" strokeWidth="2.4" />
    <path d="M40 7.7 L41.2 10.6" stroke="#d9382e" strokeWidth="2.4" />
    {/* Cup body */}
    <path
      d="M19 22 H45 L41 53 C40.5 55 37 56 32 56 C27 56 23.5 55 23 53 Z"
      fill="#d9382e"
      stroke={OUTLINE}
      strokeWidth="3"
      strokeLinejoin="round"
    />
    {/* Crisp cream stripes */}
    <path d="M25.5 23 L27.5 54 H30 L28.5 23 Z" fill="#fff4e3" opacity="0.92" />
    <path d="M35.5 23 L34 54 H36.5 L38.5 23 Z" fill="#fff4e3" opacity="0.92" />
    {/* Emblem circle */}
    <circle cx="32" cy="39" r="7.5" fill="#fff4e3" stroke={OUTLINE} strokeWidth="2.2" />
    <path d="M26.5 39 Q32 34.5 37.5 39 Q32 43.5 26.5 39 Z" fill="#3a2016" />
    {/* Cup lid */}
    <rect
      x="16"
      y="18"
      width="32"
      height="6"
      rx="3"
      fill="#fff6e8"
      stroke={OUTLINE}
      strokeWidth="2.8"
    />
    <path
      d="M21 18 C22 13 42 13 43 18"
      fill="#e8edf0"
      stroke={OUTLINE}
      strokeWidth="2.6"
    />
    {/* Fizzy sparkles */}
    <circle cx="14" cy="14" r="2" fill="#f7c531" stroke={OUTLINE} strokeWidth="1.2" />
    <circle cx="51" cy="24" r="2.2" fill="#fff8ee" stroke={OUTLINE} strokeWidth="1.2" />
    <circle cx="15" cy="34" r="1.5" fill="#fff8ee" opacity="0.9" />
  </svg>
);

export const CrackerArt: React.FC<ArtProps> = ({ className = 'w-16 h-16' }) => (
  <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
    <ellipse cx="32" cy="52" rx="19" ry="4.5" fill="rgba(45,30,20,0.14)" />
    <rect
      x="12"
      y="14"
      width="40"
      height="36"
      rx="6"
      fill="#e8b86d"
      stroke={OUTLINE}
      strokeWidth="3"
    />
    <rect x="16" y="18" width="32" height="28" rx="3" fill="#f2ca84" />
    <path d="M16 19 H44" stroke="#ffe4b0" strokeWidth="2.5" strokeLinecap="round" />
    {[
      [23, 25], [32, 25], [41, 25],
      [23, 33], [32, 33], [41, 33],
      [23, 41], [32, 41], [41, 41],
    ].map(([cx, cy]) => (
      <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r="1.9" fill="#b47b35" />
    ))}
  </svg>
);

export const ChickenArt: React.FC<ArtProps> = ({ className = 'w-16 h-16' }) => (
  <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
    <ellipse cx="31" cy="53" rx="20" ry="4.5" fill="rgba(45,30,20,0.14)" />
    {/* Bone handle */}
    <path
      d="M40 36 L50 46"
      stroke={OUTLINE}
      strokeWidth="9"
      strokeLinecap="round"
    />
    <circle cx="51" cy="43" r="4.2" fill="#fff8ea" stroke={OUTLINE} strokeWidth="2.6" />
    <circle cx="47" cy="48" r="4.2" fill="#fff8ea" stroke={OUTLINE} strokeWidth="2.6" />
    <path d="M38 35 L49 45" stroke="#fff8ea" strokeWidth="4.6" strokeLinecap="round" />
    {/* Roast drumstick */}
    <path
      d="M12 24 C10 14 23 8 34 15 C42 20 46 31 40 38 C34 44 21 43 15 35 C12 31 12 27 12 24 Z"
      fill="#c96b2c"
      stroke={OUTLINE}
      strokeWidth="3"
      strokeLinejoin="round"
    />
    <path
      d="M17 20 C21 15 28 15 34 20"
      stroke="#f0a862"
      strokeWidth="3.5"
      strokeLinecap="round"
      fill="none"
    />
    <ellipse cx="26" cy="27" rx="4" ry="2.2" fill="#a24e1c" opacity="0.5" transform="rotate(20 26 27)" />
  </svg>
);

export const RiceBallArt: React.FC<ArtProps> = ({ className = 'w-16 h-16' }) => (
  <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
    <ellipse cx="32" cy="53" rx="20" ry="4.5" fill="rgba(45,30,20,0.14)" />
    {/* Onigiri triangle */}
    <path
      d="M32 10 C38 10 53 34 52 44 C51 50 42 51 32 51 C22 51 13 50 12 44 C11 34 26 10 32 10 Z"
      fill="#fffaf0"
      stroke={OUTLINE}
      strokeWidth="3"
      strokeLinejoin="round"
    />
    {/* Crisp rice shading */}
    <path d="M24 22 L28 17" stroke="#e4dccb" strokeWidth="2.6" strokeLinecap="round" />
    <circle cx="24" cy="30" r="1.4" fill="#d9cfbc" />
    <circle cx="38" cy="28" r="1.4" fill="#d9cfbc" />
    <circle cx="33" cy="22" r="1.3" fill="#d9cfbc" />
    {/* Nori wrapper */}
    <rect
      x="22"
      y="34"
      width="20"
      height="17"
      rx="3"
      fill="#263d2d"
      stroke={OUTLINE}
      strokeWidth="2.8"
    />
    <path d="M25 38 H39" stroke="#3f6149" strokeWidth="2" strokeLinecap="round" />
  </svg>
);

export const BerryTartArt: React.FC<ArtProps> = ({ className = 'w-16 h-16' }) => (
  <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
    <ellipse cx="32" cy="53" rx="21" ry="4.5" fill="rgba(45,30,20,0.14)" />
    {/* Golden crust */}
    <path
      d="M11 32 H53 L48 49 C47 51 40 52 32 52 C24 52 17 51 16 49 Z"
      fill="#dfa152"
      stroke={OUTLINE}
      strokeWidth="3"
      strokeLinejoin="round"
    />
    {/* Cream filling rim */}
    <path
      d="M9 32 Q14 26 19 31 Q24 26 29 31 Q35 26 40 31 Q45 26 50 31 Q54 27 55 32 Q53 38 48 36 Q42 38 37 36 Q32 38 27 36 Q22 38 16 36 Q11 38 9 32 Z"
      fill="#fff3d6"
      stroke={OUTLINE}
      strokeWidth="2.6"
      strokeLinejoin="round"
    />
    {/* Mint leaf */}
    <path
      d="M32 16 C28 9 36 7 39 14 C36 17 34 17 32 16 Z"
      fill="#64b04c"
      stroke={OUTLINE}
      strokeWidth="2.2"
      strokeLinejoin="round"
    />
    {/* Berries */}
    <circle cx="22" cy="24" r="7" fill="#d93d4a" stroke={OUTLINE} strokeWidth="2.6" />
    <circle cx="20" cy="21.5" r="1.8" fill="#ff9ea6" />
    <circle cx="42" cy="24" r="7" fill="#4f5ca8" stroke={OUTLINE} strokeWidth="2.6" />
    <circle cx="40" cy="21.5" r="1.8" fill="#a9b5f2" />
    <circle cx="32" cy="22" r="8" fill="#e64655" stroke={OUTLINE} strokeWidth="2.8" />
    <circle cx="29.5" cy="19.5" r="2.1" fill="#ffb3ba" />
  </svg>
);

export const WaterArt: React.FC<ArtProps> = ({ className = 'w-16 h-16' }) => (
  <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
    <ellipse cx="32" cy="54" rx="16" ry="4.5" fill="rgba(45,30,20,0.14)" />
    {/* Clear glass */}
    <path
      d="M17 14 H47 L42 52 C41.5 54 37.5 55 32 55 C26.5 55 22.5 54 22 52 Z"
      fill="#e8f5fa"
      stroke={OUTLINE}
      strokeWidth="3"
      strokeLinejoin="round"
    />
    {/* Water fill */}
    <path
      d="M19.2 26 Q25.5 23 32 26 Q38.5 29 44.8 26 L41.5 51 C40.5 52.5 36.5 53 32 53 C27.5 53 23.5 52.5 22.5 51 Z"
      fill="#66b8e0"
    />
    <path d="M22 30 Q27 28 32 30 Q37 32 42 30" stroke="#a6e0fa" strokeWidth="2.5" fill="none" />
    {/* Glass shine */}
    <path d="M23 19 L25 46" stroke="#ffffff" strokeWidth="3" strokeLinecap="round" opacity="0.8" />
    <circle cx="34" cy="39" r="2.2" fill="#d9f4ff" />
    <circle cx="29" cy="45" r="1.5" fill="#d9f4ff" />
  </svg>
);

export const WarmMilkArt: React.FC<ArtProps> = ({ className = 'w-16 h-16' }) => (
  <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
    <ellipse cx="30" cy="54" rx="18" ry="4.5" fill="rgba(45,30,20,0.14)" />
    {/* Steam curls */}
    <path d="M24 18 Q21 14 25 10" stroke="#b9b0a2" strokeWidth="2.6" strokeLinecap="round" fill="none" />
    <path d="M35 17 Q38 13 34 9" stroke="#b9b0a2" strokeWidth="2.6" strokeLinecap="round" fill="none" />
    {/* Handle */}
    <path
      d="M44 27 H49 C54 27 54 43 49 43 H43"
      stroke={OUTLINE}
      strokeWidth="6.5"
      fill="none"
      strokeLinecap="round"
    />
    <path
      d="M44 27 H49 C53.5 27 53.5 43 49 43 H43"
      stroke="#fff7e8"
      strokeWidth="2.8"
      fill="none"
      strokeLinecap="round"
    />
    {/* Ceramic mug */}
    <path
      d="M15 23 H45 V45 C45 51 39 54 30 54 C21 54 15 51 15 45 Z"
      fill="#8cb8c4"
      stroke={OUTLINE}
      strokeWidth="3"
      strokeLinejoin="round"
    />
    <path d="M20 28 V45" stroke="#b8dce6" strokeWidth="3" strokeLinecap="round" opacity="0.8" />
    {/* Creamy milk top */}
    <ellipse cx="30" cy="23" rx="15" ry="4.8" fill="#fffaf0" stroke={OUTLINE} strokeWidth="2.8" />
  </svg>
);

export const BerryJuiceArt: React.FC<ArtProps> = ({ className = 'w-16 h-16' }) => (
  <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
    <ellipse cx="32" cy="55" rx="15" ry="4.5" fill="rgba(45,30,20,0.14)" />
    {/* Straw */}
    <path d="M35 22 L40 8" stroke={OUTLINE} strokeWidth="5.5" strokeLinecap="round" />
    <path d="M35 22 L40 8" stroke="#f7c531" strokeWidth="2.4" strokeLinecap="round" />
    {/* Glass */}
    <path
      d="M18 19 H46 L42 52 C41.5 54 37.5 55 32 55 C26.5 55 22.5 54 22 52 Z"
      fill="#fff5fa"
      stroke={OUTLINE}
      strokeWidth="3"
      strokeLinejoin="round"
    />
    {/* Juice */}
    <path
      d="M20 28 H44 L41.5 51 C40.5 52.5 36.5 53 32 53 C27.5 53 23.5 52.5 22.5 51 Z"
      fill="#cf4876"
    />
    <ellipse cx="32" cy="28" rx="12" ry="2.8" fill="#eb7ca1" />
    {/* Garnish berry */}
    <circle cx="20" cy="20" r="5" fill="#7d2b57" stroke={OUTLINE} strokeWidth="2.4" />
    <circle cx="18.5" cy="18.5" r="1.4" fill="#e69cc4" />
    <path d="M23 32 L25 48" stroke="#ffbfd6" strokeWidth="2.6" strokeLinecap="round" opacity="0.7" />
  </svg>
);

export const HerbalTeaArt: React.FC<ArtProps> = ({ className = 'w-16 h-16' }) => (
  <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
    <ellipse cx="32" cy="54" rx="20" ry="4.5" fill="rgba(45,30,20,0.14)" />
    {/* Steam */}
    <path d="M26 19 Q23 14 27 10" stroke="#b9b0a2" strokeWidth="2.5" strokeLinecap="round" fill="none" />
    <path d="M36 18 Q39 13 35 9" stroke="#b9b0a2" strokeWidth="2.5" strokeLinecap="round" fill="none" />
    {/* Saucer */}
    <ellipse cx="32" cy="51" rx="21" ry="5" fill="#e8decb" stroke={OUTLINE} strokeWidth="2.8" />
    {/* Handle */}
    <path
      d="M45 30 H49 C53.5 30 53.5 42 49 42 H44"
      stroke={OUTLINE}
      strokeWidth="6"
      fill="none"
      strokeLinecap="round"
    />
    <path
      d="M45 30 H49 C53 30 53 42 49 42 H44"
      stroke="#fff6e6"
      strokeWidth="2.5"
      fill="none"
      strokeLinecap="round"
    />
    {/* Teacup */}
    <path
      d="M15 26 H47 C47 41 42 50 31 50 C20 50 15 41 15 26 Z"
      fill="#f7efe0"
      stroke={OUTLINE}
      strokeWidth="3"
      strokeLinejoin="round"
    />
    {/* Herbal tea leaf tag */}
    <path d="M40 27 V38" stroke={OUTLINE} strokeWidth="1.8" />
    <rect x="36" y="37" width="8" height="7" rx="1.5" fill="#82a86b" stroke={OUTLINE} strokeWidth="2" />
    {/* Tea liquid */}
    <ellipse cx="31" cy="26" rx="16" ry="4.8" fill="#d99a3b" stroke={OUTLINE} strokeWidth="2.8" />
    <ellipse cx="27" cy="25.5" rx="5" ry="1.6" fill="#f7cb6a" opacity="0.7" />
  </svg>
);

export function renderFoodItemArt(itemId: string, className = 'w-16 h-16'): React.ReactNode {
  switch (itemId) {
    case 'plain_cracker':
      return <CrackerArt className={className} />;
    case 'chicken':
      return <ChickenArt className={className} />;
    case 'rice_ball':
      return <RiceBallArt className={className} />;
    case 'berry_tart':
      return <BerryTartArt className={className} />;
    case 'plain_water':
      return <WaterArt className={className} />;
    case 'warm_milk':
      return <WarmMilkArt className={className} />;
    case 'berry_juice':
      return <BerryJuiceArt className={className} />;
    case 'herbal_tea':
      return <HerbalTeaArt className={className} />;
    default:
      return <HamburgerArt className={className} />;
  }
}

export function renderBedArt(bedId: string, className = 'w-14 h-14'): React.ReactNode {
  switch (bedId) {
    case 'cushion':
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <ellipse cx="32" cy="48" rx="24" ry="6" fill="rgba(45,30,20,0.16)" />
          <ellipse cx="32" cy="36" rx="24" ry="13" fill="#d46b47" stroke={OUTLINE} strokeWidth="3" />
          <ellipse cx="32" cy="34" rx="18" ry="8.5" fill="#e48562" stroke="#f7ead3" strokeWidth="2.2" />
          <circle cx="22" cy="34" r="2" fill="#a8492a" />
          <circle cx="32" cy="34" r="2" fill="#a8492a" />
          <circle cx="42" cy="34" r="2" fill="#a8492a" />
        </svg>
      );
    case 'basket':
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <ellipse cx="32" cy="49" rx="24" ry="5.5" fill="rgba(45,30,20,0.16)" />
          <ellipse cx="32" cy="31" rx="24" ry="13" fill="#b98856" stroke={OUTLINE} strokeWidth="3" />
          <ellipse cx="32" cy="33" rx="18" ry="8.5" fill="#f5ebd8" stroke="#d8c9b0" strokeWidth="2" />
          <path d="M9 33 Q32 46 55 33 Q52 47 32 48 Q12 47 9 33 Z" fill="#cfa06b" stroke={OUTLINE} strokeWidth="2.8" strokeLinejoin="round" />
          <path d="M18 41 H24 M29 43 H35 M40 41 H46" stroke="#96693d" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case 'cloud':
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <ellipse cx="32" cy="49" rx="22" ry="5" fill="rgba(45,30,20,0.14)" />
          <path
            d="M11 36 Q7 23 19 21 Q25 10 35 16 Q47 10 51 24 Q60 32 50 42 Q34 49 20 44 Q10 44 11 36 Z"
            fill="#d7eaf5"
            stroke="#4a6578"
            strokeWidth="3"
            strokeLinejoin="round"
          />
          <ellipse cx="32" cy="34" rx="16" ry="6.5" fill="#b7d7ea" />
          <ellipse cx="22" cy="24" rx="5" ry="2.2" fill="#ffffff" opacity="0.85" transform="rotate(-18 22 24)" />
        </svg>
      );
    case 'castle':
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <ellipse cx="32" cy="50" rx="24" ry="5.5" fill="rgba(45,30,20,0.16)" />
          <path d="M12 36 V22 Q32 7 52 22 V36" stroke="#d9ad3c" strokeWidth="3.5" fill="none" strokeLinecap="round" />
          <circle cx="12" cy="22" r="3.2" fill="#f4c84d" stroke={OUTLINE} strokeWidth="2" />
          <circle cx="32" cy="14" r="3.2" fill="#f4c84d" stroke={OUTLINE} strokeWidth="2" />
          <circle cx="52" cy="22" r="3.2" fill="#f4c84d" stroke={OUTLINE} strokeWidth="2" />
          <ellipse cx="32" cy="38" rx="24" ry="12" fill="#9c3048" stroke={OUTLINE} strokeWidth="3" />
          <ellipse cx="32" cy="36" rx="18" ry="7.8" fill="#b83d58" stroke="#f0c246" strokeWidth="2.4" />
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <ellipse cx="32" cy="36" rx="20" ry="9" fill="none" stroke="#b9ad99" strokeWidth="2.8" strokeDasharray="5 4" />
        </svg>
      );
  }
}

export function renderDecorArt(decorId: string, className = 'w-14 h-14'): React.ReactNode {
  switch (decorId) {
    case 'plant':
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <ellipse cx="32" cy="55" rx="16" ry="4" fill="rgba(45,30,20,0.15)" />
          <path d="M32 36 L21 25 M32 36 L43 24 M32 36 L32 18" stroke="#3a6e3e" strokeWidth="3" strokeLinecap="round" />
          <ellipse cx="19" cy="23" rx="8" ry="4.5" transform="rotate(-35 19 23)" fill="#4f8c54" stroke={OUTLINE} strokeWidth="2.4" />
          <ellipse cx="45" cy="22" rx="8" ry="4.5" transform="rotate(35 45 22)" fill="#4f8c54" stroke={OUTLINE} strokeWidth="2.4" />
          <ellipse cx="32" cy="15" rx="6" ry="9" fill="#74b56a" stroke={OUTLINE} strokeWidth="2.4" />
          <path d="M19 36 H45 L41 54 H23 Z" fill="#c76e46" stroke={OUTLINE} strokeWidth="2.8" strokeLinejoin="round" />
          <rect x="17" y="31" width="30" height="6" rx="2.5" fill="#d97f57" stroke={OUTLINE} strokeWidth="2.6" />
        </svg>
      );
    case 'lamp':
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <circle cx="32" cy="22" r="18" fill="rgba(255, 220, 128, 0.42)" />
          <ellipse cx="32" cy="55" rx="13" ry="4" fill="#c79e4a" stroke={OUTLINE} strokeWidth="2.6" />
          <rect x="29.5" y="27" width="5" height="27" fill="#c79e4a" stroke={OUTLINE} strokeWidth="2.4" />
          <path d="M38 28 V36" stroke={OUTLINE} strokeWidth="1.8" />
          <circle cx="38" cy="37" r="2" fill="#f0c246" />
          <path d="M21 10 H43 L49 28 H15 Z" fill="#ffe69f" stroke={OUTLINE} strokeWidth="2.8" strokeLinejoin="round" />
          <rect x="17" y="23" width="30" height="3.5" fill="#f2ba52" />
        </svg>
      );
    case 'toybox':
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <ellipse cx="32" cy="54" rx="21" ry="4.5" fill="rgba(45,30,20,0.15)" />
          <circle cx="40" cy="27" r="8.5" fill="#e05344" stroke={OUTLINE} strokeWidth="2.6" />
          <path d="M32 27 A8 8 0 0 0 48 27" fill="#fff5dc" />
          <g transform="translate(22 26) rotate(-25)">
            <rect x="-8" y="-3" width="16" height="6" fill="#fff5e2" stroke={OUTLINE} strokeWidth="2.2" />
            <circle cx="-8" cy="-3" r="3" fill="#fff5e2" stroke={OUTLINE} strokeWidth="2" />
            <circle cx="-8" cy="3" r="3" fill="#fff5e2" stroke={OUTLINE} strokeWidth="2" />
            <circle cx="8" cy="-3" r="3" fill="#fff5e2" stroke={OUTLINE} strokeWidth="2" />
            <circle cx="8" cy="3" r="3" fill="#fff5e2" stroke={OUTLINE} strokeWidth="2" />
          </g>
          <rect x="11" y="31" width="42" height="23" rx="3" fill="#c7935b" stroke={OUTLINE} strokeWidth="2.8" />
          <path d="M13 39 H51 M13 46 H51" stroke="#966939" strokeWidth="1.8" />
          <rect x="23" y="35" width="18" height="12" rx="3" fill="#f7ebd4" />
          <circle cx="32" cy="42" r="2.2" fill="#d96c45" />
        </svg>
      );
    case 'bookshelf':
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <ellipse cx="32" cy="56" rx="20" ry="4" fill="rgba(45,30,20,0.15)" />
          <rect x="13" y="10" width="38" height="45" rx="3" fill="#a87648" stroke={OUTLINE} strokeWidth="2.8" />
          <rect x="17" y="15" width="30" height="16" fill="#7d5533" />
          <rect x="17" y="35" width="30" height="16" fill="#7d5533" />
          <rect x="19" y="18" width="6" height="13" fill="#d96c45" stroke={OUTLINE} strokeWidth="1.6" />
          <rect x="26" y="20" width="6" height="11" fill="#5b8259" stroke={OUTLINE} strokeWidth="1.6" />
          <rect x="33" y="17" width="6" height="14" fill="#4f8699" stroke={OUTLINE} strokeWidth="1.6" />
          <rect x="40" y="20" width="5" height="11" fill="#e6b84c" stroke={OUTLINE} strokeWidth="1.6" />
          <rect x="19" y="38" width="6" height="13" fill="#9c4e6b" stroke={OUTLINE} strokeWidth="1.6" />
          <rect x="26" y="40" width="6" height="11" fill="#4f8699" stroke={OUTLINE} strokeWidth="1.6" />
          <rect x="33" y="37" width="6" height="14" fill="#c98d29" stroke={OUTLINE} strokeWidth="1.6" />
          <circle cx="44" cy="9" r="4" fill="#65a662" stroke={OUTLINE} strokeWidth="1.8" />
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <rect x="18" y="18" width="28" height="28" rx="6" fill="none" stroke="#b9ad99" strokeWidth="2.8" strokeDasharray="5 4" />
        </svg>
      );
  }
}
