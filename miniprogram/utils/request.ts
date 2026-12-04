export const API_BASE = 'https://REPLACE_WITH_API_HOST';

export interface User { id: string; name: string; email: string; }
export interface CommunityPost { id: string; authorId: string; authorName: string; postType: 'outfit' | 'growth'; title: string; body: string; imageUrl: string; outfitId?: string; babyId?: string; likesCount: number; liked: boolean; isMine: boolean; createdAt: string; }
export interface Family { id: string; name: string; role: 'owner' | 'editor' | 'viewer'; createdAt?: string; }
export interface AuthPayload { user: User; family: Family; }
export interface FamilyMember { userId: string; email: string; name: string; avatar: string; role: Family['role']; joinedAt: string; }
export interface Invite { id: string; familyId: string; code: string; role: 'editor' | 'viewer'; expiresAt: string; maxUses: number; usedCount: number; }
export interface OperationLog { id: string; actorId: string; actorName: string; action: string; targetType: string; targetId: string; targetName: string; detail: Record<string, unknown>; createdAt: string; }
export interface Baby { id: string; profileType?: 'adult' | 'child'; name: string; birthday: string | null; gender: string; avatar: string; heightCm: number | null; weightKg: number | null; headCircumferenceCm?: number | null; shoeSize?: string; clothingSize?: string; temperaturePreference?: string; stylePreference?: string; materialSensitivity?: string; notes?: string; garmentCount: number; }
export interface Garment { id: string; babyId: string; name: string; category: string; color: string; brand?: string; size: string; season: string; material?: string; pattern?: string; fit?: string; warmth: number; status: string; imageUrl: string; notes?: string; favorite: boolean; lastWornOn?: string | null; createdAt?: string; updatedAt?: string; }
export interface Outfit { id: string; babyId: string; title: string; wornOn: string; occasion: string; weather: string; temperature: number; notes: string; source: string; items: Garment[]; }
export interface Suggestion { title: string; summary: string; season: string; occasion: string; weather: string; temperature: number; warmth: number; items: Garment[]; tips: string[]; }
export interface WeatherCurrent { location: string; weather: string; temperature: number; feelsLike: number; humidity: number; windSpeed: number; uvIndex: number; source: string; }
export interface WeatherLocation { id: number; name: string; latitude: number; longitude: number; country: string; admin1?: string; }
export interface SizeReminder { garmentId: string; name: string; size: string; level: 'tooSmall' | 'nearLimit'; reason: string; }
export interface WardrobeCapacity { usedSlots: number; freeSlots: number; purchasedSlots: number; totalSlots: number; nextSlotPrice: number; }
export interface YuanbaoAccount { balance: number; updatedAt: string; }
export interface VideoRewardStatus { rewardAmount: number; dailyLimit: number; claimedToday: number; available: boolean; development: boolean; }

