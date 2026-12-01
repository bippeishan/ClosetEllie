import { useState } from 'react';
import { api } from '../api';
import { useApp } from '../AppContext';
import BabyForm from '../components/BabyForm';
import EmptyState from '../components/EmptyState';
import { EditIcon, PlusIcon, TrashIcon } from '../components/Icons';
import PageHeader from '../components/PageHeader';
import type { Baby } from '../types';
import { GENDER_LABEL } from '../types';
import { ageText, cn, errorMessage } from '../utils';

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
        `确定要删除 ${baby.name} 的档案吗？${baby.garmentCount} 件衣服会变成「全家共用」，不会被删除。`,
      )
    ) {
      return;
    }
    try {
      await api.babies.remove(baby.id);
      await refreshBabies();
      notify(`${baby.name} 的档案已经删除`);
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
        🐘 小提示：衣服可以只属于一位宝宝，也可以在录入时选择「全家共用」，二宝到来时不用重新整理一遍。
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
