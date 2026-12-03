import type {
  AdminOverview,
  AdminReport,
  Experiment,
  AuthPayload,
  Baby,
  BabyInput,
  Family,
  FamilyMember,
  Garment,
  GarmentInput,
  GarmentRecognition,
  GrowthMeasurement,
  GrowthMeasurementInput,
  GrowthResponse,
  Invite,
  OperationLog,
  Outfit,
  OutfitInput,
  PlatformSettings,
  PlatformSettingsInput,
  Suggestion,
  SizeReminder,
  Stats,
  WeatherCurrent,
  WeatherLocation,
  WardrobeCapacity,
  YuanbaoAccount,
  YuanbaoLedgerEntry,
} from './types';

const API_BASE = import.meta.env.VITE_API_BASE ?? '';

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    credentials: 'include',
    headers: {
      ...(options?.body instanceof FormData ? {} : { 'Content-Type': 'application/json' }),
      ...options?.headers,
    },
  });

  if (!response.ok) {
    let message = `请求失败（${response.status}）`;
    try {
      const body = (await response.json()) as { error?: string };
      if (body.error) message = body.error;
    } catch {
      // keep the status message
    }
    throw new Error(message);
  }

  if (response.status === 204) return undefined as T;
  return (await response.json()) as T;
}

function query(params: Record<string, string | number | boolean | undefined | null>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== '') search.set(key, String(value));
  }
  const raw = search.toString();
  return raw ? `?${raw}` : '';
}

