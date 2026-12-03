import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';
import { useApp } from '../AppContext';
import BabyPicker from '../components/BabyPicker';
import EmptyState from '../components/EmptyState';
import GarmentVisual from '../components/GarmentVisual';
import {
  ArrowRightIcon,
  CheckIcon,
  MinusIcon,
  PlusIcon,
  RefreshIcon,
  SearchIcon,
} from '../components/Icons';
import PageHeader from '../components/PageHeader';
import type { Occasion, Outfit, Stats, Suggestion, Weather, WeatherCurrent, WeatherLocation } from '../types';
import { CATEGORY_META, OCCASION_META, OCCASIONS, WEATHER_META, WEATHERS } from '../types';
import { cn, errorMessage, formatDateCN, formatDateShort, greeting, todayISO } from '../utils';

function temperatureHint(value: number): string {
  if (value >= 29) return '有点热';
  if (value >= 24) return '刚刚好';
  if (value >= 18) return '很舒服';
  if (value >= 12) return '有点凉';
  if (value >= 5) return '需要保暖';
  return '要裹紧一点';
}

function warmthDots(level: number, activeClass = 'bg-clay-500') {
  return (
    <span className="flex gap-1">
      {[1, 2, 3, 4, 5].map((item) => (
        <span
          key={item}
          className={cn('h-1.5 w-3 rounded-full', item <= level ? activeClass : 'bg-cream-300')}
        />
      ))}
    </span>
  );
}

