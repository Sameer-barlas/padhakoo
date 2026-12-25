import { MASCOT_MOOD_IMAGES, type MascotMood } from '@shared/constants';

export function SproutMark({
  size = 32,
  variant = 'logo',
  className = '',
}: {
  size?: number;
  variant?: MascotMood;
  className?: string;
}) {
  const src = MASCOT_MOOD_IMAGES[variant] || MASCOT_MOOD_IMAGES.logo;
  return (
    <img
      src={src}
      alt="Padhakoo mascot"
      width={size}
      height={size}
      referrerPolicy="no-referrer"
      className={`rounded-2xl object-cover shrink-0 bg-[#E6F4EC] shadow-xs ${className}`}
      style={{ width: size, height: size }}
    />
  );
}
