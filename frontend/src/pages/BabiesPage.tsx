import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';
import { useApp } from '../AppContext';
import BabyForm from '../components/BabyForm';
import EmptyState from '../components/EmptyState';
import { EditIcon, PlusIcon, TrashIcon } from '../components/Icons';
import PageHeader from '../components/PageHeader';
import type { Baby, GrowthResponse, SizeReminder } from '../types';
import { GENDER_LABEL } from '../types';
import { ageText, cn, errorMessage, todayISO } from '../utils';

const CARD_BACKGROUNDS = [
  'from-cream-100 via-rose-100 to-clay-100',
  'from-sky-100 via-cream-100 to-sage-100',
  'from-butter-100 via-cream-100 to-rose-100',
  'from-sage-100 via-cream-100 to-sky-100',
];

export default function BabiesPage() {
  const {
    babies,
    selectedBabyId,
    setSelectedBabyId,
    refreshBabies,
    loadingBabies,
    notify,
  } = useApp();
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Baby | null>(null);
  const [reminders, setReminders] = useState<Record<string, SizeReminder[]>>({});
  const [growth, setGrowth] = useState<Record<string, GrowthResponse>>({});
  const [growthDraft, setGrowthDraft] = useState<Record<string, { measuredOn: string; heightCm: string; weightKg: string }>>({});

  useEffect(() => {
    let cancelled = false;
    if (babies.length === 0) {
      setReminders({});
      setGrowth({});
    }
    void Promise.all(
      babies.map(async (baby) => {
        const [sizeReminders, growthResult] = await Promise.all([
          api.babies.sizeReminders(baby.id),
          api.babies.growth(baby.id),
        ]);
        return [baby.id, sizeReminders, growthResult] as const;
      }),
    ).then((results) => {
      if (!cancelled) {
        setReminders(Object.fromEntries(results.map(([id, sizeReminders]) => [id, sizeReminders])));
        setGrowth(Object.fromEntries(results.map(([id, , growthResult]) => [id, growthResult])));
      }
    }).catch(() => {
      if (!cancelled) {
        setReminders({});
        setGrowth({});
      }
    });
    return () => { cancelled = true; };
  }, [babies]);
  const saveGrowth = async (baby: Baby) => {
    const draft = growthDraft[baby.id];
    if (!draft) return;
    const heightCm = Number(draft.heightCm);
    const weightKg = draft.weightKg.trim() ? Number(draft.weightKg) : null;
    if (!Number.isFinite(heightCm) || heightCm <= 0 || heightCm > 200 || (weightKg !== null && (!Number.isFinite(weightKg) || weightKg <= 0 || weightKg > 100))) {
      notify('请填写正确的身高和体重', 'error');
      return;
    }
    try {
      await api.babies.saveGrowth(baby.id, { measuredOn: draft.measuredOn, heightCm, weightKg });
      const [updatedGrowth, updatedReminders] = await Promise.all([
        api.babies.growth(baby.id),
        api.babies.sizeReminders(baby.id),
      ]);
      setGrowth((current) => ({ ...current, [baby.id]: updatedGrowth }));
      setReminders((current) => ({ ...current, [baby.id]: updatedReminders }));
      await refreshBabies();
      notify(`${baby.name} 的成长记录已保存`);
    } catch (requestError) {
      notify(errorMessage(requestError), 'error');
    }
  };
  const openCreate = () => {
    setEditing(null);
    setFormOpen(true);
  };

  const openEdit = (baby: Baby) => {
    setEditing(baby);
    setFormOpen(true);
  };

  const removeBaby = async (baby: Baby) => {
    if (
      !window.confirm(
        `确定要归档 ${baby.name} 的档案吗？衣物和穿搭记录会保留，但 TA 会从宝宝切换中消失。`,
      )
    ) {
      return;
    }
    try {
      await api.babies.remove(baby.id);
      await refreshBabies();
      notify(`${baby.name} 的档案已经归档`);
    } catch (requestError) {
      notify(errorMessage(requestError), 'error');
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="LITTLE ONES"
        title="宝宝档案"
        description="一位宝宝一张档案，身高体重和生日会帮我们判断尺码与穿搭节奏。"
        actions={
          <button type="button" className="btn-primary" onClick={openCreate}>
            <PlusIcon className="h-4 w-4" />
            添加宝宝
          </button>
        }
      />

      <div className="animate-fade-up rounded-2xl border border-sky-200/70 bg-sky-100/60 px-4 py-3 text-[11.5px] leading-relaxed text-ink-500">
        🐘 小提示：每件衣物必须归属一个宝宝。切换宝宝即可查看各自的衣橱，家庭成员都能看到全部宝宝。
      </div>

      {loadingBabies ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 3 }).map((_, index) => (
            <div key={index} className="card p-6">
              <div className="skeleton mb-5 h-16 w-16 rounded-[22px]" />
              <div className="skeleton mb-2 h-5 w-32 rounded-full" />
              <div className="skeleton h-3 w-24 rounded-full" />
            </div>
          ))}
        </div>
      ) : babies.length === 0 ? (
        <EmptyState
          emoji="🐣"
          title="还没有宝宝档案"
          description="添加第一位宝宝，衣服、推荐和穿搭记录都会围绕 TA 来整理。"
          action={
            <button type="button" className="btn-primary" onClick={openCreate}>
              <PlusIcon className="h-4 w-4" />
              添加宝宝
            </button>
          }
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {babies.map((baby, index) => {
            const active = baby.id === selectedBabyId;
            return (
              <article
                key={baby.id}
                className={cn(
                  'card card-hover animate-fade-up relative overflow-hidden p-5 sm:p-6',
                  active && 'ring-2 ring-clay-300 ring-offset-2 ring-offset-cream-50',
                )}
                style={{ animationDelay: `${index * 60}ms` }}
              >
                <div
                  className={cn(
                    'absolute inset-x-0 top-0 h-28 bg-gradient-to-br opacity-70',
                    CARD_BACKGROUNDS[index % CARD_BACKGROUNDS.length],
                  )}
                />
                <div className="relative flex items-start justify-between">
                  <div className="flex h-[68px] w-[68px] items-center justify-center rounded-[24px] border border-white/60 bg-white/70 text-[34px] shadow-sm backdrop-blur-sm">
                    {baby.avatar}
                  </div>
                  <div className="flex items-center gap-1">
                    {active && (
                      <span className="rounded-full bg-ink-900 px-2.5 py-1 text-[9.5px] font-medium text-cream-50">
                        当前宝宝
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => openEdit(baby)}
                      className="btn-icon bg-white/50"
                      aria-label={`编辑 ${baby.name}`}
                    >
                      <EditIcon className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => removeBaby(baby)}
                      className="btn-icon bg-white/50 hover:bg-rose-100 hover:text-clay-600"
                      aria-label={`删除 ${baby.name}`}
                    >
                      <TrashIcon className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                <div className="relative mt-5">
                  <div className="flex items-baseline gap-2">
                    <h2 className="font-display text-[24px] leading-none tracking-tight text-ink-900">
                      {baby.name}
                    </h2>
                    <span className="text-[10.5px] text-ink-300">{GENDER_LABEL[baby.gender]}</span>
                  </div>
                  <p className="mt-1.5 text-[11.5px] text-ink-500">
                    {ageText(baby.birthday)}
                    {baby.birthday ? ' · 生日已记录' : ''}
                  </p>
                </div>

                <div className="relative mt-4 grid grid-cols-3 gap-2">
                  {[
                    { label: '身高', value: baby.heightCm != null ? `${baby.heightCm}` : '—', unit: 'cm' },
                    { label: '体重', value: baby.weightKg != null ? `${baby.weightKg}` : '—', unit: 'kg' },
                    { label: '衣服', value: `${baby.garmentCount}`, unit: '件' },
                  ].map((item) => (
                    <div key={item.label} className="rounded-2xl bg-cream-50/80 px-2.5 py-2.5">
                      <div className="flex items-baseline gap-0.5">
                        <span className="text-[14px] font-semibold tabular-nums text-ink-900">
                          {item.value}
                        </span>
                        <span className="text-[9px] text-ink-300">{item.unit}</span>
                      </div>
                      <div className="mt-0.5 text-[9.5px] text-ink-300">{item.label}</div>
                    </div>
                  ))}
                </div>

                {(baby.headCircumferenceCm != null || baby.shoeSize || baby.clothingSize || baby.temperaturePreference || baby.stylePreference || baby.materialSensitivity) && (
                  <div className="relative mt-3 flex flex-wrap gap-1.5">
                    {baby.headCircumferenceCm != null && <span className="rounded-full bg-white/65 px-2 py-1 text-[9.5px] text-ink-500">头围 {baby.headCircumferenceCm} cm</span>}
                    {baby.shoeSize && <span className="rounded-full bg-white/65 px-2 py-1 text-[9.5px] text-ink-500">鞋码 {baby.shoeSize}</span>}
                    {baby.clothingSize && <span className="rounded-full bg-white/65 px-2 py-1 text-[9.5px] text-ink-500">穿身 {baby.clothingSize}</span>}
                    {baby.temperaturePreference && <span className="rounded-full bg-butter-100/80 px-2 py-1 text-[9.5px] text-amber-800">{baby.temperaturePreference}</span>}
                    {baby.stylePreference && <span className="rounded-full bg-rose-100/70 px-2 py-1 text-[9.5px] text-clay-600">偏好 {baby.stylePreference}</span>}
                    {baby.materialSensitivity && <span className="rounded-full bg-sage-100/80 px-2 py-1 text-[9.5px] text-sage-700">避开 {baby.materialSensitivity}</span>}
                  </div>
                )}

                {growth[baby.id] && (
                  <div className="relative mt-4 rounded-2xl border border-sky-200/70 bg-sky-100/45 px-3.5 py-3">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="text-[11px] font-semibold text-sky-900">📏 尺码建议</div>
                        <p className="mt-1 text-[10.5px] leading-relaxed text-sky-900/65">
                          {growth[baby.id].recommendation.message}
                        </p>
                      </div>
                      {growth[baby.id].recommendation.size && (
                        <span className="shrink-0 rounded-xl bg-white/75 px-2.5 py-1.5 text-sm font-semibold text-sky-900">
                          {growth[baby.id].recommendation.size}码
                        </span>
                      )}
                    </div>
                    {growth[baby.id].measurements.length > 0 && (() => {
                      const points = growth[baby.id].measurements.slice(-6);
                      const minHeight = Math.min(...points.map((item) => item.heightCm));
                      const maxHeight = Math.max(...points.map((item) => item.heightCm), minHeight + 1);
                      const chartPoints = points.map((item, index) => `${index * (100 / Math.max(points.length - 1, 1))},${42 - ((item.heightCm - minHeight) / (maxHeight - minHeight)) * 32}`).join(' ');
                      return (
                        <div className="mt-3 rounded-xl bg-white/55 px-2.5 py-2">
                          <div className="mb-1.5 flex items-center justify-between text-[9px] text-sky-900/55">
                            <span>身高成长趋势</span>
                            <span>{points.length} 次记录 · {points[points.length - 1].heightCm} cm</span>
                          </div>
                          <svg viewBox="0 0 100 48" className="h-14 w-full overflow-visible" role="img" aria-label={`${baby.name} 身高成长趋势`} preserveAspectRatio="none">
                            <path d="M0 42H100" stroke="rgba(84,137,170,.18)" strokeWidth="1" vectorEffect="non-scaling-stroke" />
                            <polyline points={chartPoints} fill="none" stroke="#73a9c7" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
                            {points.map((item, index) => {
                              const x = index * (100 / Math.max(points.length - 1, 1));
                              const y = 42 - ((item.heightCm - minHeight) / (maxHeight - minHeight)) * 32;
                              return <circle key={item.id} cx={x} cy={y} r="2.2" fill="#fff" stroke="#73a9c7" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />;
                            })}
                          </svg>
                          <div className="mt-0.5 flex justify-between text-[8px] text-ink-300">
                            <span>{points[0].measuredOn}</span><span>{points[points.length - 1].measuredOn}</span>
                          </div>
                        </div>
                      );
                    })()}
                    <div className="mt-3 grid grid-cols-[1fr_1fr_1fr_auto] gap-1.5">
                      <input
                        type="date"
                        className="field !px-2 !py-2 text-[10px]"
                        value={growthDraft[baby.id]?.measuredOn ?? todayISO()}
                        onChange={(event) => setGrowthDraft((current) => ({ ...current, [baby.id]: { measuredOn: event.target.value, heightCm: current[baby.id]?.heightCm ?? (baby.heightCm != null ? String(baby.heightCm) : ''), weightKg: current[baby.id]?.weightKg ?? (baby.weightKg != null ? String(baby.weightKg) : '') } }))}
                      />
                      <input
                        type="number"
                        className="field !px-2 !py-2 text-[10px]"
                        placeholder="身高 cm"
                        value={growthDraft[baby.id]?.heightCm ?? (baby.heightCm != null ? String(baby.heightCm) : '')}
                        onChange={(event) => setGrowthDraft((current) => ({ ...current, [baby.id]: { measuredOn: current[baby.id]?.measuredOn ?? todayISO(), heightCm: event.target.value, weightKg: current[baby.id]?.weightKg ?? (baby.weightKg != null ? String(baby.weightKg) : '') } }))}
                      />
                      <input
                        type="number"
                        className="field !px-2 !py-2 text-[10px]"
                        placeholder="体重 kg"
                        value={growthDraft[baby.id]?.weightKg ?? (baby.weightKg != null ? String(baby.weightKg) : '')}
                        onChange={(event) => setGrowthDraft((current) => ({ ...current, [baby.id]: { measuredOn: current[baby.id]?.measuredOn ?? todayISO(), heightCm: current[baby.id]?.heightCm ?? (baby.heightCm != null ? String(baby.heightCm) : ''), weightKg: event.target.value } }))}
                      />
                      <button type="button" className="btn-icon !h-9 !w-9 bg-white/70 text-sky-800" onClick={() => void saveGrowth(baby)} aria-label="保存成长记录" title="保存成长记录">＋</button>
                    </div>
                  </div>
                )}
                {reminders[baby.id]?.length > 0 && (
                  <div className="relative mt-4 rounded-2xl border border-butter-300/70 bg-butter-100/60 px-3.5 py-3">
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <div className="text-[11px] font-semibold text-amber-800">📏 尺码提醒</div>
                        <p className="mt-1 text-[10.5px] leading-relaxed text-amber-900/65">
                          {reminders[baby.id].filter((item) => item.level === 'tooSmall').length > 0
                            ? `${reminders[baby.id].filter((item) => item.level === 'tooSmall').length} 件可能已经偏小`
                            : `${reminders[baby.id].length} 件衣物快到尺码上限`}
                        </p>
                      </div>
                      <Link
                        to="/closet"
                        className="shrink-0 rounded-full bg-white/75 px-2.5 py-1.5 text-[10px] font-medium text-amber-800 transition hover:bg-white"
                      >
                        查看衣物
                      </Link>
                    </div>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {reminders[baby.id].slice(0, 3).map((item) => (
                        <span key={item.garmentId} className="rounded-full bg-white/65 px-2 py-1 text-[9.5px] text-amber-900/70">
                          {item.name} · {item.size}
                        </span>
                      ))}
                      {reminders[baby.id].length > 3 && (
                        <span className="px-1 py-1 text-[9.5px] text-amber-900/55">还有 {reminders[baby.id].length - 3} 件</span>
                      )}
                    </div>
                  </div>
                )}
                {baby.notes && (
                  <p className="relative mt-4 line-clamp-2 rounded-2xl bg-cream-50/70 px-3.5 py-2.5 text-[11px] leading-relaxed text-ink-500">
                    “{baby.notes}”
                  </p>
                )}

                <button
                  type="button"
                  onClick={() => {
                    setSelectedBabyId(baby.id);
                    notify(`已经切换到 ${baby.name} 的衣橱`);
                  }}
                  disabled={active}
                  className={cn(
                    'relative mt-4 w-full rounded-2xl border px-3 py-2.5 text-[11.5px] font-medium transition',
                    active
                      ? 'border-transparent bg-cream-100 text-ink-300'
                      : 'border-ink-900/10 bg-white/70 text-ink-700 hover:border-clay-300 hover:bg-clay-100',
                  )}
                >
                  {active ? '正在使用这个衣橱' : `切换到 ${baby.name} 的衣橱`}
                </button>
              </article>
            );
          })}

          <button
            type="button"
            onClick={openCreate}
            className="animate-fade-up flex min-h-[280px] flex-col items-center justify-center gap-3 rounded-[28px] border border-dashed border-ink-900/15 bg-white/35 p-6 text-center transition hover:border-clay-300 hover:bg-white/60"
            style={{ animationDelay: `${babies.length * 60}ms` }}
          >
            <span className="flex h-12 w-12 items-center justify-center rounded-full bg-cream-100 text-clay-500">
              <PlusIcon className="h-5 w-5" />
            </span>
            <span className="text-sm font-medium text-ink-700">添加另一位宝宝</span>
            <span className="max-w-[190px] text-[11px] leading-relaxed text-ink-300">
              二宝也可以有自己的衣橱，共用的衣服会同时出现在两边。
            </span>
          </button>
        </div>
      )}

      <BabyForm
        open={formOpen}
        baby={editing}
        onClose={() => {
          setFormOpen(false);
          setEditing(null);
        }}
        onSaved={async (saved) => {
          await refreshBabies();
          setSelectedBabyId(saved.id);
        }}
      />
    </div>
  );
}
