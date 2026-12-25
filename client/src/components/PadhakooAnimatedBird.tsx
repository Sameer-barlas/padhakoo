import {
  BIRD_CUTOUT_IMAGES,
  type BirdAnimationStyle,
  type BirdCutoutId,
  type ComicEffect,
} from '@shared/notifications';

interface PadhakooAnimatedBirdProps {
  bird: BirdCutoutId;
  animation?: BirdAnimationStyle;
  effect?: ComicEffect;
  size?: number;
  withShadow?: boolean;
  className?: string;
}

const ANIM_CLASS: Record<BirdAnimationStyle, string> = {
  peek: 'animate-bird-peek',
  dramatic: 'animate-bird-dramatic',
  party: 'animate-bird-party',
  cozy: 'animate-bird-cozy',
  swoop: 'animate-bird-swoop',
  wiggle: 'animate-bird-wiggle',
  flap: 'animate-bird-flap',
  bounce: 'animate-bird-bounce',
  shake: 'animate-bird-shake',
};

const EFFECT_SYMBOLS: Record<ComicEffect, [string, string, string]> = {
  sparks: ['✨', '⭐', '✨'],
  confetti: ['🎊', '✨', '⭐'],
  sweat: ['💧', '❗', '💦'],
  zzz: ['💤', '🌙', '✨'],
  hearts: ['💚', '✨', '💛'],
  embers: ['🔥', '⚡', '✨'],
};

/**
 * Transparent no-background 3D Padhakoo mascot rendered with funny cartoon-style
 * animations and floating comic stickers (sparkles, confetti, sweat drops, Zzz, embers).
 */
export function PadhakooAnimatedBird({
  bird,
  animation = 'peek',
  effect,
  size = 176,
  withShadow = true,
  className = '',
}: PadhakooAnimatedBirdProps) {
  const src = BIRD_CUTOUT_IMAGES[bird] || BIRD_CUTOUT_IMAGES.wave;
  const animClass = ANIM_CLASS[animation] || ANIM_CLASS.peek;
  const symbols = effect ? EFFECT_SYMBOLS[effect] : null;

  return (
    <div
      className={`relative inline-flex flex-col items-center justify-end shrink-0 select-none stage-3d ${className}`}
      style={{ width: size, height: size }}
    >
      {/* Floating comic stickers */}
      {symbols ? (
        <div className="pointer-events-none absolute inset-0 z-20" aria-hidden="true">
          <span
            className="absolute text-lg animate-comic-float"
            style={{ top: '6%', left: '4%', animationDelay: '0s' }}
          >
            {symbols[0]}
          </span>
          <span
            className="absolute text-base animate-comic-float"
            style={{ top: '2%', right: '8%', animationDelay: '0.7s' }}
          >
            {symbols[1]}
          </span>
          <span
            className="absolute text-sm animate-comic-float"
            style={{ top: '24%', right: '0%', animationDelay: '1.35s' }}
          >
            {symbols[2]}
          </span>
        </div>
      ) : null}

      {/* Transparent cutout 3D bird */}
      <img
        src={src}
        alt="Padhakoo bird mascot"
        width={size}
        height={size}
        draggable={false}
        className={`relative z-10 w-full h-full object-contain pointer-events-none ${animClass}`}
        style={{ filter: 'drop-shadow(0 14px 20px rgba(31,42,36,0.22))' }}
      />

      {/* Soft grounded 3D contact shadow */}
      {withShadow ? (
        <span
          aria-hidden="true"
          className="absolute -bottom-1 left-1/2 -translate-x-1/2 w-[56%] h-3 rounded-full bg-[#1F2A24]/18 blur-[4px] pointer-events-none"
        />
      ) : null}
    </div>
  );
}
