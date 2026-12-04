import { api } from '../../utils/request';
type Mode = 'login' | 'register' | 'forgot' | 'reset';
Page({
  data: { email: '', password: '', name: '', inviteCode: '', resetToken: '', busy: false, mode: 'login' as Mode },
  input(event: WechatMiniprogram.Input) { this.setData({ [event.currentTarget.dataset.key]: event.detail.value }); },
  setMode(event: WechatMiniprogram.Touch) { this.setData({ mode: event.currentTarget.dataset.mode as Mode }); },
  async loginWithWechat() { if (this.data.busy) return; this.setData({ busy: true }); try { const result = await new Promise<WechatMiniprogram.LoginSuccessCallbackResult>((resolve, reject) => wx.login({ success: resolve, fail: reject })); if (!result.code) throw new Error('未获取到微信登录凭证'); await api.wechatLogin(result.code); wx.switchTab({ url: '/pages/home/index' }); } catch (error) { wx.showToast({ title: error instanceof Error ? error.message : '微信登录失败', icon: 'none' }); } finally { this.setData({ busy: false }); } },
    if (this.data.busy) return;
    const { email, password, name, inviteCode, resetToken, mode } = this.data;
    if (!email.trim()) { wx.showToast({ title: '请输入邮箱', icon: 'none' }); return; }
    this.setData({ busy: true });
    try {
      if (mode === 'login') await api.login(email.trim(), password);
      else if (mode === 'register') await api.register(email.trim(), password, name.trim(), inviteCode.trim());
      else if (mode === 'forgot') { const result = await api.forgotPassword(email.trim()); wx.showModal({ title: '请查看邮箱', content: result.message, showCancel: false, success: () => this.setData({ mode: 'reset' }) }); return; }
      else { await api.resetPassword(resetToken.trim(), password); wx.showToast({ title: '密码已重置' }); this.setData({ mode: 'login', password: '', resetToken: '' }); return; }
      wx.switchTab({ url: '/pages/home/index' });
    } catch (error) { wx.showToast({ title: error instanceof Error ? error.message : '操作失败', icon: 'none' }); }
    finally { this.setData({ busy: false }); }
  },
});
