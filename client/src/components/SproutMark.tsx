export function SproutMark({ size = 32, variant = 'logo' }: { size?: number; variant?: 'logo' | 'cheer' }) {
  const src = variant === 'cheer' ? '/assets/padhakoo-cheer.jpg' : '/assets/padhakoo-logo.jpg';
  return (
    <img
      src={src}
      alt="Padhakoo Hud Hud mascot"
      width={size}
      height={size}
      referrerPolicy="no-referrer"
      className="rounded-2xl object-cover shrink-0 bg-[#E6F4EC] shadow-xs"
      style={{ width: size, height: size }}
    />
  );
}
