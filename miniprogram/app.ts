import { API_BASE } from './utils/request';

App<IAppOption>({
  globalData: { apiBase: API_BASE, selectedBabyId: '', themeClass: 'theme-neutral' },
  setProfileTheme(profile?: { gender?: string }) {
    const gender = profile?.gender || '';
    const themeClass = gender === 'male' || gender === 'boy' ? 'theme-male' : gender === 'female' || gender === 'girl' ? 'theme-female' : 'theme-neutral';
    this.globalData.themeClass = themeClass;
    wx.setTabBarStyle({ selectedColor: themeClass === 'theme-male' ? '#397da5' : themeClass === 'theme-female' ? '#bd5960' : '#bb785b' });
    wx.setNavigationBarColor({ frontColor: '#000000', backgroundColor: themeClass === 'theme-male' ? '#eef6fa' : themeClass === 'theme-female' ? '#fff1f1' : '#faf7f0' });
    wx.setBackgroundColor({ backgroundColor: themeClass === 'theme-male' ? '#eef6fa' : themeClass === 'theme-female' ? '#fff5f4' : '#f8f5ef' });
  },
  onLaunch() {
    const token = wx.getStorageSync('sessionToken');
    if (token) wx.switchTab({ url: '/pages/home/index' });
  },
  onShow() {},
});

interface IAppOption {
  globalData: { apiBase: string; selectedBabyId: string; themeClass: string };
  setProfileTheme(profile?: { gender?: string }): void;
}
