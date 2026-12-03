import { api, Baby, Garment, SizeReminder } from '../../utils/request';

type Growth = { measurements: Array<{ id: string; measuredOn: string; heightCm: number; weightKg: number | null }>; recommendation: { size: string; range: string; message: string } };
type SizeRow = { height: string; age: string; eu: string; us: string };

Page({
  data: {
    themeClass: 'theme-neutral', babies: [] as Baby[], selected: false, selectedId: '', selectedBaby: null as Baby | null,
    growth: { measurements: [], recommendation: { size: '', range: '', message: '' } } as Growth,
    reminders: [] as SizeReminder[], showSizeTable: false, showTransfer: false,
    sizeRows: [
      { height: '50–62 cm', age: '0–3 月', eu: '56–62', us: '0–3M' },
      { height: '62–68 cm', age: '3–6 月', eu: '62–68', us: '3–6M' },
      { height: '68–74 cm', age: '6–9 月', eu: '68–74', us: '6–9M' },
      { height: '74–80 cm', age: '9–12 月', eu: '74–80', us: '9–12M' },
      { height: '80–86 cm', age: '12–18 月', eu: '80–86', us: '12–18M' },
      { height: '86–92 cm', age: '18–24 月', eu: '86–92', us: '18–24M' },
      { height: '92–98 cm', age: '2–3 岁', eu: '92–98', us: '2T–3T' },
      { height: '98–110 cm', age: '3–5 岁', eu: '98–110', us: '3T–5T' },
    ] as SizeRow[], transferTargetId: '', transferTargetName: '', transferTargets: [] as Baby[], transferGarments: [] as Garment[], selectedTransferIds: [] as string[], transferAll: true,
  },
  onShow() { void this.load(); },
  async load() { try { const babies = await api.babies(); const app = getApp<IAppOption>(); const id = this.data.selectedId || app.globalData.selectedBabyId || babies[0]?.id; if (!id) return; const selectedBaby = babies.find((baby) => baby.id === id) || babies[0]; app.globalData.selectedBabyId = selectedBaby.id; app.setProfileTheme(selectedBaby); this.setData({ babies, selected: true, selectedId: selectedBaby.id, selectedBaby, themeClass: app.globalData.themeClass, transferTargets: babies.filter((baby) => baby.id !== selectedBaby.id) }); const [growth, reminders] = await Promise.all([api.growth(id), api.sizeReminders(id)]); this.setData({ growth, reminders }); } catch (error) { wx.showToast({ title: error instanceof Error ? error.message : '加载失败', icon: 'none' }); } },
  select(event: WechatMiniprogram.Touch) { const id = event.currentTarget.dataset.id as string; this.setData({ selectedId: id }); getApp<IAppOption>().globalData.selectedBabyId = id; void this.load(); },
  add() { wx.navigateTo({ url: '/pages/baby-form/index' }); },
  edit(event: WechatMiniprogram.Touch) { const baby = this.data.babies.find((entry) => entry.id === event.currentTarget.dataset.id); if (!baby) return; this.setData({ selectedId: baby.id, selected: true }); wx.setStorageSync('editingBaby', baby); wx.navigateTo({ url: '/pages/baby-form/index' }); },
  addGrowth() { const id = this.data.selectedId; if (!id) return; wx.showModal({ title: '记录身高（cm）', editable: true, placeholderText: '例如 86.5', success: (heightResult) => { if (!heightResult.confirm) return; const heightCm = Number(heightResult.content); if (!Number.isFinite(heightCm) || heightCm <= 0 || heightCm > 200) { wx.showToast({ title: '请输入有效身高', icon: 'none' }); return; } wx.showModal({ title: '记录体重（kg，可留空）', editable: true, placeholderText: '例如 12.4', success: async (weightResult) => { if (!weightResult.confirm) return; const weightKg = weightResult.content.trim() ? Number(weightResult.content) : null; try { await api.saveGrowth(id, { measuredOn: new Date().toISOString().slice(0, 10), heightCm, weightKg }); await this.load(); wx.showToast({ title: '成长记录已保存' }); } catch (error) { wx.showToast({ title: error instanceof Error ? error.message : '保存失败', icon: 'none' }); } } }); } }); },
  toggleSizeTable() { this.setData({ showSizeTable: !this.data.showSizeTable }); },
  openTransfer() { const source = this.data.selectedId; if (!source || !this.data.transferTargets.length) { wx.showToast({ title: '请先添加另一个宝宝', icon: 'none' }); return; } void this.loadTransferGarments(); this.setData({ showTransfer: true, transferTargetId: this.data.transferTargets[0].id, transferTargetName: this.data.transferTargets[0].name, selectedTransferIds: [], transferAll: true }); },
  closeTransfer() { this.setData({ showTransfer: false }); },
  noop() {},
  selectTransferTarget(event: WechatMiniprogram.PickerChange) { const target = this.data.transferTargets[Number(event.detail.value)]; this.setData({ transferTargetId: target.id, transferTargetName: target.name }); },
  async loadTransferGarments() { try { const garments = await api.garments(this.data.selectedId); this.setData({ transferGarments: garments.filter((garment) => garment.status !== 'retired') }); } catch (error) { wx.showToast({ title: error instanceof Error ? error.message : '衣橱加载失败', icon: 'none' }); } },
  toggleTransferItem(event: WechatMiniprogram.Touch) { const id = event.currentTarget.dataset.id as string; const selected = this.data.selectedTransferIds.includes(id) ? this.data.selectedTransferIds.filter((item) => item !== id) : [...this.data.selectedTransferIds, id]; this.setData({ selectedTransferIds: selected, transferAll: selected.length === this.data.transferGarments.length }); },
  toggleTransferAll() { const all = !this.data.transferAll; this.setData({ transferAll: all, selectedTransferIds: all ? this.data.transferGarments.map((garment) => garment.id) : [] }); },
  async transfer() { const targetId = this.data.transferTargetId; const selectedIds = this.data.transferAll ? this.data.transferGarments.map((garment) => garment.id) : this.data.selectedTransferIds; if (!targetId || !selectedIds.length) { wx.showToast({ title: '请选择要传承的衣物', icon: 'none' }); return; } const selected = this.data.transferGarments.filter((garment) => selectedIds.includes(garment.id)); wx.showModal({ title: '复制衣物到二宝？', content: `将复制 ${selected.length} 件衣物，原衣物不会改变。`, success: async (result) => { if (!result.confirm) return; wx.showLoading({ title: '正在复制' }); try { for (const garment of selected) { const { id, babyId, lastWornOn, createdAt, updatedAt, ...input } = garment; await api.createGarment({ ...input, babyId: targetId, status: 'in_closet', favorite: false }); } wx.hideLoading(); this.setData({ showTransfer: false }); wx.showToast({ title: `已复制 ${selected.length} 件` }); await this.load(); } catch (error) { wx.hideLoading(); wx.showToast({ title: error instanceof Error ? error.message : '复制失败', icon: 'none' }); } } }); },
});
interface IAppOption { globalData: { selectedBabyId: string; themeClass: string }; setProfileTheme(profile?: { gender?: string }): void }
