import { api, Garment, imageUrl } from '../../utils/request';

type ViewGarment = Garment & { fullImageUrl: string; idleDays: number | null };
type SortKey = 'created' | 'worn' | 'count' | 'size';

Page({
  data: {
    themeClass: 'theme-neutral', garments: [] as ViewGarment[], allGarments: [] as Garment[], wearCounts: {} as Record<string, number>, babyId: '', babyName: '', query: '',
    category: '全部', status: '全部', favoriteOnly: false, seasonOnly: false,
    colorFilter: '', materialFilter: '', sizeFilter: '', brandFilter: '', tagFilter: '',
    filterOpen: false, idleOnly: false, idleDays: 30, idleOptions: [30, 60, 90],
    sortKey: 'created' as SortKey, sortOptions: ['最近添加', '最近穿着', '穿着次数', '尺码'],
    sortLabels: ['最近添加', '最近穿着', '穿着次数', '尺码'],
    categories: ['全部', '上装', '下装', '连衣裙', '连体衣', '外套', '睡衣', '鞋袜', '配饰'],
    statuses: ['全部', 'in_closet', 'laundry', 'retired'], statusLabels: ['全部', '在衣橱', '待洗', '已退役'],
    selected: null as ViewGarment | null,
  },
  onShow() { const seasonOnly = Boolean(wx.getStorageSync('closetSeasonOnly')); wx.removeStorageSync('closetSeasonOnly'); this.setData({ seasonOnly }); void this.load(); },
  async load() { try { const babies = await api.babies(); const app = getApp<IAppOption>(); const baby = babies.find((entry) => entry.id === app.globalData.selectedBabyId) || babies[0]; if (!baby) return; app.globalData.selectedBabyId = baby.id; app.setProfileTheme(baby); const garments = await api.garments(baby.id); const outfits = await api.outfits(baby.id); const wearCounts: Record<string, number> = {}; outfits.forEach((outfit) => outfit.items.forEach((item) => { wearCounts[item.id] = (wearCounts[item.id] || 0) + 1; })); this.setData({ babyId: baby.id, babyName: baby.name, themeClass: app.globalData.themeClass, allGarments: garments, wearCounts }, () => this.filter()); } catch (error) { wx.showToast({ title: error instanceof Error ? error.message : '加载失败', icon: 'none' }); } },
  idleAge(item: Garment) { if (!item.lastWornOn) return null; const worn = new Date(item.lastWornOn).getTime(); return Number.isNaN(worn) ? null : Math.max(0, Math.floor((Date.now() - worn) / 86400000)); },
  filter() {
    const lower = this.data.query.trim().toLowerCase();
    const match = (value: unknown, filter: string) => !filter || String(value || '').toLowerCase().includes(filter.trim().toLowerCase());
    const filtered = this.data.allGarments.filter((item: Garment) => {
      const idle = this.idleAge(item);
      const text = [item.name, item.color, item.size, item.pattern, item.fit, item.brand, item.material, item.notes].join(' ').toLowerCase();
      return (this.data.category === '全部' || item.category === this.data.category) &&
        (this.data.status === '全部' || item.status === this.data.status) &&
        (!this.data.seasonOnly || (item.season !== '四季' && item.season !== this.currentSeason())) &&
        (!this.data.favoriteOnly || item.favorite) && (!this.data.idleOnly || idle === null || idle >= this.data.idleDays) &&
        (!lower || text.includes(lower)) && match(item.color, this.data.colorFilter) && match(item.material, this.data.materialFilter) &&
        match(item.size, this.data.sizeFilter) && match(item.brand, this.data.brandFilter) &&
        (!this.data.tagFilter || [item.pattern, item.fit, item.notes].join(' ').toLowerCase().includes(this.data.tagFilter.trim().toLowerCase()));
    }).map((item) => ({ ...item, fullImageUrl: imageUrl(item.imageUrl), idleDays: this.idleAge(item) }));
    filtered.sort((a, b) => {
      if (this.data.sortKey === 'created') return new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime();
      if (this.data.sortKey === 'worn') return (b.lastWornOn ? new Date(b.lastWornOn).getTime() : 0) - (a.lastWornOn ? new Date(a.lastWornOn).getTime() : 0);
      if (this.data.sortKey === 'size') return String(a.size || '').localeCompare(String(b.size || ''), 'zh-CN', { numeric: true });
      return Number(this.data.wearCounts[b.id] || 0) - Number(this.data.wearCounts[a.id] || 0);
    });
    this.setData({ garments: filtered });
  },
  search(event: WechatMiniprogram.Input) { this.setData({ query: event.detail.value }, () => this.filter()); },
  selectCategory(event: WechatMiniprogram.PickerChange) { this.setData({ category: this.data.categories[Number(event.detail.value)] }, () => this.filter()); },
  selectStatus(event: WechatMiniprogram.PickerChange) { this.setData({ status: this.data.statuses[Number(event.detail.value)] }, () => this.filter()); },
  selectSort(event: WechatMiniprogram.PickerChange) { this.setData({ sortKey: (['created', 'worn', 'count', 'size'] as SortKey[])[Number(event.detail.value)] }, () => this.filter()); },
  selectIdleDays(event: WechatMiniprogram.PickerChange) { this.setData({ idleDays: Number(this.data.idleOptions[Number(event.detail.value)]) }, () => this.filter()); },
  toggleFavorites() { this.setData({ favoriteOnly: !this.data.favoriteOnly }, () => this.filter()); },
  toggleFilters() { this.setData({ filterOpen: !this.data.filterOpen }); },
  toggleIdle() { this.setData({ idleOnly: !this.data.idleOnly }, () => this.filter()); },
  filterInput(event: WechatMiniprogram.Input) { const key = event.currentTarget.dataset.key as 'colorFilter' | 'materialFilter' | 'sizeFilter' | 'brandFilter' | 'tagFilter'; this.setData({ [key]: event.detail.value } as Partial<typeof this.data>, () => this.filter()); },
  currentSeason() { const month = new Date().getMonth() + 1; return month < 3 ? '冬' : month < 6 ? '春' : month < 9 ? '夏' : month < 12 ? '秋' : '冬'; },
  add() { wx.navigateTo({ url: `/pages/garment-form/index?babyId=${this.data.babyId}` }); },
  open(event: WechatMiniprogram.Touch) { const garment = this.data.garments.find((item) => item.id === event.currentTarget.dataset.id); if (garment) this.setData({ selected: garment }); },
  close() { this.setData({ selected: null }); }, noop() {},
  edit(event: WechatMiniprogram.Touch) { const garment = this.data.allGarments.find((item) => item.id === (event.currentTarget.dataset.id as string)); if (!garment) return; wx.setStorageSync('editingGarment', garment); wx.navigateTo({ url: `/pages/garment-form/index?babyId=${this.data.babyId}` }); },
  async patch(event: WechatMiniprogram.Touch) { const id = event.currentTarget.dataset.id as string; const patch = event.currentTarget.dataset.patch as string; const garment = this.data.allGarments.find((item) => item.id === id); if (!garment) return; const input = { ...garment, status: patch === 'favorite' ? garment.status : patch, favorite: patch === 'favorite' ? !garment.favorite : garment.favorite }; try { const updated = await api.updateGarment(id, input); this.setData({ selected: null, allGarments: this.data.allGarments.map((item) => item.id === id ? updated : item) }, () => this.filter()); wx.showToast({ title: '已更新' }); } catch (error) { wx.showToast({ title: error instanceof Error ? error.message : '更新失败', icon: 'none' }); } },
  remove() { const garment = this.data.selected; if (!garment) return; wx.showModal({ title: '确认删除这件衣物？', success: async (result) => { if (!result.confirm) return; try { await api.removeGarment(garment.id); this.setData({ selected: null, allGarments: this.data.allGarments.filter((item) => item.id !== garment.id) }, () => this.filter()); } catch (error) { wx.showToast({ title: error instanceof Error ? error.message : '删除失败', icon: 'none' }); } } }); },
});
interface IAppOption { globalData: { apiBase: string; selectedBabyId: string; themeClass: string }; setProfileTheme(profile?: { gender?: string }): void }