export const api = {
  auth: {
    session: () => request<{ user: AuthPayload['user'] | null; family: AuthPayload['family'] | null }>('/api/auth/session'),
    me: () => request<AuthPayload>('/api/auth/me'),
    register: (input: { email: string; password: string; name: string; inviteCode?: string }) =>
      request<AuthPayload>('/api/auth/register', { method: 'POST', body: JSON.stringify(input) }),
    login: (input: { email: string; password: string }) =>
      request<AuthPayload>('/api/auth/login', { method: 'POST', body: JSON.stringify(input) }),
    logout: () => request<void>('/api/auth/logout', { method: 'POST' }),
    forgotPassword: (email: string) =>
      request<{ message: string }>('/api/auth/password/forgot', {
        method: 'POST',
        body: JSON.stringify({ email }),
      }),
    resetPassword: (token: string, password: string) =>
      request<{ message: string }>('/api/auth/password/reset', {
        method: 'POST',
        body: JSON.stringify({ token, password }),
      }),
  },
  admin: {
    trackEvent: (eventName: string, properties: Record<string, unknown> = {}) => request<void>('/api/events', { method: 'POST', body: JSON.stringify({ eventName, properties }) }),
    getOverview: () => request<AdminOverview>('/api/admin/overview'),
    getReports: () => request<AdminReport[]>('/api/admin/reports'),
    updateReport: (id: string, status: AdminReport['status']) => request<void>(`/api/admin/reports/${id}`, { method: 'PATCH', body: JSON.stringify({ status }) }),
    getExperiments: () => request<Experiment[]>('/api/admin/experiments'),
    createExperiment: (input: Pick<Experiment, 'name' | 'key' | 'description'>) => request<Experiment>('/api/admin/experiments', { method: 'POST', body: JSON.stringify({ ...input, status: 'draft' }) }),
    updateExperiment: (item: Experiment) => request<void>(`/api/admin/experiments/${item.id}`, { method: 'PATCH', body: JSON.stringify(item) }),
    getSettings: () => request<PlatformSettings>('/api/admin/settings'),
    updateSettings: (input: PlatformSettingsInput) =>
      request<PlatformSettings>('/api/admin/settings', {
        method: 'PUT',
        body: JSON.stringify(input),
      }),
  },
  family: {
    get: () => request<{ family: Family; members: FamilyMember[]; invites: Invite[] }>('/api/family'),
    logs: (limit = 30, offset = 0) =>
      request<OperationLog[]>(`/api/family/logs${query({ limit, offset })}`),
    createInvite: (role: 'editor' | 'viewer') =>
      request<Invite>('/api/family/invites', { method: 'POST', body: JSON.stringify({ role }) }),
    updateMemberRole: (userId: string, role: 'editor' | 'viewer') =>
      request<void>(`/api/family/members/${userId}`, { method: 'PATCH', body: JSON.stringify({ role }) }),
    removeMember: (userId: string) =>
      request<void>(`/api/family/members/${userId}`, { method: 'DELETE' }),
  },
  babies: {
    list: () => request<Baby[]>('/api/babies'),
    create: (input: BabyInput) => request<Baby>('/api/babies', { method: 'POST', body: JSON.stringify(input) }),
    sizeReminders: (id: string) => request<SizeReminder[]>(`/api/babies/${id}/size-reminders`),
    growth: (id: string) => request<GrowthResponse>(`/api/babies/${id}/growth`),
    saveGrowth: (id: string, input: GrowthMeasurementInput) =>
      request<GrowthMeasurement>(`/api/babies/${id}/growth`, { method: 'POST', body: JSON.stringify(input) }),
    update: (id: string, input: BabyInput) =>
      request<Baby>(`/api/babies/${id}`, { method: 'PUT', body: JSON.stringify(input) }),
    remove: (id: string) => request<void>(`/api/babies/${id}`, { method: 'DELETE' }),
  },
  garments: {
    list: (params: {
      babyId?: string;
      category?: string;
      season?: string;
      status?: string;
      q?: string;
      favorite?: boolean;
    }) =>
      request<Garment[]>(
        `/api/garments${query({
          baby_id: params.babyId,
          category: params.category,
          season: params.season,
          status: params.status,
          q: params.q,
          favorite: params.favorite ? 1 : undefined,
        })}`,
      ),
    create: (input: GarmentInput) =>
      request<Garment>('/api/garments', { method: 'POST', body: JSON.stringify(input) }),
    update: (id: string, input: GarmentInput) =>
      request<Garment>(`/api/garments/${id}`, { method: 'PUT', body: JSON.stringify(input) }),
    recognize: (imageUrl: string) =>
      request<GarmentRecognition>('/api/garments/recognize', { method: 'POST', body: JSON.stringify({ imageUrl }) }),
    remove: (id: string) => request<void>(`/api/garments/${id}`, { method: 'DELETE' }),
  },
  outfits: {
    list: (params: { babyId?: string; from?: string; to?: string; limit?: number }) =>
      request<Outfit[]>(
        `/api/outfits${query({
          baby_id: params.babyId,
          from: params.from,
          to: params.to,
          limit: params.limit,
        })}`,
      ),
    create: (input: OutfitInput) =>
      request<Outfit>('/api/outfits', { method: 'POST', body: JSON.stringify(input) }),
    remove: (id: string) => request<void>(`/api/outfits/${id}`, { method: 'DELETE' }),
  },
  weather: {
    current: (latitude: number, longitude: number, location?: string) =>
      request<WeatherCurrent>(`/api/weather/current${query({ latitude, longitude, location })}`),
    search: (name: string) =>
      request<WeatherLocation[]>(`/api/weather/search${query({ q: name })}`),
  },
  wardrobe: {
    capacity: () => request<WardrobeCapacity>('/api/wardrobe/capacity'),
    expand: (slots: number) => request<{ capacity: WardrobeCapacity; cost: number }>('/api/wardrobe/capacity/expand', { method: 'POST', body: JSON.stringify({ slots }) }),
  },
  yuanbao: {
    account: () => request<YuanbaoAccount>('/api/yuanbao/account'),
    ledger: () => request<YuanbaoLedgerEntry[]>('/api/yuanbao/ledger'),
  },
  suggest: (params: {
    babyId?: string;
    date?: string;
    occasion?: string;
    weather?: string;
    temperature?: number;
    exclude?: string[];
    refresh?: number;
  }) =>
    request<Suggestion>(
      `/api/suggest${query({
        baby_id: params.babyId,
        date: params.date,
        occasion: params.occasion,
        weather: params.weather,
        temperature: params.temperature,
        exclude: params.exclude?.join(','),
        refresh: params.refresh,
      })}`,
    ),
  stats: (babyId?: string) => request<Stats>(`/api/stats${query({ baby_id: babyId })}`),
  upload: async (file: File) => {
    const body = new FormData();
    body.append('file', file);
    return request<{ url: string; name: string }>('/api/uploads', { method: 'POST', body });
  },
};
