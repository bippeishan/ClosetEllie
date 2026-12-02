import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { api } from '../api';
import { useApp } from '../AppContext';
import type { Category, Garment, GarmentStatus, Season } from '../types';
import { CATEGORIES, SEASONS, STATUS_META } from '../types';
import { cn, errorMessage, warmthLabel } from '../utils';
import { CameraIcon, CheckIcon, CloseIcon, HeartIcon } from './Icons';
import GarmentVisual from './GarmentVisual';
import Modal from './Modal';

interface GarmentFormProps {
  open: boolean;
  garment: Garment | null;
  defaultBabyId: string | null;
  onClose: () => void;
  onSaved: (garment: Garment) => void;
  onDelete?: (garment: Garment) => void | Promise<void>;
}

interface FormState {
  babyId: string;
  name: string;
  category: Category;
  color: string;
  brand: string;
  size: string;
  season: Season;
  material: string;
  pattern: string;
  fit: string;
  warmth: number;
  status: GarmentStatus;
  imageUrl: string;
  notes: string;
  favorite: boolean;
}

const COLOR_SUGGESTIONS = [
  '奶油白',
  '雾霾蓝',
  '鹅黄',
  '燕麦色',
  '焦糖色',
  '米白碎花',
  '卡其',
  '云白',
  '薄荷绿',
  '奶咖',
  '栗色',
  '彩色',
  '浅杏',
  '砖红',
  '浅灰',
  '奶黄',
];

