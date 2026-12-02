import { useEffect, useState, type FormEvent } from 'react';
import { api } from '../api';
import PageHeader from '../components/PageHeader';
import { errorMessage } from '../utils';
import type { PlatformSettingsInput } from '../types';

const EMPTY_FORM: PlatformSettingsInput = {
  smtpHost: '',
  smtpPort: 587,
  smtpUsername: '',
  smtpPassword: '',
  smtpSecure: false,
  fromEmail: '',
  fromName: '衣橱小象',
};

export default function AdminSettingsPage() {
  const [form, setForm] = useState<PlatformSettingsInput>(EMPTY_FORM);
  const [passwordConfigured, setPasswordConfigured] = useState(false);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    let active = true;
    void api.admin.getSettings()
      .then((settings) => {
        if (!active) return;
        setForm({
          smtpHost: settings.smtpHost,
          smtpPort: settings.smtpPort || 587,
          smtpUsername: settings.smtpUsername,
          smtpPassword: '',
          smtpSecure: settings.smtpSecure,
          fromEmail: settings.fromEmail,
          fromName: settings.fromName || '衣橱小象',
        });
        setPasswordConfigured(settings.smtpPasswordConfigured);
      })
      .catch((loadError) => {
        if (active) setError(errorMessage(loadError));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const update = <K extends keyof PlatformSettingsInput>(key: K, value: PlatformSettingsInput[K]) => {
    setForm((current) => ({ ...current, [key]: value }));
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError('');
    setNotice('');
    setSubmitting(true);
    try {
      const settings = await api.admin.updateSettings(form);
      setPasswordConfigured(settings.smtpPasswordConfigured);
      setForm((current) => ({ ...current, smtpPassword: '' }));
      setNotice('平台邮箱设置已保存。');
    } catch (submitError) {
      setError(errorMessage(submitError));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div>
      <PageHeader
        eyebrow="ADMIN / PLATFORM"
        title="平台设置"
        description="配置找回密码邮件的发送邮箱。SMTP 密码只会写入服务器，不会回显。"
      />

      <form className="card max-w-3xl p-5 sm:p-7" onSubmit={submit}>
        {loading ? (
          <div className="space-y-3">
            <div className="skeleton h-12 rounded-2xl" />
            <div className="skeleton h-12 rounded-2xl" />
            <div className="skeleton h-12 rounded-2xl" />
          </div>
        ) : (
          <>
            <div className="grid gap-4 sm:grid-cols-[1fr_150px]">
              <div>
                <label className="label" htmlFor="smtp-host">SMTP 服务器</label>
                <input id="smtp-host" className="field" value={form.smtpHost} onChange={(event) => update('smtpHost', event.target.value)} placeholder="smtp.example.com" required />
              </div>
              <div>
                <label className="label" htmlFor="smtp-port">端口</label>
                <input id="smtp-port" className="field" type="number" min={1} max={65535} value={form.smtpPort} onChange={(event) => update('smtpPort', Number(event.target.value))} required />
              </div>
            </div>

            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <div>
                <label className="label" htmlFor="smtp-username">SMTP 用户名</label>
                <input id="smtp-username" className="field" value={form.smtpUsername} onChange={(event) => update('smtpUsername', event.target.value)} placeholder="通常是发件邮箱" autoComplete="username" />
              </div>
              <div>
                <label className="label" htmlFor="smtp-password">SMTP 密码</label>
                <input id="smtp-password" className="field" type="password" value={form.smtpPassword} onChange={(event) => update('smtpPassword', event.target.value)} placeholder={passwordConfigured ? '已配置，留空保持不变' : '输入 SMTP 密码'} autoComplete="new-password" />
              </div>
            </div>

            <label className="mt-4 flex items-center gap-3 rounded-2xl bg-cream-100 px-4 py-3 text-xs text-ink-700">
              <input type="checkbox" checked={form.smtpSecure} onChange={(event) => update('smtpSecure', event.target.checked)} className="h-4 w-4 accent-clay-500" />
              使用 SSL / TLS 直连（常见于 465 端口）
            </label>

            <div className="mt-6 border-t border-ink-900/[0.06] pt-6">
              <p className="mb-4 text-xs font-semibold text-ink-900">发件人信息</p>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="label" htmlFor="from-email">发件邮箱</label>
                  <input id="from-email" className="field" type="email" value={form.fromEmail} onChange={(event) => update('fromEmail', event.target.value)} placeholder="no-reply@example.com" required />
                </div>
                <div>
                  <label className="label" htmlFor="from-name">发件人名称</label>
                  <input id="from-name" className="field" value={form.fromName} onChange={(event) => update('fromName', event.target.value)} placeholder="衣橱小象" required />
                </div>
              </div>
            </div>

            {error && <p className="mt-5 rounded-2xl bg-rose-100 px-4 py-2.5 text-xs font-medium text-clay-600">{error}</p>}
            {notice && <p className="mt-5 rounded-2xl bg-sage-100 px-4 py-2.5 text-xs font-medium text-sage-700">{notice}</p>}

            <div className="mt-6 flex items-center justify-between gap-3">
              <p className="text-[10.5px] leading-relaxed text-ink-300">保存后，新生成的找回密码邮件会使用这组 SMTP 配置。</p>
              <button type="submit" className="btn-primary shrink-0" disabled={submitting}>{submitting ? '保存中…' : '保存设置'}</button>
            </div>
          </>
        )}
      </form>
    </div>
  );
}
