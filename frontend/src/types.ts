export type FamilyRole = 'owner' | 'editor' | 'viewer';

export interface User {
  id: string;
  email: string;
  name: string;
  avatar: string;
  isPlatformAdmin: boolean;
  createdAt: string;
}

export interface Family {
  id: string;
  name: string;
  role: FamilyRole;
  createdAt: string;
}

export interface FamilyMember {
  userId: string;
  email: string;
  name: string;
  avatar: string;
  role: FamilyRole;
  joinedAt: string;
}

export interface Invite {
  id: string;
  familyId: string;
  code: string;
  role: Exclude<FamilyRole, 'owner'>;
  expiresAt: string;
  maxUses: number;
  usedCount: number;
}

export interface AuthPayload {
  user: User;
  family: Family;
}

export interface OperationLog {
  id: string;
  actorId: string;
  actorName: string;
  action: string;
  targetType: string;
  targetId: string;
  targetName: string;
  detail: Record<string, unknown>;
  createdAt: string;
}

export interface AdminOverview { users: number; families: number; babies: number; garments: number; outfits: number; openReports: number; activeUsers30d: number; recommendationClicks30d: number; outfitRecords30d: number; }
export interface AdminReport { id: string; targetType: string; targetId: string | null; reason: string; status: 'open' | 'reviewing' | 'resolved' | 'dismissed'; createdAt: string; }
export interface Experiment { id: string; name: string; key: string; description: string; status: 'draft' | 'running' | 'paused' | 'completed'; variants: Array<{ key: string; weight: number }>; createdAt: string; updatedAt: string; }

export interface PlatformSettings {
  smtpHost: string;
  smtpPort: number;
  smtpUsername: string;
  smtpPasswordConfigured: boolean;
  smtpSecure: boolean;
  fromEmail: string;
  fromName: string;
  updatedAt: string;
}

export interface PlatformSettingsInput {
  smtpHost: string;
  smtpPort: number;
  smtpUsername: string;
  smtpPassword: string;
  smtpSecure: boolean;
  fromEmail: string;
  fromName: string;
}

export interface Baby {
  id: string;
  profileType: 'adult' | 'child';
  name: string;
  birthday: string | null;
  gender: 'girl' | 'boy' | 'female' | 'male' | 'other';
  avatar: string;
  heightCm: number | null;
  weightKg: number | null;
  headCircumferenceCm: number | null;
  shoeSize: string;
  clothingSize: string;
  temperaturePreference: string;
  stylePreference: string;
  materialSensitivity: string;
  notes: string;
  garmentCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface SizeReminder {
  garmentId: string;
  name: string;
  size: string;
  status: GarmentStatus;
  level: 'soon' | 'tooSmall';
  message: string;
}

export interface WardrobeCapacity {
  usedSlots: number;
  freeSlots: number;
  purchasedSlots: number;
  totalSlots: number;
  nextSlotPrice: number;
}
export interface YuanbaoAccount {
  balance: number;
  updatedAt: string;
}

export interface YuanbaoLedgerEntry {
  id: string;
  amount: number;
  direction: 'earn' | 'spend';
  source: string;
  referenceId: string;
  balanceAfter: number;
  description: string;
  createdAt: string;
}
export interface GrowthMeasurementInput {
  measuredOn: string;
  heightCm: number;
  weightKg: number | null;
}

export interface GrowthMeasurement {
  id: string;
  measuredOn: string;
  heightCm: number;
  weightKg: number | null;
}

export interface SizeRecommendation {
  size: string;
  range: string;
  message: string;
  heightCm: number | null;
}

export interface GrowthResponse {
  measurements: GrowthMeasurement[];
  recommendation: SizeRecommendation;
}

export interface BabyInput {
  profileType?: 'adult' | 'child';
  name: string;
  birthday: string;
  gender: 'girl' | 'boy' | 'female' | 'male' | 'other';
  avatar: string;
  heightCm: number | null;
  weightKg: number | null;
  headCircumferenceCm: number | null;
  shoeSize: string;
  clothingSize: string;
  temperaturePreference: string;
  stylePreference: string;
  materialSensitivity: string;
  notes: string;
}

export type Category = '上装' | '下装' | '连衣裙' | '连体衣' | '外套' | '睡衣' | '鞋袜' | '配饰';
export type Season = '春' | '夏' | '秋' | '冬' | '四季';
export type GarmentStatus = 'in_closet' | 'laundry' | 'retired';
export type Occasion = '居家' | '外出' | '睡觉' | '运动' | '聚会';
export type Weather = '晴' | '多云' | '雨' | '雪';

export interface GarmentRecognition {
  imageUrl: string;
  category: string;
  color: string;
  pattern: string;
  fit: string;
  confidence: number;
  message: string;
}

export interface Garment {
  id: string;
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
  lastWornOn: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface GarmentInput {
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

export interface Outfit {
  id: string;
  babyId: string;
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
  babyId: string;
  wornOn: string;
  title: string;
  occasion: Occasion;
  weather: Weather;
  temperature: number;
  notes: string;
  source: 'manual' | 'recommended';
  itemIds: string[];
}

export interface WeatherCurrent {
  location: string;
  weather: Weather;
  temperature: number;
  feelsLike: number;
  humidity: number;
  windSpeed: number;
  observedAt: string;
  source: string;
}

export interface WeatherLocation {
  id: number;
  name: string;
  admin1: string;
  country: string;
  latitude: number;
  longitude: number;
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
