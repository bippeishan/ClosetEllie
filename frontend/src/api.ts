import type {
  Baby,
  BabyInput,
  Garment,
  GarmentInput,
  Outfit,
  OutfitInput,
  Suggestion,
  Stats,
} from './types';

const API_BASE = import.meta.env.VITE_API_BASE ?? '';

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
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
  babies: {
    list: () => request<Baby[]>('/api/babies'),
    create: (input: BabyInput) => request<Baby>('/api/babies', { method: 'POST', body: JSON.stringify(input) }),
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
