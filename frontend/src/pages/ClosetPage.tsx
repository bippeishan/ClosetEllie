import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';
import { useApp } from '../AppContext';
import BabyPicker from '../components/BabyPicker';
import EmptyState from '../components/EmptyState';
import GarmentCard from '../components/GarmentCard';
import GarmentForm from '../components/GarmentForm';
import { HeartIcon, PlusIcon, SearchIcon } from '../components/Icons';
import PageHeader from '../components/PageHeader';
import type { Category, Garment, GarmentInput, GarmentStatus, Season, WardrobeCapacity } from '../types';
import { CATEGORIES, SEASONS, STATUS_META } from '../types';
import { cn, errorMessage } from '../utils';

function toInput(garment: Garment): GarmentInput {
  return {
    babyId: garment.babyId,
    name: garment.name,
    category: garment.category,
    color: garment.color,
    brand: garment.brand,
    size: garment.size,
    season: garment.season,
    material: garment.material,
    pattern: garment.pattern,
    fit: garment.fit,
    warmth: garment.warmth,
    status: garment.status,
    imageUrl: garment.imageUrl,
    notes: garment.notes,
    favorite: garment.favorite,
  };
}

export default function ClosetPage() {
  const { selectedBabyId, refreshBabies, notify } = useApp();
  const [capacity, setCapacity] = useState<WardrobeCapacity | null>(null);
  const [garments, setGarments] = useState<Garment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [version, setVersion] = useState(0);

  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<Category | ''>('');
  const [season, setSeason] = useState<Season | ''>('');
  const [status, setStatus] = useState<GarmentStatus | ''>('');
  const [favoriteOnly, setFavoriteOnly] = useState(false);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Garment | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => setQuery(search.trim()), 300);
    return () => window.clearTimeout(timer);
  }, [search]);

  const babyId = selectedBabyId || undefined;

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    if (!babyId) {
      setGarments([]);
      setLoading(false);
      return;
    }
    try {
      const result = await api.garments.list({
        babyId,
        category: category || undefined,
        season: season || undefined,
        status: status || undefined,
        q: query || undefined,
        favorite: favoriteOnly || undefined,
      });
      setGarments(result);
    } catch (requestError) {
      setError(errorMessage(requestError));
    } finally {
      setLoading(false);
    }
  }, [babyId, category, season, status, query, favoriteOnly]);

  useEffect(() => {
    void load();
  }, [load, version]);

  useEffect(() => {
    void (async () => {
      try { setCapacity(await api.wardrobe.capacity()); } catch { setCapacity(null); }
    })();
  }, [notify, version]);

  const expandWardrobe = async () => {
    const raw = window.prompt(`增加几格？当前每格 ${capacity?.nextSlotPrice ?? 1} 元宝起步`, '10');
    if (!raw) return;
    const slots = Number(raw);
    if (!Number.isInteger(slots) || slots < 1 || slots > 1000) {
      notify('扩容格数需要填写 1 到 1000 的整数', 'error');
      return;
    }
    try {
      const result = await api.wardrobe.expand(slots);
      setCapacity(result.capacity);
      notify(`已增加 ${slots} 格，消耗 ${result.cost} 个元宝`);
    } catch (requestError) {
      notify(errorMessage(requestError), 'error');
    }
  };
  const filtersActive = Boolean(category || season || status || query || favoriteOnly);

  const resetFilters = () => {
    setSearch('');
    setQuery('');
    setCategory('');
    setSeason('');
    setStatus('');
    setFavoriteOnly(false);
  };

  const openCreate = () => {
    setEditing(null);
    setFormOpen(true);
  };

  const openEdit = (garment: Garment) => {
    setEditing(garment);
    setFormOpen(true);
  };

  const toggleFavorite = async (garment: Garment) => {
    setGarments((current) =>
      current.map((item) => (item.id === garment.id ? { ...item, favorite: !item.favorite } : item)),
    );
    try {
      await api.garments.update(garment.id, { ...toInput(garment), favorite: !garment.favorite });
      setVersion((current) => current + 1);
      await refreshBabies();
    } catch (requestError) {
      setGarments((current) =>
        current.map((item) => (item.id === garment.id ? { ...item, favorite: garment.favorite } : item)),
      );
      notify(errorMessage(requestError), 'error');
    }
  };

  const deleteGarment = async (garment: Garment) => {
    if (!window.confirm(`确定要把「${garment.name}」从衣橱里删除吗？`)) return;
    try {
      await api.garments.remove(garment.id);
      notify('这件衣服已经移出衣橱');
      setFormOpen(false);
      setEditing(null);
      setVersion((current) => current + 1);
      await refreshBabies();
    } catch (requestError) {
      notify(errorMessage(requestError), 'error');
    }
  };

  const inCloset = useMemo(
    () => garments.filter((garment) => garment.status === 'in_closet').length,
    [garments],
  );

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="MY WARDROBE"
        title="我的衣橱"
        description={`把每件小衣服收进来，搭配的时候就不会手忙脚乱。${
          garments.length > 0 ? `当前筛选下有 ${garments.length} 件，其中 ${inCloset} 件可穿。` : ''
        }`}
        actions={
          <>
            <button
              type="button"
              onClick={() => setFavoriteOnly((current) => !current)}
              className={cn('btn-ghost', favoriteOnly && 'border-clay-200 bg-clay-100 text-clay-600')}
            >
              <HeartIcon className="h-4 w-4" filled={favoriteOnly} />
              只看最爱
            </button>
            <button type="button" className="btn-primary" onClick={openCreate} disabled={!selectedBabyId || (capacity !== null && capacity.freeSlots <= 0)}>
              <PlusIcon className="h-4 w-4" />
              {capacity?.freeSlots === 0 ? '容量已满' : '录入新衣'}
            </button>
          </>
        }
      />

      <div className="animate-fade-up" style={{ animationDelay: '60ms' }}>
        <BabyPicker />
      </div>

      <div className="animate-fade-up flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-butter-300/60 bg-butter-100/55 px-4 py-3" style={{ animationDelay: '80ms' }}>
        <div>
          <div className="text-[11px] font-semibold text-amber-900">🧺 衣橱容量</div>
          <div className="mt-1 text-[10.5px] text-amber-900/65">
            {capacity ? `${capacity.usedSlots} / ${capacity.totalSlots} 格 · 还可放 ${capacity.freeSlots} 件` : '容量读取中…'}
          </div>
        </div>
        <button type="button" className="btn-ghost !border-amber-900/10 !bg-white/60 !px-3 !py-2 text-[11px]" onClick={() => void expandWardrobe()}>
          扩容 · {capacity?.nextSlotPrice ?? 1} 元宝/格起
        </button>
      </div>



      <section
        className="card animate-fade-up space-y-3 p-3.5 sm:p-4"
        style={{ animationDelay: '100ms' }}
      >
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-[180px] flex-1">
            <SearchIcon className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-300" />
            <input
              className="field !py-2.5 pl-10"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="搜名字、品牌、颜色或备注…"
            />
          </div>
          <select
            className="field w-auto min-w-[92px] !py-2.5"
            value={season}
            onChange={(event) => setSeason(event.target.value as Season | '')}
            aria-label="按季节筛选"
          >
            <option value="">全部季节</option>
            {SEASONS.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
          <select
            className="field w-auto min-w-[92px] !py-2.5"
            value={status}
            onChange={(event) => setStatus(event.target.value as GarmentStatus | '')}
            aria-label="按状态筛选"
          >
            <option value="">全部状态</option>
            {(Object.keys(STATUS_META) as GarmentStatus[]).map((item) => (
              <option key={item} value={item}>
                {STATUS_META[item].label}
              </option>
            ))}
          </select>
          {filtersActive && (
            <button type="button" onClick={resetFilters} className="text-xs text-ink-400 hover:text-clay-500">
              清空筛选
            </button>
          )}
        </div>

        <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto">
          <button
            type="button"
            onClick={() => setCategory('')}
            className={cn('chip shrink-0', !category && 'chip-active')}
          >
            全部
          </button>
          {CATEGORIES.map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => setCategory(category === item ? '' : item)}
              className={cn('chip shrink-0', category === item && 'chip-active')}
            >
              {item}
            </button>
          ))}
        </div>
      </section>

      {error && (
        <div className="rounded-2xl border border-rose-200 bg-rose-100 px-4 py-3 text-sm text-clay-600">
          {error}
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 xl:grid-cols-4">
          {Array.from({ length: 8 }).map((_, index) => (
            <div key={index} className="card p-2.5">
              <div className="skeleton aspect-[4/5] w-full rounded-[20px]" />
              <div className="space-y-2 px-1.5 py-3">
                <div className="skeleton h-3.5 w-3/4 rounded-full" />
                <div className="skeleton h-2.5 w-1/2 rounded-full" />
              </div>
            </div>
          ))}
        </div>
      ) : garments.length === 0 ? (
        <EmptyState
          emoji={!selectedBabyId ? '👶' : filtersActive ? '🔍' : '🧸'}
          title={!selectedBabyId ? '先添加一位宝宝' : filtersActive ? '没有找到合适的衣服' : '衣橱还是空的'}
          description={
            !selectedBabyId
              ? '每件衣服都必须属于一个宝宝。先建立宝宝档案，再开始整理衣橱。'
              : filtersActive
                ? '换个关键词，或者把筛选条件放宽一点点。'
                : '从一件最常穿的小衣服开始，慢慢把衣橱填满。'
          }
          action={
            !selectedBabyId ? (
              <Link to="/babies" className="btn-primary">
                <PlusIcon className="h-4 w-4" />
                添加宝宝
              </Link>
            ) : filtersActive ? (
              <button type="button" className="btn-ghost" onClick={resetFilters}>
                清空筛选
              </button>
            ) : (
              <button type="button" className="btn-primary" onClick={openCreate}>
                <PlusIcon className="h-4 w-4" />
                录入第一件
              </button>
            )
          }
        />
      ) : (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 xl:grid-cols-4">
          {garments.map((garment, index) => (
            <GarmentCard
              key={garment.id}
              garment={garment}
              onEdit={openEdit}
              onToggleFavorite={toggleFavorite}
              style={{ animationDelay: `${Math.min(index, 8) * 40}ms` }}
            />
          ))}
        </div>
      )}

      <GarmentForm
        open={formOpen}
        garment={editing}
        defaultBabyId={selectedBabyId || null}
        onClose={() => {
          setFormOpen(false);
          setEditing(null);
        }}
        onSaved={async () => {
          setVersion((current) => current + 1);
          await refreshBabies();
        }}
        onDelete={deleteGarment}
      />
    </div>
  );
}
