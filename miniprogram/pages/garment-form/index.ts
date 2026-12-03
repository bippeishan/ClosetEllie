import type { Baby, Garment } from '../../utils/request';
import { api } from '../../utils/request';

export const CATEGORIES = ['上装', '下装', '连衣裙', '连体衣', '外套', '睡衣', '鞋袜', '配饰'];
export const SEASONS = ['春', '夏', '秋', '冬', '四季'];
export const PATTERNS = ['纯色', '条纹', '碎花', '卡通', '格子'];
export const FITS = ['宽松', '合身', '紧身'];
export const STATUSES = ['在衣橱', '待洗', '已退役'];
const STATUS_VALUES = ['in_closet', 'laundry', 'retired'];

Page({
  data: {
    editingId: '', babyId: '', categories: CATEGORIES, seasons: SEASONS, patterns: PATTERNS, fits: FITS, statuses: STATUSES,
    statusValues: STATUS_VALUES,
    form: { name: '', category: '上装', color: '', brand: '', size: '', season: '四季', material: '', pattern: '', fit: '', warmth: 2, status: 'in_closet', imageUrl: '', notes: '', favorite: false },
  },
  onLoad(options: Record<string, string>) {
    const current = wx.getStorageSync('editingGarment') as Garment | undefined;
    const babyId = options.babyId || current?.babyId || getApp<IAppOption>().globalData.selectedBabyId;
    this.setData({
      editingId: current?.id || '', babyId,
      form: current ? { name: current.name, category: current.category, color: current.color, brand: current.brand || '', size: current.size, season: current.season, material: current.material || '', pattern: current.pattern || '', fit: current.fit || '', warmth: current.warmth, status: current.status, imageUrl: current.imageUrl, notes: current.notes || '', favorite: current.favorite } : this.data.form,
    });
    wx.removeStorageSync('editingGarment');
  },
  update(event: WechatMiniprogram.Input) { this.setData({ [`form.${event.currentTarget.dataset.key}`]: event.detail.value }); },
  pick(event: WechatMiniprogram.PickerChange) {
    const key = event.currentTarget.dataset.key as 'category' | 'season' | 'pattern' | 'fit';
    const options = { category: CATEGORIES, season: SEASONS, pattern: PATTERNS, fit: FITS };
    this.setData({ [`form.${key}`]: options[key][Number(event.detail.value)] });
  },
  status(event: WechatMiniprogram.PickerChange) { const index = Number(event.detail.value); this.setData({ 'form.status': STATUS_VALUES[index] }); },
  warmth(event: WechatMiniprogram.SliderChange) { this.setData({ 'form.warmth': Number(event.detail.value) }); },
  toggleFavorite() { this.setData({ 'form.favorite': !this.data.form.favorite }); },
  chooseImage() {
    wx.chooseMedia({ count: 1, mediaType: ['image'], sourceType: ['album', 'camera'], success: (result) => {
      const filePath = result.tempFiles[0]?.tempFilePath;
      if (!filePath) return;
      wx.uploadFile({ url: `${getApp<IAppOption>().globalData.apiBase}/api/uploads`, filePath, name: 'file', header: { Authorization: `Bearer ${wx.getStorageSync('sessionToken')}` },
        success: async (response) => {
          try {
            const uploaded = JSON.parse(response.data) as { url: string };
            this.setData({ 'form.imageUrl': uploaded.url });
            const recognized = await api.recognize(uploaded.url);
            this.setData({ 'form.category': recognized.category || this.data.form.category, 'form.color': recognized.color || this.data.form.color, 'form.pattern': recognized.pattern || this.data.form.pattern, 'form.fit': recognized.fit || this.data.form.fit });
            wx.showToast({ title: '已生成建议，请核对', icon: 'none' });
          } catch { wx.showToast({ title: '照片已上传，请手动填写属性', icon: 'none' }); }
        },
        fail: () => wx.showToast({ title: '图片上传失败', icon: 'none' }),
      });
    } });
  },
  async submit() {
    if (!this.data.form.name.trim() || !this.data.babyId) { wx.showToast({ title: '请填写名称并选择宝宝', icon: 'none' }); return; }
    try {
      const input = { ...this.data.form, babyId: this.data.babyId, name: this.data.form.name.trim() };
      if (this.data.editingId) await api.updateGarment(this.data.editingId, input);
      else await api.createGarment(input);
      wx.showToast({ title: '已保存' });
      setTimeout(() => wx.navigateBack(), 350);
    } catch (error) { wx.showToast({ title: error instanceof Error ? error.message : '保存失败', icon: 'none' }); }
  },
});
interface IAppOption { globalData: { apiBase: string; selectedBabyId: string } }
