import { FIRE_ICON_IMAGES, type FireTier } from '@shared/notifications';

interface FireIcon3DProps {
  tier: FireTier;
  size?: number;
  withSparks?: boolean;
  className?: string;
}

const AURA_STYLES: Record<FireTier, string> = {
  idle: 'bg-[radial-gradient(circle,rgba(148,163,184,0.28)_0%,rgba(251,191,36,0.12)_45%,transparent_72%)]',
  lit: 'bg-[radial-gradient(circle,rgba(255,130,0,0.48)_0%,rgba(245,165,36,0.26)_48%,transparent_74%)]',
  super: 'bg-[conic-gradient(from_0deg,rgba(34,211,238,0.55),rgba(168,85,247,0.58),rgba(251,191,36,0.55),rgba(34,211,238,0.55))] blur-[8px]',
  risk: 'bg-[radial-gradient(circle,rgba(239,68,68,0.55)_0%,rgba(251,146,60,0.3)_50%,transparent_74%)]',
};

const SPARK_COLORS: Record<FireTier, [string, string, string]> = {
  idle: ['#CBD5E1', '#FDE68A', '#94A3B8'],
  lit: ['#F59E0B', '#FDE047', '#FB923C'],
  super: ['#22D3EE', '#E879F9', '#FDE047'],
  risk: ['#EF4444', '#FB923C', '#FDE047'],
};

/**
 * High-impact volumetric 3D/4D streak flame icon with glowing layered aura,
 * subtle flicker physics, and optional rising ember particles.
 */
export function FireIcon3D({
  tier,
  size = 32,
  withSparks = false,
  className = '',
}: FireIcon3DProps) {
  const src = FIRE_ICON_IMAGES[tier] || FIRE_ICON_IMAGES.lit;
  const imgAnim =
    tier === 'risk'
      ? 'animate-flame-pulse'
      : tier === 'super' || tier === 'lit'
        ? 'animate-flame-4d'
        : '';

  const [c1, c2, c3] = SPARK_COLORS[tier];
  const dropShadow =
    tier === 'super'
      ? 'drop-shadow(0 0 10px rgba(34,211,238,0.55)) drop-shadow(0 4px 12px rgba(168,85,247,0.45))'
      : tier === 'lit'
        ? 'drop-shadow(0 0 8px rgba(255,122,0,0.48)) drop-shadow(0 3px 6px rgba(245,158,11,0.32))'
        : tier === 'risk'
          ? 'drop-shadow(0 0 10px rgba(220,38,38,0.55)) drop-shadow(0 3px 8px rgba(249,115,22,0.4))'
          : 'drop-shadow(0 2px 4px rgba(31,42,36,0.16))';

  return (
    <span
      className={`relative inline-flex items-center justify-center shrink-0 select-none ${className}`}
      style={{ width: size, height: size }}
      aria-hidden="true"
    >
      {/* Glowing radial / cosmic aura */}
      {size >= 24 && tier !== 'idle' ? (
        <span
          className={`absolute inset-[-18%] rounded-full pointer-events-none ${AURA_STYLES[tier]} ${
            tier === 'super' ? 'animate-flame-aura' : 'opacity-80'
          }`}
        />
      ) : null}

      {/* Floating spark / ember particles */}
      {withSparks && tier !== 'idle' ? (
        <>
          <span
            className="absolute w-1.5 h-1.5 rounded-full pointer-events-none animate-ember-rise"
            style={{ backgroundColor: c1, left: '18%', bottom: '58%', animationDelay: '0s' }}
          />
          <span
            className="absolute w-1 h-1 rounded-full pointer-events-none animate-ember-rise"
            style={{ backgroundColor: c2, right: '16%', bottom: '62%', animationDelay: '0.55s' }}
          />
          <span
            className="absolute w-1.5 h-1.5 rounded-full pointer-events-none animate-ember-rise"
            style={{ backgroundColor: c3, left: '52%', bottom: '72%', animationDelay: '1.05s' }}
          />
        </>
      ) : null}

      <img
        src={src}
        alt=""
        width={size}
        height={size}
        draggable={false}
        className={`relative z-10 w-full h-full object-contain pointer-events-none ${imgAnim}`}
        style={{ filter: dropShadow }}
      />
    </span>
  );
}
