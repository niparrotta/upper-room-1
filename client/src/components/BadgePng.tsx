export type BadgeSize = 'large' | 'medium' | 'small';

const SIZE_PX: Record<BadgeSize, number> = {
  large:  64,
  medium: 45,
  small:  33,
};

interface BadgePngProps {
  imagePath: string;
  alt?: string;
  size?: BadgeSize;
  earned?: boolean;
}

export function BadgePng({ imagePath, alt = '', size = 'medium', earned = true }: BadgePngProps) {
  const px = SIZE_PX[size];
  return (
    <img
      src={imagePath}
      alt={alt}
      draggable={false}
      style={{
        width: px,
        height: px,
        objectFit: 'contain',
        opacity: earned ? 1 : 0.3,
        display: 'block',
        flexShrink: 0,
      }}
    />
  );
}

export function getMilestoneImagePath(kind: string, count?: number, days?: number, hours?: number): string {
  if (kind === 'days') {
    const d = days ?? 0;
    if (d >= 180) return '/badges/consistency/tier3.png';
    if (d >= 33)  return '/badges/consistency/tier2.png';
    return '/badges/consistency/tier1.png';
  }
  if (kind === 'time') {
    const h = hours ?? 0;
    if (h >= 100) return '/badges/time/tier3.png';
    if (h >= 33)  return '/badges/time/tier2.png';
    return '/badges/time/tier1.png';
  }
  if (kind === 'books') {
    const c = count ?? 0;
    if (c >= 33) return '/badges/completion/tier2.png';
    return '/badges/completion/tier1.png';
  }
  if (kind === 'bible_complete') {
    return '/badges/completion/tier3.png';
  }
  if (kind === 'completions') {
    const c = count ?? 0;
    if (c >= 10) return '/badges/completion/tier3.png';
    if (c >= 3)  return '/badges/completion/tier2.png';
    return '/badges/completion/tier1.png';
  }
  if (kind === 'encouragement') {
    const c = count ?? 0;
    if (c >= 33) return '/badges/action/tier3.png';
    if (c >= 10) return '/badges/action/tier2.png';
    return '/badges/action/tier1.png';
  }
  if (kind === 'invite') {
    const c = count ?? 0;
    if (c >= 33) return '/badges/action/tier3.png';
    if (c >= 10) return '/badges/action/tier2.png';
    return '/badges/action/tier1.png';
  }
  return '/badges/consistency/tier1.png';
}
