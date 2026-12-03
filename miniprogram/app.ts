import { API_BASE } from './utils/request';

App<IAppOption>({
  globalData: { apiBase: API_BASE, selectedBabyId: '' },
  onLaunch() {
    const token = wx.getStorageSync('sessionToken');
    if (token) wx.switchTab({ url: '/pages/home/index' });
  },
  onShow() {},
});

interface IAppOption {
  globalData: { apiBase: string; selectedBabyId: string };
}
