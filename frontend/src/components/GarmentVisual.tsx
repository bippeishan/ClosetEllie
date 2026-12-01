import type { Garment } from '../types';
import { CATEGORY_META } from '../types';
import { cn, colorGradient } from '../utils';

interface GarmentVisualProps {
  garment: Garment;
  className?: string;
  emojiClassName?: string;
  showCategory?: boolean;
}

export default function GarmentVisual({
  garment,
  className,
  emojiClassName,
  showCategory = false,
}: GarmentVisualProps) {
  const meta = CATEGORY_META[garment.category];

  return (
    <div
      className={cn('relative flex items-center justify-center overflow-hidden', className)}
      style={{ background: colorGradient(garment.color, garment.category) }}
    >
      {garment.imageUrl ? (
        <img
          src={garment.imageUrl}
          alt={garment.name}
          loading="lazy"
          className="h-full w-full object-cover"
        />
      ) : (
        <>
          <div className="absolute -left-4 -top-6 h-20 w-20 rounded-full bg-white/45 blur-2xl" />
          <div className="absolute -bottom-8 -right-4 h-24 w-24 rounded-full bg-white/30 blur-2xl" />
          <span
            className={cn(
              'relative select-none drop-shadow-[0_6px_8px_rgba(47,42,38,0.12)]',
              emojiClassName ?? 'text-4xl',
            )}
          >
            {meta.emoji}
          </span>
        </>
      )}
      {showCategory && (
        <span className="absolute bottom-2 left-2 rounded-full bg-white/75 px-2 py-0.5 text-[10px] font-medium text-ink-700 backdrop-blur-sm">
          {garment.category}
        </span>
      )}
    </div>
  );
}