export function request<T>(path: string, method: 'GET' | 'POST' | 'PUT' | 'DELETE' = 'GET', data?: unknown): Promise<T> {
  const token = wx.getStorageSync('sessionToken') as string;
  return new Promise((resolve, reject) => wx.request({ url: `${API_BASE}${path}`, method, data: data as WechatMiniprogram.IAnyObject, header: { 'content-type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) }, success(response) { if (response.statusCode >= 200 && response.statusCode < 300) resolve(response.data as T); else reject(new Error((response.data as { error?: string })?.error || `请求失败 (${response.statusCode})`)); }, fail(error) { reject(new Error(error.errMsg || '网络连接失败')); } }));
}

function authRequest(path: string, data: Record<string, string>): Promise<AuthPayload> {
  return new Promise((resolve, reject) => wx.request({ url: `${API_BASE}${path}`, method: 'POST', data, header: { 'content-type': 'application/json' }, success(response) { if (response.statusCode >= 200 && response.statusCode < 300) { const token = response.header['X-Session-Token'] || response.header['x-session-token']; if (token) wx.setStorageSync('sessionToken', token); resolve(response.data as AuthPayload); } else reject(new Error((response.data as { error?: string })?.error || '请求失败')); }, fail() { reject(new Error('网络连接失败')); } }));
}

export const api = {
  wechatLogin: (code: string) => authRequest('/api/auth/wechat/login', { code }),
  login: (email: string, password: string) => authRequest('/api/auth/login', { email, password }),
  register: (email: string, password: string, name: string, inviteCode = '') => authRequest('/api/auth/register', { email, password, name, inviteCode }),
  forgotPassword: (email: string) => request<{ message: string }>('/api/auth/password/forgot', 'POST', { email }),
  resetPassword: (token: string, password: string) => request<{ message: string }>('/api/auth/password/reset', 'POST', { token, password }),
  changePassword: (currentPassword: string, newPassword: string) => request<{ message: string }>('/api/auth/password/change', 'POST', { currentPassword, newPassword }),

  family: () => request<{ family: Family; members: FamilyMember[]; invites: Invite[] }>('/api/family'),
  familyLogs: (limit = 30) => request<OperationLog[]>(`/api/family/logs?limit=${limit}`),
  createInvite: (role: 'editor' | 'viewer') => request<Invite>('/api/family/invites', 'POST', { role }),
  updateMemberRole: (userId: string, role: 'editor' | 'viewer') => request<void>(`/api/family/members/${userId}`, 'PATCH', { role }),
  removeMember: (userId: string) => request<void>(`/api/family/members/${userId}`, 'DELETE'),
  wardrobeCapacity: () => request<WardrobeCapacity>('/api/wardrobe/capacity'),
  expandWardrobe: (slots: number) => request<{ capacity: WardrobeCapacity; cost: number }>('/api/wardrobe/capacity/expand', 'POST', { slots }),
  yuanbao: () => request<YuanbaoAccount>('/api/yuanbao/account'),
  yuanbaoLedger: () => request<YuanbaoLedgerEntry[]>('/api/yuanbao/ledger'),
  videoRewardStatus: () => request<VideoRewardStatus>('/api/yuanbao/video-reward/status'),
  claimVideoReward: (referenceId: string, mode: 'development' | 'wechat_rewarded_video' = 'development') => request<{ account: YuanbaoAccount; credited: boolean }>('/api/yuanbao/video-reward/claim', 'POST', { referenceId, mode }),
  babies: () => request<Baby[]>('/api/babies/'),
  createBaby: (data: Record<string, unknown>) => request<Baby>('/api/babies/', 'POST', data),
  updateBaby: (id: string, data: Record<string, unknown>) => request<Baby>(`/api/babies/${id}`, 'PUT', data),
  growth: (id: string) => request<{ measurements: Array<{ id: string; measuredOn: string; heightCm: number; weightKg: number | null }>; recommendation: { size: string; range: string; message: string; heightCm?: number | null } }>(`/api/babies/${id}/growth`),
  sizeReminders: (id: string) => request<SizeReminder[]>(`/api/babies/${id}/size-reminders`),
  saveGrowth: (id: string, data: Record<string, unknown>) => request(`/api/babies/${id}/growth`, 'POST', data),
  garments: (babyId: string) => request<Garment[]>(`/api/garments/?baby_id=${encodeURIComponent(babyId)}`),
  createGarment: (data: Record<string, unknown>) => request<Garment>('/api/garments/', 'POST', data),
  updateGarment: (id: string, data: Record<string, unknown>) => request<Garment>(`/api/garments/${id}`, 'PUT', data),
  removeGarment: (id: string) => request<void>(`/api/garments/${id}`, 'DELETE'),
  recognize: (imageUrl: string) => request<{ category: string; color: string; pattern: string; fit: string }>('/api/garments/recognize', 'POST', { imageUrl }),
  outfits: (babyId: string) => request<Outfit[]>(`/api/outfits/?baby_id=${encodeURIComponent(babyId)}&limit=50`),
  communityPosts: () => request<CommunityPost[]>('/api/community/posts'),
  myCommunityPosts: () => request<CommunityPost[]>('/api/community/my'),
  createCommunityPost: (data: Record<string, unknown>) => request<CommunityPost>('/api/community/posts', 'POST', data),
  removeCommunityPost: (id: string) => request<void>(`/api/community/posts/${id}`, 'DELETE'),
  likeCommunityPost: (id: string) => request<CommunityPost>(`/api/community/posts/${id}/like`, 'POST'),
  reportCommunityPost: (id: string, reason: string) => request<void>(`/api/community/posts/${id}/report`, 'POST', { reason }),
  saveOutfit: (data: Record<string, unknown>) => request<Outfit>('/api/outfits/', 'POST', data),
  removeOutfit: (id: string) => request<void>(`/api/outfits/${id}`, 'DELETE'),
  updateOutfit: (id: string, data: Record<string, unknown>) => request<Outfit>(`/api/outfits/${id}`, 'PUT', data),
  suggest: (babyId: string, occasion: string, weather: string, temperature: number, exclude: string[] = []) => request<Suggestion>(`/api/suggest?baby_id=${encodeURIComponent(babyId)}&date=${new Date().toISOString().slice(0, 10)}&occasion=${encodeURIComponent(occasion)}&weather=${encodeURIComponent(weather)}&temperature=${temperature}&exclude=${encodeURIComponent(exclude.join(','))}&refresh=${Date.now()}`),
  weather: {
    current: (latitude: number, longitude: number, location?: string) => request<WeatherCurrent>(`/api/weather/current?latitude=${latitude}&longitude=${longitude}${location ? `&location=${encodeURIComponent(location)}` : ''}`),
    search: (name: string) => request<WeatherLocation[]>(`/api/weather/search?q=${encodeURIComponent(name)}`),
  },
};

export function uploadImage(filePath: string): Promise<string> { const token = wx.getStorageSync('sessionToken') as string; return new Promise((resolve, reject) => wx.uploadFile({ url: `${API_BASE}/api/uploads`, filePath, name: 'file', header: token ? { Authorization: `Bearer ${token}` } : {}, success(response) { if (response.statusCode >= 200 && response.statusCode < 300) { try { resolve((JSON.parse(response.data) as { url: string }).url); } catch { reject(new Error('图片响应格式不正确')); } } else reject(new Error('图片上传失败')); }, fail() { reject(new Error('图片上传失败')); } })); }
export function imageUrl(path: string): string { if (!path) return ''; return path.startsWith('http') ? path : `${API_BASE}${path}`; }