export default function HomePage() {
  const { selectedBabyId, selectedBaby, babies, loadingBabies, notify } = useApp();
  const [occasion, setOccasion] = useState<Occasion>('外出');
  const [weather, setWeather] = useState<Weather>('晴');
  const [temperature, setTemperature] = useState(22);
  const [weatherDetails, setWeatherDetails] = useState<WeatherCurrent | null>(null);
  const [weatherLoading, setWeatherLoading] = useState(false);
  const [cityQuery, setCityQuery] = useState('');
  const [cityResults, setCityResults] = useState<WeatherLocation[]>([]);
  const [citySearching, setCitySearching] = useState(false);
  const [suggestion, setSuggestion] = useState<Suggestion | null>(null);
  const [stats, setStats] = useState<Stats | null>(null);
  const [recentOutfits, setRecentOutfits] = useState<Outfit[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [version, setVersion] = useState(0);
  const [lockedItems, setLockedItems] = useState<Record<string, boolean>>({});
  const [replacingId, setReplacingId] = useState('');
  const [feedback, setFeedback] = useState('');

  const babyId = selectedBabyId || undefined;

  const fetchLocalWeather = useCallback((silent = false) => {
    if (!navigator.geolocation) {
      if (!silent) notify('当前浏览器不支持定位，请手动选择天气和温度', 'info');
      return;
    }
    setWeatherLoading(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        void (async () => {
          try {
            const result = await api.weather.current(position.coords.latitude, position.coords.longitude);
            setWeatherDetails(result);
            setWeather(result.weather);
            setTemperature(result.temperature);
            if (!silent) notify(`${result.location || '当前位置'}天气已更新`);
          } catch (requestError) {
            if (!silent) notify(errorMessage(requestError), 'error');
          } finally {
            setWeatherLoading(false);
          }
        })();
      },
      () => {
        setWeatherLoading(false);
        if (!silent) notify('无法获取当前位置，请手动选择天气和温度', 'info');
      },
      { enableHighAccuracy: false, maximumAge: 10 * 60 * 1000, timeout: 8000 },
    );
  }, [notify]);

  const searchCities = async () => {
    if (cityQuery.trim().length < 2) return;
    setCitySearching(true);
    try {
      setCityResults(await api.weather.search(cityQuery.trim()));
    } catch (requestError) {
      notify(errorMessage(requestError), 'error');
    } finally {
      setCitySearching(false);
    }
  };

  const selectCity = async (city: WeatherLocation) => {
    setWeatherLoading(true);
    setCityResults([]);
    try {
      const location = [city.admin1, city.name].filter(Boolean).join(' · ');
      const result = await api.weather.current(city.latitude, city.longitude, location);
      setWeatherDetails(result);
      setWeather(result.weather);
      setTemperature(result.temperature);
      setCityQuery('');
      notify(`${location}天气已更新`);
    } catch (requestError) {
      notify(errorMessage(requestError), 'error');
    } finally {
      setWeatherLoading(false);
    }
  };

  useEffect(() => {
    fetchLocalWeather(true);
  }, [fetchLocalWeather]);

  useEffect(() => {
    if (loadingBabies) return;
    if (!babyId) {
      setSuggestion(null);
      setLoading(false);
      setError('');
      return;
    }
    let cancelled = false;
    setLoading(true);
    setError('');
    const timer = window.setTimeout(async () => {
      try {
        const result = await api.suggest({
          babyId,
          date: todayISO(),
          occasion,
          weather,
          temperature,
          refresh: 0,
        });
        if (!cancelled) {
          setSuggestion((current) => {
            if (!current || Object.keys(lockedItems).length === 0) return result;
            const locked = current.items.filter((item) => lockedItems[item.id]);
            const merged = [...locked, ...result.items.filter((item) => !lockedItems[item.id] && !locked.some((entry) => entry.category === item.category))];
            return { ...result, items: merged };
          });
        }
      } catch (requestError) {
        if (!cancelled) setError(errorMessage(requestError));
      } finally {
        if (!cancelled) setLoading(false);
      }
    }, 180);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [babyId, occasion, weather, temperature, loadingBabies, lockedItems]);

  useEffect(() => {
    if (loadingBabies) return;
    if (!babyId) {
      setStats(null);
      setRecentOutfits([]);
      return;
    }
    let cancelled = false;
    void (async () => {
      try {
        const [statsResult, outfitsResult] = await Promise.all([
          api.stats(babyId),
          api.outfits.list({ babyId, limit: 3 }),
        ]);
        if (!cancelled) {
          setStats(statsResult);
          setRecentOutfits(outfitsResult);
        }
      } catch (requestError) {
        if (!cancelled) notify(errorMessage(requestError), 'error');
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [babyId, loadingBabies, notify, version]);

  const refreshSuggestion = useCallback(async () => {
    if (!babyId) return;
    setRefreshing(true);
    try {
      const result = await api.suggest({
        babyId,
        date: todayISO(),
        occasion,
        weather,
        temperature,
        exclude: suggestion?.items.map((item) => item.id),
        refresh: Date.now() % 100000,
      });
      setSuggestion(keepLockedItems(result));
    } catch (requestError) {
      notify(errorMessage(requestError), 'error');
    } finally {
      setRefreshing(false);
    }
  }, [babyId, occasion, weather, temperature, suggestion, lockedItems, notify]);

  const saveOutfit = async () => {
    if (!selectedBabyId || !suggestion || suggestion.items.length === 0) return;
    setSaving(true);
    try {
      await api.outfits.create({
        babyId: selectedBabyId,
        wornOn: todayISO(),
        title: suggestion.title,
        occasion,
        weather,
        temperature,
        notes: '',
        source: 'recommended',
        itemIds: suggestion.items.map((item) => item.id),
      });
      notify('今天这套已经记进穿搭日记啦');
      void api.admin.trackEvent('outfit_recorded', { source: suggestion ? 'recommendation' : 'manual' }).catch(() => undefined);
      setVersion((current) => current + 1);
    } catch (requestError) {
      notify(errorMessage(requestError), 'error');
    } finally {
      setSaving(false);
    }
  };

  const keepLockedItems = (next: Suggestion) => {
    if (!suggestion) return next;
    void api.admin.trackEvent('recommendation_clicked', { action: 'refresh' }).catch(() => undefined);
    const locked = suggestion.items.filter((item) => lockedItems[item.id]);
    const merged = [...locked, ...next.items.filter((item) => !lockedItems[item.id] && !locked.some((entry) => entry.category === item.category))];
    return { ...next, items: merged };
  };

  const replaceItem = async (item: Suggestion['items'][number]) => {
    if (!babyId || !suggestion) return;
    setReplacingId(item.id);
    try {
      const garments = await api.garments.list({ babyId, status: 'in_closet' });
      const used = new Set(suggestion.items.map((current) => current.id));
      const candidates = garments.filter((candidate) => candidate.category === item.category && !used.has(candidate.id));
      if (candidates.length === 0) {
        notify('没有其他同类可穿单品可以替换', 'info');
        return;
      }
      const replacement = candidates[Math.floor(Math.random() * candidates.length)];
      setSuggestion((current) => current ? { ...current, items: current.items.map((currentItem) => currentItem.id === item.id ? replacement : currentItem) } : current);
      setLockedItems((current) => ({ ...current, [replacement.id]: true }));
      notify(`已替换为「${replacement.name}」，并锁定这件单品`);
    } catch (requestError) {
      notify(errorMessage(requestError), 'error');
    } finally {
      setReplacingId('');
    }
  };

  const sendFeedback = (value: '喜欢' | '不喜欢' | '太热' | '太冷') => {
    if (babyId) {
      const key = `closetellie-recommend-feedback-${babyId}`;
      const history = JSON.parse(window.localStorage.getItem(key) || '[]') as Array<{ value: string; at: string }>;
      window.localStorage.setItem(key, JSON.stringify([...history.slice(-19), { value, at: new Date().toISOString() }]));
    }
    setFeedback(value);
    void api.admin.trackEvent('recommendation_feedback', { value }).catch(() => undefined);
    if (value === '喜欢' && suggestion) {
      setLockedItems(Object.fromEntries(suggestion.items.map((item) => [item.id, true])));
    }
    if (value === '不喜欢') void refreshSuggestion();
    if (value === '太热') setTemperature((current) => Math.min(38, current + 2));
    if (value === '太冷') setTemperature((current) => Math.max(-10, current - 2));
    notify(value === '太热' || value === '太冷' ? `收到反馈，正在按「${value}」调整推荐` : `收到「${value}」反馈`);
  };

  const changeTemperature = (delta: number) => {
    setTemperature((current) => Math.max(-10, Math.min(38, current + delta)));
  };

  const hasItems = Boolean(suggestion && suggestion.items.length > 0);
  const subtitle = selectedBaby
    ? `衣橱里有 ${selectedBaby.garmentCount} 件衣服，今天想穿去哪里？`
    : '先添加一位宝宝，衣橱会更有条理。';
  const today = todayISO();

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={`${formatDateCN(today)} · TODAY'S OOTD`}
        title="今天穿点什么？"
        description={`${greeting(selectedBaby?.name)}。${subtitle}`}
        actions={
          <Link to="/closet" className="btn-primary">
            <PlusIcon className="h-4 w-4" />
            录入新衣
          </Link>
        }
      />

      <div className="animate-fade-up" style={{ animationDelay: '60ms' }}>
        <BabyPicker />
      </div>

      <section
        className="card animate-fade-up flex flex-wrap items-center gap-x-7 gap-y-4 p-3.5 sm:p-4"
        style={{ animationDelay: '100ms' }}
      >
        <div className="flex min-w-0 items-center gap-1.5 overflow-x-auto no-scrollbar">
          {OCCASIONS.map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => setOccasion(item)}
              className={cn(
                'flex shrink-0 items-center gap-1.5 rounded-full px-3 py-2 text-xs font-medium transition',
                occasion === item
                  ? 'bg-ink-900 text-cream-50'
                  : 'text-ink-500 hover:bg-cream-100 hover:text-ink-900',
              )}
            >
              <span className="text-sm leading-none">{OCCASION_META[item].emoji}</span>
              {item}
            </button>
          ))}
        </div>

        <div className="hidden h-6 w-px bg-ink-900/10 sm:block" />

        <div className="flex min-w-0 items-center gap-2">
          <button
            type="button"
            onClick={() => fetchLocalWeather()}
            disabled={weatherLoading}
            className="btn-ghost !px-3 !py-2 text-[11px]"
          >
            <RefreshIcon className={cn('h-3.5 w-3.5', weatherLoading && 'animate-spin')} />
            {weatherLoading ? '获取中…' : '定位天气'}
          </button>
          {weatherDetails && (
            <span className="hidden max-w-[170px] truncate text-[10px] text-ink-300 lg:inline" title={`${weatherDetails.location || '当前位置'} · 体感 ${weatherDetails.feelsLike}° · 湿度 ${weatherDetails.humidity}% · 风速 ${weatherDetails.windSpeed} km/h`}>
              {weatherDetails.location || '当前位置'} · 体感 {weatherDetails.feelsLike}° · {weatherDetails.source}
            </span>
          )}
        </div>

        <div className="relative flex items-center gap-1.5">
          <input
            aria-label="搜索城市天气"
            className="field !w-28 !rounded-full !px-3 !py-2 text-[11px] sm:!w-36"
            value={cityQuery}
            onChange={(event) => setCityQuery(event.target.value)}
            onKeyDown={(event) => { if (event.key === 'Enter') { event.preventDefault(); void searchCities(); } }}
            placeholder="搜索城市"
          />
          <button type="button" onClick={() => void searchCities()} disabled={citySearching || cityQuery.trim().length < 2} className="btn-icon !h-9 !w-9" aria-label="查找城市" title="查找城市">
            <SearchIcon className={cn('h-4 w-4', citySearching && 'animate-pulse')} />
          </button>
          {cityResults.length > 0 && (
            <div className="absolute right-0 top-full z-30 mt-2 w-64 overflow-hidden rounded-2xl border border-ink-900/10 bg-white shadow-xl">
              {cityResults.map((city) => (
                <button key={`${city.id}-${city.latitude}`} type="button" onClick={() => void selectCity(city)} className="block w-full border-b border-ink-900/[0.05] px-4 py-3 text-left last:border-0 hover:bg-cream-100">
                  <span className="block text-xs font-medium text-ink-900">{city.name}</span>
                  <span className="mt-0.5 block text-[10px] text-ink-400">{[city.admin1, city.country].filter(Boolean).join(' · ')}</span>
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="flex items-center gap-1">
          {WEATHERS.map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => setWeather(item)}
              className={cn(
                'flex items-center gap-1.5 rounded-full border px-2.5 py-1.5 text-[11px] transition',
                weather === item
                  ? 'border-sky-200 bg-sky-100 text-ink-900'
                  : 'border-transparent text-ink-500 hover:bg-cream-100',
              )}
              title={WEATHER_META[item].label}
            >
              <span className="text-sm leading-none">{WEATHER_META[item].emoji}</span>
              <span className="hidden sm:inline">{item}</span>
            </button>
          ))}
        </div>

        <div className="ml-auto flex items-center gap-3">
          <div className="text-right">
            <div className="text-[10px] uppercase tracking-[0.16em] text-ink-300">Feel</div>
            <div className="text-[11px] text-ink-500">{temperatureHint(temperature)}</div>
          </div>
          <div className="flex items-center gap-1 rounded-full border border-ink-900/10 bg-cream-50/80 p-1">
            <button
              type="button"
              onClick={() => changeTemperature(-1)}
              className="flex h-7 w-7 items-center justify-center rounded-full text-ink-500 transition hover:bg-white hover:text-ink-900"
              aria-label="降低温度"
            >
              <MinusIcon className="h-3.5 w-3.5" />
            </button>
            <span className="w-12 text-center font-display text-lg tabular-nums">{temperature}°</span>
            <button
              type="button"
              onClick={() => changeTemperature(1)}
              className="flex h-7 w-7 items-center justify-center rounded-full text-ink-500 transition hover:bg-white hover:text-ink-900"
              aria-label="升高温度"
            >
              <PlusIcon className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </section>

      {error && (
        <div className="rounded-2xl border border-rose-200 bg-rose-100 px-4 py-3 text-sm text-clay-600">
          {error}
        </div>
      )}

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.55fr)_minmax(0,0.85fr)]">
        <section
          className="card animate-fade-up overflow-hidden"
          style={{ animationDelay: '160ms' }}
        >
          <div className="flex items-center justify-between gap-3 border-b border-ink-900/[0.06] px-5 py-4 sm:px-6">
            <div className="flex items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-clay-100 text-sm">
                ✨
              </span>
              <div>
                <h2 className="text-[13px] font-semibold tracking-wide">今日推荐</h2>
                <p className="text-[10.5px] text-ink-300">
                  {suggestion ? suggestion.summary : '正在翻衣橱…'}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={refreshSuggestion}
              disabled={refreshing}
              className="btn-ghost !px-3 !py-2 text-xs"
            >
              <RefreshIcon className={cn('h-3.5 w-3.5', refreshing && 'animate-spin')} />
              换一套
            </button>
          </div>

          {loading ? (
            <div className="grid gap-4 p-5 sm:grid-cols-[minmax(0,0.95fr)_minmax(0,1.05fr)] sm:p-6">
              <div className="skeleton aspect-[4/5] w-full rounded-[24px]" />
              <div className="space-y-3 py-2">
                <div className="skeleton h-7 w-3/4 rounded-full" />
                <div className="skeleton h-4 w-1/2 rounded-full" />
                <div className="skeleton h-20 w-full rounded-2xl" />
                <div className="skeleton h-10 w-40 rounded-full" />
              </div>
            </div>
          ) : hasItems && suggestion ? (
            <div className="grid gap-5 p-4 sm:grid-cols-[minmax(0,0.95fr)_minmax(0,1.05fr)] sm:p-5">
              <div
                className={cn(
                  'grid gap-2.5',
                  suggestion.items.length === 1 && 'grid-cols-1',
                  suggestion.items.length === 2 && 'grid-cols-2',
                  suggestion.items.length === 3 && 'aspect-[4/5] grid-cols-2 grid-rows-2',
                  suggestion.items.length >= 4 && 'grid-cols-2',
                )}
              >
                {suggestion.items.map((item, index) => {
                  const featured = suggestion.items.length === 3 && index === 0;
                  const lastOdd =
                    suggestion.items.length > 4 &&
                    suggestion.items.length % 2 === 1 &&
                    index === suggestion.items.length - 1;
                  return (
                    <div
                      key={item.id}
                      className={cn(
                        'group relative overflow-hidden rounded-[20px] border border-ink-900/[0.06]',
                        suggestion.items.length === 1 && 'aspect-[4/5]',
                        suggestion.items.length === 2 && 'aspect-[4/5]',
                        suggestion.items.length === 3 && 'h-full',
                        suggestion.items.length >= 4 && !lastOdd && 'aspect-[4/5]',
                        featured && 'row-span-2',
                        lastOdd && 'col-span-2 aspect-[2/1]',
                      )}
                    >
                      <GarmentVisual
                        garment={item}
                        className="h-full w-full transition duration-500 group-hover:scale-[1.03]"
                        emojiClassName={featured || lastOdd ? 'text-5xl' : 'text-4xl'}
                      />
                      <div className="absolute right-2 top-2 z-10 flex gap-1">
                        <button type="button" onClick={(event) => { event.stopPropagation(); void replaceItem(item); }} disabled={replacingId === item.id} className="rounded-full bg-white/90 px-2 py-1 text-[9px] font-medium text-ink-700 backdrop-blur hover:bg-white disabled:opacity-50">{replacingId === item.id ? '更换中' : '替换'}</button>
                        <button type="button" onClick={(event) => { event.stopPropagation(); setLockedItems((current) => ({ ...current, [item.id]: !current[item.id] })); }} className={cn('rounded-full px-2 py-1 text-[9px] font-medium backdrop-blur', lockedItems[item.id] ? 'bg-clay-500 text-white' : 'bg-white/90 text-ink-700 hover:bg-white')}>{lockedItems[item.id] ? '已锁定' : '锁定'}</button>
                      </div>
                      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-ink-900/60 via-ink-900/10 to-transparent px-3 pb-2.5 pt-8">
                        <p className="line-clamp-1 text-[11px] font-medium text-white">{item.name}</p>
                        <p className="text-[9.5px] text-white/70">
                          {item.category} · {item.season}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="flex flex-col py-1">
                <div>
                  <div className="flex flex-wrap items-center gap-2 text-[10.5px] text-ink-500">
                    <span className="tag">{OCCASION_META[occasion].emoji} {occasion}</span>
                    <span className="tag">{WEATHER_META[weather].emoji} {weather}</span>
                    <span className="tag">{suggestion.season}季</span>
                  </div>
                  <h3 className="mt-3 font-display text-[27px] leading-[1.2] tracking-tight text-ink-900 sm:text-[30px]">
                    {suggestion.title}
                  </h3>
                  <p className="mt-2 text-[13px] leading-relaxed text-ink-500">
                    {suggestion.summary}。{suggestion.items.length} 件单品，平均保暖 {suggestion.warmth} 级。
                  </p>

                  <div className="mt-4 flex items-center gap-2.5">
                    {warmthDots(suggestion.warmth)}
                    <span className="text-[10.5px] text-ink-300">保暖度</span>
                  </div>
                </div>

                <ul className="mt-4 space-y-2">
                  {suggestion.tips.map((tip, index) => (
                    <li key={tip} className="flex gap-2.5 text-[11.5px] leading-relaxed text-ink-500">
                      <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-cream-100 text-[9px] font-semibold text-clay-500">
                        {index + 1}
                      </span>
                      {tip}
                    </li>
                  ))}
                </ul>

                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <span className="mr-1 text-[10px] text-ink-300">调整厚薄</span>
                    <button type="button" onClick={() => changeTemperature(-2)} className="btn-ghost !px-2.5 !py-1.5 text-[10px]">加厚</button>
                    <button type="button" onClick={() => changeTemperature(2)} className="btn-ghost !px-2.5 !py-1.5 text-[10px]">减薄</button>
                    <span className="text-[10px] text-ink-400">按体感温度重新推荐</span>
                  </div>
                  <div className="mt-4 flex flex-wrap items-center gap-2">
                    <span className="text-[10px] text-ink-300">这套穿着感觉？</span>
                    {(['喜欢', '不喜欢', '太热', '太冷'] as const).map((value) => (
                      <button key={value} type="button" onClick={() => sendFeedback(value)} className={cn('rounded-full border px-2.5 py-1.5 text-[10px] transition', feedback === value ? 'border-clay-300 bg-clay-100 text-clay-600' : 'border-ink-900/10 bg-white/60 text-ink-500 hover:border-clay-300')}>{value}</button>
                    ))}
                  </div>

                  <div className="mt-auto flex flex-wrap gap-2 pt-5">
                  <button
                    type="button"
                    className="btn-primary flex-1 sm:flex-none"
                    onClick={saveOutfit}
                    disabled={saving}
                  >
                    <CheckIcon className="h-4 w-4" />
                    {saving ? '记录中…' : '就穿这套'}
                  </button>
                  <Link to="/outfits" className="btn-ghost">
                    穿搭日记
                    <ArrowRightIcon className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </div>
            </div>
          ) : (
            <div className="p-5">
              <EmptyState
                emoji={babies.length === 0 ? '👶' : '🧺'}
                title={babies.length === 0 ? '先添加一位宝宝' : '衣橱还空空的'}
                description={
                  babies.length === 0
                    ? '添加宝宝后，就可以把衣服收进 TA 的衣橱，开始每日推荐。'
                    : '先录入几件衣服，小象就能按照天气、场合和穿着频率，帮宝宝搭出今天的一套。'
                }
                action={
                  <Link to={babies.length === 0 ? '/babies' : '/closet'} className="btn-primary">
                    <PlusIcon className="h-4 w-4" />
                    {babies.length === 0 ? '添加宝宝' : '去录入衣服'}
                  </Link>
                }
              />
            </div>
          )}
        </section>

        <div className="space-y-5">
          <section
            className="card animate-fade-up p-5"
            style={{ animationDelay: '220ms' }}
          >
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-[13px] font-semibold">衣橱速览</h2>
              <Link to="/closet" className="text-[10.5px] text-clay-500 hover:text-clay-600">
                查看全部
              </Link>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              {[
                { label: '衣橱总数', value: stats?.total ?? 0, suffix: '件', tone: 'bg-cream-100 text-ink-900' },
                { label: '待洗', value: stats?.laundry ?? 0, suffix: '件', tone: 'bg-butter-100 text-amber-700' },
                { label: '近 30 天穿搭', value: stats?.outfits30d ?? 0, suffix: '套', tone: 'bg-sage-100 text-sage-700' },
                { label: '最爱单品', value: stats?.favorites ?? 0, suffix: '件', tone: 'bg-rose-100 text-clay-600' },
              ].map((item) => (
                <div key={item.label} className={cn('rounded-2xl px-3.5 py-3', item.tone)}>
                  <div className="flex items-baseline gap-0.5">
                    <span className="font-display text-2xl leading-none tabular-nums">{item.value}</span>
                    <span className="text-[10px] opacity-70">{item.suffix}</span>
                  </div>
                  <div className="mt-1.5 text-[10.5px] opacity-70">{item.label}</div>
                </div>
              ))}
            </div>

            {stats && stats.byCategory.length > 0 && (
              <div className="mt-5">
                <div className="mb-2.5 flex items-center justify-between text-[10.5px] text-ink-400">
                  <span>分类占比</span>
                  <span>{stats.inCloset} 件可穿</span>
                </div>
                <div className="space-y-2">
                  {stats.byCategory.slice(0, 4).map((row) => {
                    const percent = stats.total > 0 ? Math.round((row.count / stats.total) * 100) : 0;
                    return (
                      <div key={row.category} className="flex items-center gap-2.5">
                        <span className="w-12 text-[10.5px] text-ink-500">{row.category}</span>
                        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-cream-100">
                          <div
                            className="h-full rounded-full bg-clay-300"
                            style={{ width: `${Math.max(percent, 4)}%` }}
                          />
                        </div>
                        <span className="w-6 text-right text-[10px] tabular-nums text-ink-300">{row.count}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {stats && stats.laundry > 0 && (
              <div className="mt-4 flex items-center gap-2 rounded-2xl bg-butter-100 px-3.5 py-2.5 text-[10.5px] leading-snug text-amber-700">
                <span>🫧</span>
                有 {stats.laundry} 件还在待洗，洗好记得收回衣橱。
              </div>
            )}

            {babies.length === 0 && (
              <Link
                to="/babies"
                className="mt-4 flex items-center justify-between rounded-2xl bg-cream-100 px-3.5 py-3 text-[11px] text-ink-700 transition hover:bg-cream-200"
              >
                先添加宝宝档案
                <ArrowRightIcon className="h-3.5 w-3.5" />
              </Link>
            )}
          </section>

        </div>
      </div>

      <section
        className="card animate-fade-up p-5"
        style={{ animationDelay: '340ms' }}
      >
        <div className="mb-4 flex items-end justify-between gap-3">
          <div>
            <h2 className="text-[13px] font-semibold">最近穿过的</h2>
            <p className="mt-0.5 text-[10.5px] text-ink-300">留下来的每一天，都是一小页成长记录。</p>
          </div>
          <Link to="/outfits" className="text-[10.5px] text-clay-500 hover:text-clay-600">
            穿搭日记
          </Link>
        </div>
        {recentOutfits.length === 0 ? (
          <p className="rounded-2xl bg-cream-100 px-3.5 py-4 text-[11px] leading-relaxed text-ink-500">
            还没有记录。遇到喜欢的一套，点一下「就穿这套」就会留在这里。
          </p>
        ) : (
          <div className="grid gap-3 sm:grid-cols-3">
            {recentOutfits.map((outfit) => (
              <Link
                key={outfit.id}
                to="/outfits"
                className="flex items-center gap-3 rounded-2xl border border-ink-900/[0.05] bg-cream-50/70 p-3 transition hover:border-clay-200 hover:bg-white"
              >
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-cream-100 text-lg">
                  {WEATHER_META[outfit.weather].emoji}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[11.5px] font-medium text-ink-900">
                    {outfit.title || '未命名的一套'}
                  </span>
                  <span className="block text-[10px] text-ink-300">
                    {formatDateShort(outfit.wornOn)} · {outfit.items.length} 件 · {outfit.temperature}°
                  </span>
                </span>
                <span className="flex -space-x-1.5">
                  {outfit.items.slice(0, 2).map((item) => (
                    <span
                      key={item.id}
                      className="flex h-6 w-6 items-center justify-center rounded-full border-2 border-white bg-cream-100 text-[10px]"
                      title={item.name}
                    >
                      {CATEGORY_META[item.category].emoji}
                    </span>
                  ))}
                </span>
              </Link>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
