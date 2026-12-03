import { api, Outfit, WeatherCurrent } from '../../utils/request';

type Settings = { morning: boolean; weather: boolean; seasonal: boolean };
Page({
  data: { themeClass: 'theme-neutral', settings: { morning: true, weather: true, seasonal: true } as Settings, babyName: '', todayOutfit: null as Outfit | null, laundryCount: 0, seasonalCount: 0, weather: null as WeatherCurrent | null, loading: true, message: '' },
  onShow() { const settings = wx.getStorageSync('reminderSettings') as Settings | undefined; this.setData({ settings: settings || this.data.settings, themeClass: getApp<IAppOption>().globalData.themeClass }); void this.load(); },
  async load() {
    try {
      const babies = await api.babies(); const app = getApp<IAppOption>(); const baby = babies.find((entry) => entry.id === app.globalData.selectedBabyId) || babies[0];
      if (!baby) { this.setData({ loading: false, message: '请先添加宝宝档案' }); return; }
      app.globalData.selectedBabyId = baby.id;
      app.setProfileTheme(baby);
      this.setData({ themeClass: app.globalData.themeClass });
      const [outfits, garments] = await Promise.all([api.outfits(baby.id), api.garments(baby.id)]);
      const today = new Date().toISOString().slice(0, 10); const currentSeason = this.season();
      const seasonal = garments.filter((item) => item.status !== 'retired' && item.season !== '四季' && item.season !== currentSeason).length;
      this.setData({ babyName: baby.name, todayOutfit: outfits.find((item) => item.wornOn === today) || null, laundryCount: garments.filter((item) => item.status === 'laundry').length, seasonalCount: seasonal, loading: false });
    } catch (error) { this.setData({ loading: false, message: error instanceof Error ? error.message : '提醒加载失败' }); }
  },
  season() { const month = new Date().getMonth() + 1; if (month >= 3 && month <= 5) return '春'; if (month >= 6 && month <= 8) return '夏'; if (month >= 9 && month <= 11) return '秋'; return '冬'; },
  toggle(event: WechatMiniprogram.SwitchChange) { const key = event.currentTarget.dataset.key as keyof Settings; const settings = { ...this.data.settings, [key]: event.detail.value }; this.setData({ settings }); wx.setStorageSync('reminderSettings', settings); },
  refresh() { void this.load(); },
  openHome() { wx.switchTab({ url: '/pages/home/index' }); },
  openLaundry() { wx.switchTab({ url: '/pages/closet/index' }); },
  openSeasonal() { wx.setStorageSync('closetSeasonOnly', true); wx.switchTab({ url: '/pages/closet/index' }); },
  locateWeather() { wx.getLocation({ type: 'wgs84', success: async (location) => { try { this.setData({ weather: await api.weather.current(location.latitude, location.longitude) }); } catch { wx.showToast({ title: '天气获取失败', icon: 'none' }); } }, fail: () => wx.showToast({ title: '请允许定位后获取天气提醒', icon: 'none' }) }); },
});
interface IAppOption { globalData: { selectedBabyId: string; themeClass: string }; setProfileTheme(profile?: { gender?: string }): void }
