import { Link } from 'react-router-dom';
import { useApp } from '../AppContext';
import { cn } from '../utils';
import { PlusIcon } from './Icons';

export default function BabyPicker({ compact = false }: { compact?: boolean }) {
  const { babies, selectedBabyId, setSelectedBabyId, loadingBabies } = useApp();

  if (loadingBabies) {
    return <div className="skeleton h-9 w-56 rounded-full" />;
  }

  return (
    <div className="no-scrollbar flex items-center gap-2 overflow-x-auto pb-0.5">
      {babies.map((baby) => {
        const active = baby.id === selectedBabyId;
        return (
          <button
            key={baby.id}
            type="button"
            onClick={() => setSelectedBabyId(baby.id)}
            className={cn(
              'flex shrink-0 items-center gap-2 rounded-full border px-2.5 py-1.5 text-xs font-medium transition',
              active
                ? 'border-ink-900 bg-ink-900 text-cream-50 shadow-[0_10px_20px_-14px_rgba(47,42,38,0.9)]'
                : 'border-ink-900/10 bg-white/70 text-ink-700 hover:border-clay-300',
            )}
          >
            <span
              className={cn(
                'flex h-6 w-6 items-center justify-center rounded-full text-sm',
                active ? 'bg-white/15' : 'bg-cream-100',
              )}
            >
              {baby.avatar}
            </span>
            {baby.name}
            {!compact && (
              <span className={cn('text-[10px]', active ? 'text-cream-300' : 'text-ink-300')}>
                {baby.garmentCount} 件
              </span>
            )}
          </button>
        );
      })}
      <Link to="/babies" className="chip shrink-0">
        <PlusIcon className="h-3.5 w-3.5" />
        添加宝宝
      </Link>
    </div>
  );
}
