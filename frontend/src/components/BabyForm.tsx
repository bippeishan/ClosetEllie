import { useEffect, useState } from 'react';
import { api } from '../api';
import { useApp } from '../AppContext';
import type { Baby, BabyInput } from '../types';
import { AVATARS, GENDER_LABEL } from '../types';
import { cn, errorMessage, todayISO } from '../utils';
import { CheckIcon } from './Icons';
import Modal from './Modal';

interface BabyFormProps {
  open: boolean;
  baby: Baby | null;
  onClose: () => void;
  onSaved: (baby: Baby) => void;
}

interface FormState {
  name: string;
  birthday: string;
  gender: Baby['gender'];
  avatar: string;
  heightCm: string;
  weightKg: string;
  headCircumferenceCm: string;
  shoeSize: string;
  clothingSize: string;
  temperaturePreference: string;
  stylePreference: string;
  materialSensitivity: string;
  notes: string;
}

function initialState(baby: Baby | null): FormState {
  return {
    name: baby?.name ?? '',
    birthday: baby?.birthday ?? '',
    gender: baby?.gender ?? 'girl',
    avatar: baby?.avatar ?? '🐘',
    heightCm: baby?.heightCm != null ? String(baby.heightCm) : '',
    weightKg: baby?.weightKg != null ? String(baby.weightKg) : '',
    headCircumferenceCm: baby?.headCircumferenceCm != null ? String(baby.headCircumferenceCm) : '',
    shoeSize: baby?.shoeSize ?? '',
    clothingSize: baby?.clothingSize ?? '',
    temperaturePreference: baby?.temperaturePreference ?? '',
    stylePreference: baby?.stylePreference ?? '',
    materialSensitivity: baby?.materialSensitivity ?? '',
    notes: baby?.notes ?? '',
  };
}

