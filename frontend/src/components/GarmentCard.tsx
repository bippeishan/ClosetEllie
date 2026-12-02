import type { CSSProperties } from 'react';
import type { Garment } from '../types';
import { STATUS_META } from '../types';
import { cn, daysAgoText, warmthLabel } from '../utils';
import { EditIcon, HeartIcon } from './Icons';
import GarmentVisual from './GarmentVisual';

interface GarmentCardProps {
  garment: Garment;
  onEdit: (garment: Garment) => void;
  onToggleFavorite: (garment: Garment) => void;
  className?: string;
  style?: CSSProperties;
}

export default function GarmentCard({
  garment,
  onEdit,
  onToggleFavorite,
  className,
  style,
}: GarmentCardProps) {
  const status = STATUS_META[garment.status];

  return (
    <article
      className={cn(
        'card card-hover group relative cursor-pointer overflow-hidden p-2.5 animate-fade-up',
        className,
      )}
      style={style}
      onClick={() => onEdit(garment)}
      onKeyDown={(event) => {
        if (event.target !== event.currentTarget) return;
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          onEdit(garment);
        }
      }}
      role="button"
      tabIndex={0}
    >
      <div className="relative overflow-hidden rounded-[20px]">
        <GarmentVisual garment={garment} className="aspect-[4/5] w-full" emojiClassName="text-5xl" />
        <span className="absolute left-2.5 top-2.5 flex items-center gap-1.5 rounded-full bg-white/80 px-2 py-1 text-[10px] font-medium text-ink-700 backdrop-blur-sm">
          <span className={cn('h-1.5 w-1.5 rounded-full', status.dot)} />
          {status.label}
        </span>
        <button
          type="button"
          onClick={(event) => {
            event.stopPropagation();
            onToggleFavorite(garment);
          }}
          className={cn(
            'absolute right-2.5 top-2.5 flex h-8 w-8 items-center justify-center rounded-full backdrop-blur-sm transition',
            garment.favorite
              ? 'bg-white/85 text-clay-500'
              : 'bg-white/60 text-ink-500 opacity-0 hover:text-clay-500 group-hover:opacity-100',
          )}
          aria-label={garment.favorite ? '取消最爱' : '标记为最爱'}
        >
          <HeartIcon className="h-[18px] w-[18px]" filled={garment.favorite} />
        </button>
        <button
          type="button"
          onClick={(event) => {
            event.stopPropagation();
            onEdit(garment);
          }}
          className="absolute bottom-2.5 right-2.5 flex h-8 w-8 items-center justify-center rounded-full bg-white/80 text-ink-700 opacity-0 backdrop-blur-sm transition hover:bg-white group-hover:opacity-100"
          aria-label="编辑"
        >
          <EditIcon className="h-4 w-4" />
        </button>
      </div>

      <div className="px-1.5 pb-1 pt-3">
        <div className="flex items-start justify-between gap-2">
          <h3 className="line-clamp-1 text-[13.5px] font-semibold text-ink-900">{garment.name}</h3>
        </div>
        <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[10.5px] text-ink-500">
          <span className="tag">{garment.category}</span>
          <span className="tag">{garment.season}</span>
          {garment.size && <span className="tag">{garment.size}</span>}
          {garment.pattern && <span className="tag">{garment.pattern}</span>}
          {garment.fit && <span className="tag">{garment.fit}</span>}
        </div>
        <div className="mt-2.5 flex items-center justify-between">
          <div className="flex items-center gap-1.5" title={`保暖等级 ${garment.warmth}/5`}>
            <div className="flex gap-0.5">
              {[1, 2, 3, 4, 5].map((level) => (
                <span
                  key={level}
                  className={cn(
                    'h-1 w-2.5 rounded-full',
                    level <= garment.warmth ? 'bg-clay-400' : 'bg-cream-300',
                  )}
                />
              ))}
            </div>
            <span className="text-[10px] text-ink-300">{warmthLabel(garment.warmth)}</span>
          </div>
          <span className="text-[10px] text-ink-300">{daysAgoText(garment.lastWornOn)}</span>
        </div>
      </div>
    </article>
  );
}
