import { api, Baby, Suggestion, WeatherLocation } from '../../utils/request';

Page({
  data: { themeClass: 'theme-neutral', babies: [] as Baby[], babyId: '', babyName: '', occasions: ['居家', '外出', '睡觉', '运动', '聚会'], occasion: '外出', weathers: ['晴', '多云', '雨', '雪'], weather: '晴', temperature: 22, weatherLocation: '', weatherDetails: null as { location: string; feelsLike: number; humidity: number; windSpeed: number; source: string } | null, cityQuery: '', cityResults: [] as WeatherLocation[], weatherLoading: false, suggestion: null as (Suggestion & { items: Array<Suggestion['items'][number] & { locked?: boolean }> }) | null, locked: [] as string[], message: '' },
  onShow() { void this.loadBabies(); },
  async loadBabies() {
    if (!wx.getStorageSync('sessionToken')) { wx.redirectTo({ url: '/pages/login/index' }); return; }
    try { const babies = await api.babies(); const selected = babies.find((baby) => baby.id === getApp<IAppOption>().globalData.selectedBabyId) || babies[0]; if (selected) getApp<IAppOption>().setProfileTheme(selected); this.setData({ babies, babyId: selected?.id || '', babyName: selected?.name || '', themeClass: getApp<IAppOption>().globalData.themeClass }); if (selected) { getApp<IAppOption>().globalData.selectedBabyId = selected.id; await this.recommend(); } }
    catch (error) { this.setData({ message: error instanceof Error ? error.message : '加载失败' }); }
  },
  async recommend(exclude: string[] = []) {
    if (!this.data.babyId) return;
    try { const suggestion = await api.suggest(this.data.babyId, this.data.occasion, this.data.weather, this.data.temperature, exclude); const items = suggestion.items.map((item) => ({ ...item, locked: this.data.locked.includes(item.id) })); this.setData({ suggestion: { ...suggestion, items }, message: '' }); }
    catch (error) { this.setData({ message: error instanceof Error ? error.message : '推荐加载失败' }); }
  },
  openFamily() { wx.navigateTo({ url: '/pages/family/index' }); },
  openAccount() { wx.navigateTo({ url: '/pages/account/index' }); },
  openReminders() { wx.navigateTo({ url: '/pages/reminders/index' }); },
  selectBaby(event: WechatMiniprogram.PickerChange) { const baby = this.data.babies[Number(event.detail.value)]; const app = getApp<IAppOption>(); app.globalData.selectedBabyId = baby.id; app.setProfileTheme(baby); this.setData({ babyId: baby.id, babyName: baby.name, themeClass: app.globalData.themeClass, locked: [] }); void this.recommend(); },
  selectOccasion(event: WechatMiniprogram.PickerChange) { this.setData({ occasion: this.data.occasions[Number(event.detail.value)] }); void this.recommend(); },
  selectWeather(event: WechatMiniprogram.PickerChange) { this.setData({ weather: this.data.weathers[Number(event.detail.value)] }, () => void this.recommend()); },
  locationWeather() { this.setData({ weatherLoading: true }); wx.getLocation({ type: 'wgs84', success: async (location) => { try { const result = await api.weather.current(location.latitude, location.longitude); this.setData({ weather: result.weather, temperature: result.temperature, weatherLocation: result.location, weatherDetails: result }, () => void this.recommend()); } catch (error) { wx.showToast({ title: error instanceof Error ? error.message : '天气获取失败', icon: 'none' }); } finally { this.setData({ weatherLoading: false }); } }, fail: () => { this.setData({ weatherLoading: false }); wx.showToast({ title: '无法获取定位，请搜索城市', icon: 'none' }); } }); },
  searchCity(event: WechatMiniprogram.Input) { this.setData({ cityQuery: event.detail.value }); },
  async searchCities() { if (this.data.cityQuery.trim().length < 2) return; try { this.setData({ cityResults: await api.weather.search(this.data.cityQuery.trim()) }); } catch (error) { wx.showToast({ title: error instanceof Error ? error.message : '城市搜索失败', icon: 'none' }); } },
  async selectCity(event: WechatMiniprogram.Touch) { const city = this.data.cityResults[Number(event.currentTarget.dataset.index)]; if (!city) return; this.setData({ weatherLoading: true, cityResults: [] }); try { const result = await api.weather.current(city.latitude, city.longitude, city.name); this.setData({ weather: result.weather, temperature: result.temperature, weatherLocation: result.location || city.name, weatherDetails: result }, () => void this.recommend()); } catch (error) { wx.showToast({ title: error instanceof Error ? error.message : '天气获取失败', icon: 'none' }); } finally { this.setData({ weatherLoading: false }); } },
  warmer() { this.setData({ temperature: Math.min(38, this.data.temperature + 2) }); void this.recommend(); },
  colder() { this.setData({ temperature: Math.max(-10, this.data.temperature - 2) }); void this.recommend(); },
  refresh() { void this.recommend(this.data.suggestion?.items.map((item) => item.id) || []); },
  async replace(event: WechatMiniprogram.Touch) {
    const id = event.currentTarget.dataset.id as string;
    const current = this.data.suggestion;
    if (!current) return;
    const item = current.items.find((entry) => entry.id === id);
    if (!item) return;
    try {
      const all = await api.garments(this.data.babyId);
      const candidates = all.filter((entry) => entry.category === item.category && entry.status === 'in_closet' && !current.items.some((used) => used.id === entry.id));
      if (!candidates.length) { wx.showToast({ title: '没有同类单品可替换', icon: 'none' }); return; }
      const replacement = candidates[0];
      this.setData({ suggestion: { ...current, items: current.items.map((entry) => entry.id === id ? { ...replacement, locked: true } : entry) } });
    } catch (error) { wx.showToast({ title: error instanceof Error ? error.message : '替换失败', icon: 'none' }); }
  },
  toggleLock(event: WechatMiniprogram.Touch) { const id = event.currentTarget.dataset.id as string; const locked = this.data.locked.includes(id) ? this.data.locked.filter((entry) => entry !== id) : [...this.data.locked, id]; this.setData({ locked, suggestion: this.data.suggestion ? { ...this.data.suggestion, items: this.data.suggestion.items.map((item) => ({ ...item, locked: locked.includes(item.id) })) } : null }); },
  async save() { const suggestion = this.data.suggestion; if (!suggestion) return; try { await api.saveOutfit({ babyId: this.data.babyId, wornOn: new Date().toISOString().slice(0, 10), title: suggestion.title, occasion: this.data.occasion, weather: this.data.weather, temperature: this.data.temperature, notes: '', source: 'recommended', itemIds: suggestion.items.map((item) => item.id) }); wx.showToast({ title: '已记入穿搭日记' }); } catch (error) { wx.showToast({ title: error instanceof Error ? error.message : '保存失败', icon: 'none' }); } },
  feedback(event: WechatMiniprogram.Touch) { const value = event.currentTarget.dataset.value as string; if (value === '喜欢') this.setData({ locked: this.data.suggestion?.items.map((item) => item.id) || [] }); if (value === '太热') { this.setData({ temperature: Math.min(38, this.data.temperature + 2) }); void this.recommend(); } if (value === '太冷') { this.setData({ temperature: Math.max(-10, this.data.temperature - 2) }); void this.recommend(); } if (value === '不喜欢') this.refresh(); wx.showToast({ title: `收到：${value}`, icon: 'none' }); },
});
interface IAppOption { globalData: { selectedBabyId: string; themeClass: string }; setProfileTheme(profile?: { gender?: string }): void }
