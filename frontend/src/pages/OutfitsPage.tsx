import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';
import { useApp } from '../AppContext';
import BabyPicker from '../components/BabyPicker';
import EmptyState from '../components/EmptyState';
import GarmentVisual from '../components/GarmentVisual';
import { ArrowRightIcon, CalendarIcon, TrashIcon } from '../components/Icons';
import PageHeader from '../components/PageHeader';
import type { Outfit } from '../types';
import { OCCASION_META, WEATHER_META } from '../types';
import { cn, errorMessage, formatDateCN, parseISODate, todayISO } from '../utils';

type Range = '7' | '30' | 'all';

function dateDaysAgo(days: number): string {
  const d = parseISODate(todayISO());
  d.setDate(d.getDate() - days);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function relativeDay(iso: string): string | null {
  if (iso === todayISO()) return '今天';
  if (iso === dateDaysAgo(1)) return '昨天';
  return null;
}

export default function OutfitsPage() {
  const { selectedBabyId, notify } = useApp();
  const [outfits, setOutfits] = useState<Outfit[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [range, setRange] = useState<Range>('30');
  const [version, setVersion] = useState(0);

  const babyId = selectedBabyId || undefined;

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError('');
    if (!babyId) {
      setOutfits([]);
      setLoading(false);
      return;
    }
    void (async () => {
      try {
        const result = await api.outfits.list({
          babyId,
          from: range === 'all' ? undefined : dateDaysAgo(Number(range)),
          limit: 100,
        });
        if (!cancelled) setOutfits(result);
      } catch (requestError) {
        if (!cancelled) setError(errorMessage(requestError));
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [babyId, range, version]);

  const grouped = useMemo(() => {
    const map = new Map<string, Outfit[]>();
    for (const outfit of outfits) {
      const list = map.get(outfit.wornOn) ?? [];
      list.push(outfit);
      map.set(outfit.wornOn, list);
    }
    return Array.from(map.entries());
  }, [outfits]);

  const removeOutfit = async (outfit: Outfit) => {
    if (!window.confirm('要删除这条穿搭记录吗？衣服本身不会被删除。')) return;
    try {
      await api.outfits.remove(outfit.id);
      notify('这条穿搭记录已经删除');
      setVersion((current) => current + 1);
    } catch (requestError) {
      notify(errorMessage(requestError), 'error');
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="OUTFIT DIARY"
        title="穿搭记录"
        description="把每天穿过的搭配留下来，慢慢就能看出宝宝真正喜欢什么。"
        actions={
          <Link to="/" className="btn-primary">
            去今日穿搭
            <ArrowRightIcon className="h-4 w-4" />
          </Link>
        }
      />

      <div className="animate-fade-up" style={{ animationDelay: '60ms' }}>
        <BabyPicker />
      </div>

      <div
        className="animate-fade-up flex flex-wrap items-center gap-2"
        style={{ animationDelay: '100ms' }}
      >
        {(
          [
            { value: '7', label: '近 7 天' },
            { value: '30', label: '近 30 天' },
            { value: 'all', label: '全部' },
          ] as { value: Range; label: string }[]
        ).map((item) => (
          <button
            key={item.value}
            type="button"
            onClick={() => setRange(item.value)}
            className={cn('chip', range === item.value && 'chip-active')}
          >
            {item.label}
          </button>
        ))}
        <span className="ml-auto text-[11px] text-ink-300">共 {outfits.length} 套搭配</span>
      </div>

      {error && (
        <div className="rounded-2xl border border-rose-200 bg-rose-100 px-4 py-3 text-sm text-clay-600">
          {error}
        </div>
      )}

      {loading ? (
        <div className="space-y-4">
          {Array.from({ length: 3 }).map((_, index) => (
            <div key={index} className="card p-5">
              <div className="skeleton mb-3 h-5 w-40 rounded-full" />
              <div className="skeleton h-24 w-full rounded-2xl" />
            </div>
          ))}
        </div>
      ) : outfits.length === 0 ? (
        <EmptyState
          emoji={!selectedBabyId ? '👶' : '📔'}
          title={!selectedBabyId ? '先添加一位宝宝' : '穿搭日记还是空白的'}
          description={
            !selectedBabyId
              ? '每套穿搭都属于一个宝宝。先建立宝宝档案，再开始记录。'
              : '在今日推荐里点一下「就穿这套」，或者把已经穿过的搭配记下来。'
          }
          action={
            <Link to={!selectedBabyId ? '/babies' : '/'} className="btn-primary">
              {!selectedBabyId ? '添加宝宝' : '去挑一套'}
              <ArrowRightIcon className="h-4 w-4" />
            </Link>
          }
        />
      ) : (
        <div className="space-y-7">
          {grouped.map(([date, items]) => (
            <section key={date} className="animate-fade-up">
              <div className="mb-3 flex items-center gap-2.5">
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-cream-100 text-ink-500">
                  <CalendarIcon className="h-3.5 w-3.5" />
                </span>
                <h2 className="text-[13px] font-semibold text-ink-900">
                  {relativeDay(date) ?? formatDateCN(date)}
                </h2>
                <span className="text-[10.5px] text-ink-300">{items.length} 套</span>
                <div className="ml-2 h-px flex-1 bg-ink-900/[0.06]" />
              </div>

              <div className="space-y-3">
                {items.map((outfit) => (
                  <article key={outfit.id} className="card card-hover p-4 sm:p-5">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="tag">
                            {OCCASION_META[outfit.occasion].emoji} {outfit.occasion}
                          </span>
                          <span className="tag">
                            {WEATHER_META[outfit.weather].emoji} {outfit.weather} {outfit.temperature}°
                          </span>
                          <span
                            className={cn(
                              'tag',
                              outfit.source === 'recommended'
                                ? 'bg-sage-100 text-sage-700'
                                : 'bg-cream-100 text-ink-500',
                            )}
                          >
                            {outfit.source === 'recommended' ? '小象推荐' : '手动记录'}
                          </span>
                        </div>
                        <h3 className="mt-2.5 font-display text-[20px] leading-snug tracking-tight text-ink-900">
                          {outfit.title || '未命名的一套'}
                        </h3>
                        {outfit.notes && (
                          <p className="mt-1.5 text-[11.5px] leading-relaxed text-ink-500">{outfit.notes}</p>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => removeOutfit(outfit)}
                        className="btn-icon hover:bg-rose-100 hover:text-clay-600"
                        aria-label="删除这条记录"
                      >
                        <TrashIcon className="h-4 w-4" />
                      </button>
                    </div>

                    <div className="mt-4 flex flex-wrap gap-2">
                      {outfit.items.map((item) => (
                        <div
                          key={item.id}
                          className="flex w-[154px] items-center gap-2.5 rounded-2xl border border-ink-900/[0.05] bg-cream-50/70 p-1.5 pr-2.5"
                        >
                          <GarmentVisual
                            garment={item}
                            className="h-11 w-11 shrink-0 rounded-xl"
                            emojiClassName="text-lg"
                          />
                          <div className="min-w-0">
                            <p className="truncate text-[11px] font-medium text-ink-900">{item.name}</p>
                            <p className="text-[9.5px] text-ink-300">{item.category}</p>
                          </div>
                        </div>
                      ))}
                    </div>

                    {outfit.items.length === 0 && (
                      <p className="mt-4 rounded-2xl bg-cream-100 px-3.5 py-3 text-[11px] text-ink-500">
                        这套搭配里的衣服已经被删除了。
                      </p>
                    )}
                  </article>
                ))}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