export default function BabyForm({ open, baby, onClose, onSaved }: BabyFormProps) {
  const { notify } = useApp();
  const [form, setForm] = useState<FormState>(() => initialState(baby));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (open) {
      setForm(initialState(baby));
      setError('');
    }
  }, [open, baby]);

  const update = <K extends keyof FormState>(key: K, value: FormState[K]) => {
    setForm((current) => ({ ...current, [key]: value }));
  };

  const submit = async () => {
    if (!form.name.trim()) {
      setError('宝宝的名字不能为空');
      return;
    }
    const height = form.heightCm.trim() === '' ? null : Number(form.heightCm);
    const weight = form.weightKg.trim() === '' ? null : Number(form.weightKg);
    if (height !== null && (!Number.isFinite(height) || height <= 0 || height > 200)) {
      setError('身高请填写 0 到 200 之间的数字');
      return;
    }
    if (weight !== null && (!Number.isFinite(weight) || weight <= 0 || weight > 100)) {
      setError('体重请填写 0 到 100 之间的数字');
      return;
    }

    const headCircumference = form.headCircumferenceCm.trim() === '' ? null : Number(form.headCircumferenceCm);
    if (headCircumference !== null && (!Number.isFinite(headCircumference) || headCircumference <= 0 || headCircumference > 100)) {
      setError('头围请填写 0 到 100 之间的数字');
      return;
    }

    setSaving(true);
    setError('');
    try {
      const input: BabyInput = {
        name: form.name.trim(),
        birthday: form.birthday,
        gender: form.gender,
        avatar: form.avatar,
        heightCm: height,
        weightKg: weight,
        headCircumferenceCm: headCircumference,
        shoeSize: form.shoeSize.trim(),
        clothingSize: form.clothingSize.trim(),
        temperaturePreference: form.temperaturePreference,
        stylePreference: form.stylePreference.trim(),
        materialSensitivity: form.materialSensitivity.trim(),
        notes: form.notes.trim(),
      };
      const saved = baby ? await api.babies.update(baby.id, input) : await api.babies.create(input);
      onSaved(saved);
      notify(baby ? '宝宝档案已更新' : `${saved.name} 的档案建好啦`);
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
      title={baby ? '编辑宝宝档案' : '添加一位宝宝'}
      subtitle="生日和身高体重会帮我们算好合适的尺码与保暖度。"
      footer={
        <>
          <button type="button" className="btn-ghost" onClick={onClose} disabled={saving}>
            取消
          </button>
          <button type="button" className="btn-primary" onClick={submit} disabled={saving}>
            <CheckIcon className="h-4 w-4" />
            {saving ? '保存中…' : '保存档案'}
          </button>
        </>
      }
    >
      <div className="space-y-5">
        <div className="flex items-start gap-4">
          <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-[24px] bg-gradient-to-br from-cream-100 to-clay-100 text-4xl shadow-inner">
            {form.avatar}
          </div>
          <div className="flex-1">
            <span className="label">选一个头像</span>
            <div className="flex flex-wrap gap-1.5">
              {AVATARS.map((avatar) => (
                <button
                  key={avatar}
                  type="button"
                  onClick={() => update('avatar', avatar)}
                  className={cn(
                    'flex h-9 w-9 items-center justify-center rounded-xl border text-lg transition',
                    form.avatar === avatar
                      ? 'border-clay-500 bg-clay-100'
                      : 'border-ink-900/10 bg-white/60 hover:border-clay-300',
                  )}
                  aria-label={`选择 ${avatar}`}
                >
                  {avatar}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div>
          <label className="label" htmlFor="baby-name">
            名字 / 小名
          </label>
          <input
            id="baby-name"
            className="field"
            value={form.name}
            onChange={(event) => update('name', event.target.value)}
            placeholder="比如：Ellie"
            maxLength={30}
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label" htmlFor="baby-birthday">
              生日
            </label>
            <input
              id="baby-birthday"
              type="date"
              className="field"
              value={form.birthday}
              max={todayISO()}
              onChange={(event) => update('birthday', event.target.value)}
            />
          </div>
          <div>
            <span className="label">性别</span>
            <div className="flex gap-1.5">
              {(['girl', 'boy', 'other'] as const).map((gender) => (
                <button
                  key={gender}
                  type="button"
                  onClick={() => update('gender', gender)}
                  className={cn(
                    'h-[42px] flex-1 rounded-2xl border text-xs font-medium transition',
                    form.gender === gender
                      ? 'border-ink-900 bg-ink-900 text-cream-50'
                      : 'border-ink-900/10 bg-white/60 text-ink-500 hover:border-clay-300',
                  )}
                >
                  {GENDER_LABEL[gender]}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label" htmlFor="baby-height">
              身高（cm）
            </label>
            <input
              id="baby-height"
              type="number"
              min="1"
              max="200"
              step="0.1"
              className="field"
              value={form.heightCm}
              onChange={(event) => update('heightCm', event.target.value)}
              placeholder="90.5"
            />
          </div>
          <div>
            <label className="label" htmlFor="baby-weight">
              体重（kg）
            </label>
            <input
              id="baby-weight"
              type="number"
              min="1"
              max="100"
              step="0.1"
              className="field"
              value={form.weightKg}
              onChange={(event) => update('weightKg', event.target.value)}
              placeholder="12.8"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label" htmlFor="baby-head">头围（cm）</label>
            <input id="baby-head" type="number" min="1" max="100" step="0.1" className="field" value={form.headCircumferenceCm} onChange={(event) => update('headCircumferenceCm', event.target.value)} placeholder="46.5" />
          </div>
          <div>
            <label className="label" htmlFor="baby-shoe-size">鞋码</label>
            <input id="baby-shoe-size" className="field" value={form.shoeSize} onChange={(event) => update('shoeSize', event.target.value)} placeholder="比如 23 / 14 cm" maxLength={20} />
          </div>
        </div>

        <div>
          <label className="label" htmlFor="baby-clothing-size">当前衣服穿身尺码</label>
          <input id="baby-clothing-size" className="field" value={form.clothingSize} onChange={(event) => update('clothingSize', event.target.value)} placeholder="比如 90 码" maxLength={30} />
        </div>

        <div>
          <span className="label">体感偏好</span>
          <div className="grid grid-cols-3 gap-2">
            {['怕冷', '怕热', '正常'].map((value) => (
              <button key={value} type="button" onClick={() => update('temperaturePreference', value)} className={cn('h-10 rounded-xl border text-xs font-medium transition', form.temperaturePreference === value ? 'border-clay-400 bg-clay-100 text-ink-800' : 'border-ink-900/10 bg-white/60 text-ink-500 hover:border-clay-300')}>{value}</button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label" htmlFor="baby-style">风格偏好</label>
            <input id="baby-style" className="field" value={form.stylePreference} onChange={(event) => update('stylePreference', event.target.value)} placeholder="颜色、图案、裙装/裤装" maxLength={100} />
          </div>
          <div>
            <label className="label" htmlFor="baby-material">材质敏感 / 过敏</label>
            <input id="baby-material" className="field" value={form.materialSensitivity} onChange={(event) => update('materialSensitivity', event.target.value)} placeholder="比如羊毛、乳胶" maxLength={100} />
          </div>
        </div>

        <div>
          <label className="label" htmlFor="baby-notes">小备注</label>
          <textarea
            id="baby-notes"
            className="field min-h-[76px] resize-none"
            value={form.notes}
            onChange={(event) => update('notes', event.target.value)}
            placeholder="比如：怕热、喜欢蓝色、出门一定要戴帽子。"
            maxLength={200}
          />
        </div>

        {error && (
          <p className="rounded-2xl bg-rose-100 px-4 py-2.5 text-xs font-medium text-clay-600">{error}</p>
        )}
      </div>
    </Modal>
  );
}