function initialState(garment: Garment | null, defaultBabyId: string | null): FormState {
  if (garment) {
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
  return {
    babyId: defaultBabyId ?? '',
    name: '',
    category: '上装',
    color: '',
    brand: '',
    size: '',
    season: '四季',
    material: '',
    pattern: '',
    fit: '',
    warmth: 2,
    status: 'in_closet',
    imageUrl: '',
    notes: '',
    favorite: false,
  };
}

export default function GarmentForm({
  open,
  garment,
  defaultBabyId,
  onClose,
  onSaved,
  onDelete,
}: GarmentFormProps) {
  const { babies, notify } = useApp();
  const [form, setForm] = useState<FormState>(() => initialState(garment, defaultBabyId));
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setForm(initialState(garment, defaultBabyId));
      setError('');
      setUploading(false);
    }
  }, [open, garment, defaultBabyId]);

  const update = <K extends keyof FormState>(key: K, value: FormState[K]) => {
    setForm((current) => ({ ...current, [key]: value }));
  };

  const preview: Garment = {
    id: 'preview',
    babyId: form.babyId,
    name: form.name || '新衣服',
    category: form.category,
    color: form.color,
    brand: form.brand,
    size: form.size,
    season: form.season,
    material: form.material,
    pattern: form.pattern,
    fit: form.fit,
    warmth: form.warmth,
    status: form.status,
    imageUrl: form.imageUrl,
    notes: form.notes,
    favorite: form.favorite,
    lastWornOn: garment?.lastWornOn ?? null,
    createdAt: '',
    updatedAt: '',
  };

  const onUpload = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setUploading(true);
    try {
      const result = await api.upload(file);
      update('imageUrl', result.url);
      try {
        const recognized = await api.garments.recognize(result.url);
        setForm((current) => ({
          ...current,
          imageUrl: result.url,
          category: CATEGORIES.includes(recognized.category as Category) ? recognized.category as Category : current.category,
          color: recognized.color || current.color,
          pattern: recognized.pattern || current.pattern,
          fit: recognized.fit || current.fit,
        }));
        notify(recognized.message);
      } catch (recognitionError) {
        notify(`照片已上传，识别结果暂不可用：${errorMessage(recognitionError)}`, 'error');
      }
    } catch (uploadError) {
      notify(errorMessage(uploadError), 'error');
    } finally {
      setUploading(false);
    }
  };

  const submit = async () => {
    if (!form.babyId) {
      setError('请先选择这件衣服属于哪个宝宝');
      return;
    }
    if (!form.name.trim()) {
      setError('先给这件衣服起个名字吧');
      return;
    }
    setSaving(true);
    setError('');
    try {
      const input = {
        babyId: form.babyId,
        name: form.name.trim(),
        category: form.category,
        color: form.color.trim(),
        brand: form.brand.trim(),
        size: form.size.trim(),
        season: form.season,
        material: form.material.trim(),
        pattern: form.pattern,
        fit: form.fit,
        warmth: form.warmth,
        status: form.status,
        imageUrl: form.imageUrl,
        notes: form.notes.trim(),
        favorite: form.favorite,
      };
      const saved = garment
        ? await api.garments.update(garment.id, input)
        : await api.garments.create(input);
      onSaved(saved);
      notify(garment ? '衣物信息已经更新' : `「${saved.name}」已经放进衣橱`);
      onClose();
    } catch (saveError) {
      setError(errorMessage(saveError));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={garment ? '编辑这件衣服' : '录入一件新衣服'}
      subtitle="照片、颜色和保暖度，都会让每日推荐更懂宝宝。"
      wide
      footer={
        <>
          {garment && onDelete && (
            <button
              type="button"
              onClick={() => void onDelete(garment)}
              disabled={saving}
              className="mr-auto text-xs font-medium text-clay-500 transition hover:text-clay-600 disabled:opacity-50"
            >
              删除这件
            </button>
          )}
          <button type="button" className="btn-ghost" onClick={onClose} disabled={saving}>
            取消
          </button>
          <button type="button" className="btn-primary" onClick={submit} disabled={saving || uploading || babies.length === 0}>
            <CheckIcon className="h-4 w-4" />
            {saving ? '保存中…' : garment ? '保存修改' : '放进衣橱'}
          </button>
        </>
      }
    >
      <div className="grid gap-6 sm:grid-cols-[180px_1fr]">
        <div>
          <div className="relative overflow-hidden rounded-[22px] border border-ink-900/10">
            <GarmentVisual garment={preview} className="aspect-[4/5] w-full" emojiClassName="text-6xl" />
            <div className="absolute inset-x-2 bottom-2 flex gap-2">
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="flex flex-1 items-center justify-center gap-1.5 rounded-full bg-white/85 py-2 text-[11px] font-medium text-ink-700 backdrop-blur transition hover:bg-white"
                disabled={uploading}
              >
                <CameraIcon className="h-3.5 w-3.5" />
                {uploading ? '上传中…' : form.imageUrl ? '换一张' : '加照片'}
              </button>
              {form.imageUrl && (
                <button
                  type="button"
                  onClick={() => update('imageUrl', '')}
                  className="flex h-8 w-8 items-center justify-center rounded-full bg-white/85 text-ink-500 backdrop-blur transition hover:bg-white hover:text-clay-500"
                  aria-label="移除照片"
                >
                  <CloseIcon className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>
          <input
            ref={fileRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif"
            capture="environment"
            className="hidden"
            onChange={onUpload}
          />
          <button
            type="button"
            onClick={() => update('favorite', !form.favorite)}
            className={cn(
              'mt-3 flex w-full items-center justify-center gap-2 rounded-2xl border px-3 py-2.5 text-xs font-medium transition',
              form.favorite
                ? 'border-clay-200 bg-clay-100 text-clay-600'
                : 'border-ink-900/10 bg-white/60 text-ink-500 hover:border-clay-300',
            )}
          >
            <HeartIcon className="h-4 w-4" filled={form.favorite} />
            {form.favorite ? '已加入最爱' : '标记为最爱'}
          </button>
        </div>

        <div className="space-y-4">
          <div>
            <label className="label" htmlFor="garment-name">
              衣服名称
            </label>
            <input
              id="garment-name"
              className="field"
              value={form.name}
              onChange={(event) => update('name', event.target.value)}
              placeholder="比如：奶油白纯棉连体衣"
              maxLength={60}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label" htmlFor="garment-category">
                分类
              </label>
              <select
                id="garment-category"
                className="field"
                value={form.category}
                onChange={(event) => update('category', event.target.value as Category)}
              >
                {CATEGORIES.map((category) => (
                  <option key={category} value={category}>
                    {category}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="label" htmlFor="garment-season">
                季节
              </label>
              <select
                id="garment-season"
                className="field"
                value={form.season}
                onChange={(event) => update('season', event.target.value as Season)}
              >
                {SEASONS.map((season) => (
                  <option key={season} value={season}>
                    {season}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label" htmlFor="garment-color">
                颜色
              </label>
              <input
                id="garment-color"
                className="field"
                list="color-suggestions"
                value={form.color}
                onChange={(event) => update('color', event.target.value)}
                placeholder="奶油白"
                maxLength={20}
              />
              <datalist id="color-suggestions">
                {COLOR_SUGGESTIONS.map((color) => (
                  <option key={color} value={color} />
                ))}
              </datalist>
            </div>
            <div>
              <label className="label" htmlFor="garment-size">
                尺码
              </label>
              <input
                id="garment-size"
                className="field"
                value={form.size}
                onChange={(event) => update('size', event.target.value)}
                placeholder="90cm / 2-3岁"
                maxLength={20}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label" htmlFor="garment-pattern">图案</label>
              <select id="garment-pattern" className="field" value={form.pattern} onChange={(event) => update('pattern', event.target.value)}>
                <option value="">未指定</option>
                {['纯色', '条纹', '碎花', '卡通', '格子'].map((pattern) => <option key={pattern} value={pattern}>{pattern}</option>)}
              </select>
            </div>
            <div>
              <label className="label" htmlFor="garment-fit">版型</label>
              <select id="garment-fit" className="field" value={form.fit} onChange={(event) => update('fit', event.target.value)}>
                <option value="">未指定</option>
                {['宽松', '合身', '紧身'].map((fit) => <option key={fit} value={fit}>{fit}</option>)}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label" htmlFor="garment-brand">
                品牌
              </label>
              <input
                id="garment-brand"
                className="field"
                value={form.brand}
                onChange={(event) => update('brand', event.target.value)}
                placeholder="可以不填"
                maxLength={40}
              />
            </div>
            <div>
              <label className="label" htmlFor="garment-material">
                材质
              </label>
              <input
                id="garment-material"
                className="field"
                value={form.material}
                onChange={(event) => update('material', event.target.value)}
                placeholder="纯棉 / 羊毛"
                maxLength={30}
              />
            </div>
          </div>

          <div>
            <span className="label">保暖等级 · {warmthLabel(form.warmth)}</span>
            <div className="flex gap-1.5">
              {[1, 2, 3, 4, 5].map((level) => (
                <button
                  key={level}
                  type="button"
                  onClick={() => update('warmth', level)}
                  className={cn(
                    'h-9 flex-1 rounded-xl border text-xs font-medium transition',
                    form.warmth === level
                      ? 'border-clay-500 bg-clay-500 text-white'
                      : 'border-ink-900/10 bg-white/60 text-ink-500 hover:border-clay-300',
                  )}
                >
                  {level}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label" htmlFor="garment-baby">
                属于
              </label>
              <select
                id="garment-baby"
                className="field"
                value={form.babyId}
                onChange={(event) => update('babyId', event.target.value)}
                disabled={babies.length === 0}
              >
                {babies.length === 0 ? (
                  <option value="">请先添加宝宝</option>
                ) : (
                  babies.map((baby) => (
                    <option key={baby.id} value={baby.id}>
                      {baby.name}
                    </option>
                  ))
                )}
              </select>
            </div>
            <div>
              <label className="label" htmlFor="garment-status">
                状态
              </label>
              <select
                id="garment-status"
                className="field"
                value={form.status}
                onChange={(event) => update('status', event.target.value as GarmentStatus)}
              >
                {(Object.keys(STATUS_META) as GarmentStatus[]).map((status) => (
                  <option key={status} value={status}>
                    {STATUS_META[status].label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="label" htmlFor="garment-notes">
              备注
            </label>
            <textarea
              id="garment-notes"
              className="field min-h-[72px] resize-none"
              value={form.notes}
              onChange={(event) => update('notes', event.target.value)}
              placeholder="比如：袖口有点起球，睡觉穿最舒服。"
              maxLength={200}
            />
          </div>

          {error && (
            <p className="rounded-2xl bg-rose-100 px-4 py-2.5 text-xs font-medium text-clay-600">{error}</p>
          )}
        </div>
      </div>
    </Modal>
  );
}
