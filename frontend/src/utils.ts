import type { Category } from './types';

export function cn(...classes: (string | false | null | undefined)[]): string {
  return classes.filter(Boolean).join(' ');
}

export function todayISO(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function parseISODate(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, (m ?? 1) - 1, d ?? 1);
}

const WEEKDAYS = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];

export function formatDateCN(iso: string): string {
  const d = parseISODate(iso);
  return `${d.getMonth() + 1}月${d.getDate()}日 · ${WEEKDAYS[d.getDay()]}`;
}

export function relativeTime(iso: string): string {
  const then = new Date(iso).getTime();
  if (Number.isNaN(then)) return '';
  const diff = Date.now() - then;
  if (diff < 60_000) return '刚刚';
  const minutes = Math.floor(diff / 60_000);
  if (minutes < 60) return `${minutes} 分钟前`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} 小时前`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days} 天前`;
  return formatDateShort(iso.slice(0, 10));
}

export function formatDateShort(iso: string): string {
  const d = parseISODate(iso);
  return `${d.getMonth() + 1}月${d.getDate()}日`;
}

export function daysAgoText(iso: string | null): string {
  if (!iso) return '还没穿过';
  const today = parseISODate(todayISO()).getTime();
  const target = parseISODate(iso).getTime();
  const days = Math.round((today - target) / 86400000);
  if (days <= 0) return '今天穿过';
  if (days === 1) return '昨天穿过';
  if (days < 7) return `${days} 天前穿过`;
  if (days < 30) return `${Math.floor(days / 7)} 周前穿过`;
  return `${Math.floor(days / 30)} 个月前穿过`;
}

export function ageText(birthday: string | null): string {
  if (!birthday) return '生日还没填';
  const birth = parseISODate(birthday);
  const now = new Date();
  let months = (now.getFullYear() - birth.getFullYear()) * 12 + (now.getMonth() - birth.getMonth());
  if (now.getDate() < birth.getDate()) months -= 1;
  if (months < 0) return '还没出生';
  const years = Math.floor(months / 12);
  const rest = months % 12;
  if (years === 0) return `${rest} 个月`;
  if (rest === 0) return `${years} 岁`;
  return `${years} 岁 ${rest} 个月`;
}

const COLOR_MAP: { keys: string[]; from: string; to: string }[] = [
  { keys: ['奶油', '奶白', '云白', '白色', '米白'], from: '#fbf6ec', to: '#eadfcd' },
  { keys: ['雾霾蓝', '蓝'], from: '#dbe8ef', to: '#a9c4d6' },
  { keys: ['鹅黄', '奶黄', '黄'], from: '#fdf3d3', to: '#f0d489' },
  { keys: ['燕麦', '杏'], from: '#f3e6d5', to: '#dbc3a7' },
  { keys: ['焦糖', '咖', '栗', '棕'], from: '#d8a87f', to: '#a76b47' },
  { keys: ['卡其'], from: '#e5d6bd', to: '#c2a982' },
  { keys: ['薄荷', '绿'], from: '#e4f0e6', to: '#b3d2bb' },
  { keys: ['碎花', '彩'], from: '#fbe4e2', to: '#e9b3ad' },
  { keys: ['砖红', '红'], from: '#efd2cd', to: '#c2766a' },
  { keys: ['灰'], from: '#ececeb', to: '#c9c9c5' },
];

const CATEGORY_FALLBACK: Record<Category, [string, string]> = {
  上装: ['#eef5f8', '#dce8ef'],
  下装: ['#f9f3ea', '#e2d3bd'],
  连衣裙: ['#fbeeec', '#f3dcd8'],
  连体衣: ['#fdf6e6', '#f7e8c2'],
  外套: ['#f9f3ea', '#f0d9cc'],
  睡衣: ['#eef5f8', '#dce8ef'],
  鞋袜: ['#eef4ee', '#dbe7dc'],
  配饰: ['#fbeeec', '#f7e8c2'],
};

export function colorGradient(color: string, category: Category): string {
  if (!color.trim()) {
    const [from, to] = CATEGORY_FALLBACK[category];
    return `linear-gradient(145deg, ${from} 0%, ${to} 100%)`;
  }
  const match = COLOR_MAP.find((entry) => entry.keys.some((key) => color.includes(key)));
  if (match) {
    return `linear-gradient(145deg, ${match.from} 0%, ${match.to} 100%)`;
  }
  const seed = [...color].reduce((sum, ch) => sum + ch.charCodeAt(0), 0);
  const hue = seed % 360;
  return `linear-gradient(145deg, hsl(${hue} 55% 94%) 0%, hsl(${hue} 38% 78%) 100%)`;
}

export function warmthLabel(level: number): string {
  return ['', '轻薄', '清爽', '适中', '保暖', '厚实'][Math.max(1, Math.min(5, level))];
}

export function greeting(name?: string): string {
  const hour = new Date().getHours();
  const who = name ? `${name}，` : '';
  if (hour < 6) return `${who}夜里好`;
  if (hour < 11) return `${who}早上好`;
  if (hour < 14) return `${who}中午好`;
  if (hour < 18) return `${who}下午好`;
  return `${who}晚上好`;
}

export function errorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  return '出了点小问题，请稍后再试';
}
