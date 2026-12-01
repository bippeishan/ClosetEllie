export interface Baby {
  id: string;
  name: string;
  birthday: string | null;
  gender: 'girl' | 'boy' | 'other';
  avatar: string;
  heightCm: number | null;
  weightKg: number | null;
  notes: string;
  garmentCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface BabyInput {
  name: string;
  birthday: string;
  gender: 'girl' | 'boy' | 'other';
  avatar: string;
  heightCm: number | null;
  weightKg: number | null;
  notes: string;
}

export type Category = '上装' | '下装' | '连衣裙' | '连体衣' | '外套' | '睡衣' | '鞋袜' | '配饰';
export type Season = '春' | '夏' | '秋' | '冬' | '四季';
export type GarmentStatus = 'in_closet' | 'laundry' | 'retired';
export type Occasion = '居家' | '外出' | '睡觉' | '运动' | '聚会';
export type Weather = '晴' | '多云' | '雨' | '雪';

export interface Garment {
  id: string;
  babyId: string | null;
  name: string;
  category: Category;
  color: string;
  brand: string;
  size: string;
  season: Season;
  material: string;
  warmth: number;
  status: GarmentStatus;
  imageUrl: string;
  notes: string;
  favorite: boolean;
  lastWornOn: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface GarmentInput {
  babyId: string | null;
  name: string;
  category: Category;
  color: string;
  brand: string;
  size: string;
  season: Season;
  material: string;
  warmth: number;
  status: GarmentStatus;
  imageUrl: string;
  notes: string;
  favorite: boolean;
}

export interface Outfit {
  id: string;
  babyId: string | null;
  wornOn: string;
  title: string;
  occasion: Occasion;
  weather: Weather;
  temperature: number;
  notes: string;
  source: 'manual' | 'recommended';
  items: Garment[];
  createdAt: string;
  updatedAt: string;
}

export interface OutfitInput {
  babyId: string | null;
  wornOn: string;
  title: string;
  occasion: Occasion;
  weather: Weather;
  temperature: number;
  notes: string;
  source: 'manual' | 'recommended';
  itemIds: string[];
}

export interface Suggestion {
  title: string;
  summary: string;
  season: Season;
  occasion: Occasion;
  weather: Weather;
  temperature: number;
  warmth: number;
  items: Garment[];
  tips: string[];
}

export interface Stats {
  total: number;
  inCloset: number;
  laundry: number;
  favorites: number;
  outfits30d: number;
  byCategory: { category: Category; count: number }[];
}

export const CATEGORIES: Category[] = ['上装', '下装', '连衣裙', '连体衣', '外套', '睡衣', '鞋袜', '配饰'];
export const SEASONS: Season[] = ['春', '夏', '秋', '冬', '四季'];
export const OCCASIONS: Occasion[] = ['居家', '外出', '睡觉', '运动', '聚会'];
export const WEATHERS: Weather[] = ['晴', '多云', '雨', '雪'];
export const AVATARS = ['🐘', '🐰', '🐻', '🐼', '🦊', '🐨', '🐯', '🦄', '🐳', '🌷'];

export const STATUS_META: Record<GarmentStatus, { label: string; dot: string; chip: string }> = {
  in_closet: { label: '在衣橱', dot: 'bg-sage-500', chip: 'bg-sage-100 text-sage-700' },
  laundry: { label: '待洗', dot: 'bg-butter-400', chip: 'bg-butter-100 text-amber-700' },
  retired: { label: '已退役', dot: 'bg-ink-300', chip: 'bg-cream-100 text-ink-500' },
};

export const CATEGORY_META: Record<Category, { emoji: string; tint: string }> = {
  上装: { emoji: '👕', tint: 'from-sky-100 to-sky-200' },
  下装: { emoji: '👖', tint: 'from-sky-100 to-cream-200' },
  连衣裙: { emoji: '👗', tint: 'from-rose-100 to-rose-200' },
  连体衣: { emoji: '🩱', tint: 'from-butter-100 to-butter-200' },
  外套: { emoji: '🧥', tint: 'from-cream-200 to-clay-200' },
  睡衣: { emoji: '🌙', tint: 'from-indigo-50 to-sky-100' },
  鞋袜: { emoji: '🧦', tint: 'from-sage-100 to-sage-200' },
  配饰: { emoji: '🎀', tint: 'from-rose-100 to-butter-100' },
};

export const OCCASION_META: Record<Occasion, { emoji: string; text: string }> = {
  居家: { emoji: '🛋️', text: '宅家慢慢玩' },
  外出: { emoji: '🌿', text: '出门走走' },
  睡觉: { emoji: '🌙', text: '晚安时间' },
  运动: { emoji: '⚽', text: '放电时刻' },
  聚会: { emoji: '🎈', text: '见小朋友' },
};

export const WEATHER_META: Record<Weather, { emoji: string; label: string }> = {
  晴: { emoji: '☀️', label: '晴天' },
  多云: { emoji: '⛅', label: '多云' },
  雨: { emoji: '🌧️', label: '下雨' },
  雪: { emoji: '❄️', label: '下雪' },
};

export const GENDER_LABEL: Record<Baby['gender'], string> = {
  girl: '女宝宝',
  boy: '男宝宝',
  other: '宝宝',
};
