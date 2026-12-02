import { useState, type FormEvent } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useApp } from '../AppContext';
import { ArrowRightIcon, ElephantLogo } from '../components/Icons';
import { api } from '../api';
import { cn, errorMessage } from '../utils';

type Mode = 'login' | 'register' | 'forgot' | 'reset';

export default function AuthPage() {
  const { login, register, logout } = useApp();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const resetToken = searchParams.get('reset') ?? '';
  const [mode, setMode] = useState<Mode>(resetToken ? 'reset' : 'login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [inviteCode, setInviteCode] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const changeMode = (nextMode: Mode) => {
    setMode(nextMode);
    setError('');
    setNotice('');
    if (nextMode !== 'reset' && resetToken) setSearchParams({}, { replace: true });
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError('');
    setNotice('');
    setSubmitting(true);
    try {
      if (mode === 'login') {
        await login(email.trim(), password);
        navigate('/');
      } else if (mode === 'register') {
        await register({
          email: email.trim(),
          password,
          name: name.trim(),
          inviteCode: inviteCode.trim() || undefined,
        });
        navigate('/');
      } else if (mode === 'forgot') {
        const result = await api.auth.forgotPassword(email.trim());
        setNotice(result.message);
      } else {
        if (!resetToken) throw new Error('找回密码链接无效');
        if (password !== confirmPassword) throw new Error('两次输入的密码不一致');
        const result = await api.auth.resetPassword(resetToken, password);
        await logout();
        setNotice(result.message);
        setPassword('');
        setConfirmPassword('');
        setSearchParams({}, { replace: true });
        setMode('login');
      }
    } catch (submitError) {
      setError(errorMessage(submitError));
    } finally {
      setSubmitting(false);
    }
  };

  const isAccountMode = mode === 'login' || mode === 'register';
  const title = mode === 'login' ? '欢迎回来' : mode === 'register' ? '建立你的家庭衣橱' : mode === 'forgot' ? '找回密码' : '设置新密码';
  const description = mode === 'login'
    ? '登录后继续查看宝宝今天穿什么。'
    : mode === 'register'
      ? '第一次使用会自动创建家庭；有邀请码就加入家人的衣橱。'
      : mode === 'forgot'
        ? '输入注册邮箱，我们会发送一封找回密码邮件。'
        : '新密码至少 6 位，设置后即可重新登录。';

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden px-4 py-10">
      <div className="pointer-events-none absolute -left-20 top-10 h-72 w-72 rounded-full bg-clay-100 blur-3xl" />
      <div className="pointer-events-none absolute -right-16 bottom-0 h-80 w-80 rounded-full bg-sky-100 blur-3xl" />

      <div className="card relative grid w-full max-w-4xl overflow-hidden p-0 lg:grid-cols-[0.9fr_1.1fr]">
        <div className="relative hidden flex-col justify-between overflow-hidden bg-gradient-to-br from-cream-100 via-clay-100 to-rose-100 p-8 lg:flex">
          <div className="absolute -right-10 -top-10 h-40 w-40 rounded-full bg-white/40 blur-2xl" />
          <div>
            <div className="flex items-center gap-3">
              <ElephantLogo className="h-12 w-12" />
              <div>
                <div className="font-display text-xl leading-tight">衣橱小象</div>
                <div className="text-[9px] uppercase tracking-[0.24em] text-ink-300">ClosetEllie</div>
              </div>
            </div>
            <h1 className="mt-12 font-display text-[36px] leading-[1.15] tracking-tight text-ink-900">
              把每天穿什么，
              <br />
              变成一件轻松的小事。
            </h1>
            <p className="mt-4 max-w-xs text-[12.5px] leading-relaxed text-ink-500">
              一个家庭共享一个衣橱。爸爸妈妈、爷爷奶奶都能看到大宝和二宝的衣服，谁带娃都不用手忙脚乱。
            </p>
          </div>
          <div className="relative mt-10 space-y-2.5 text-[11px] text-ink-500">
            <p className="flex items-center gap-2"><span className="text-base">👶</span> 多宝宝独立衣橱，一键切换</p>
            <p className="flex items-center gap-2"><span className="text-base">👨‍👩‍👧</span> 家庭成员共享，邀请码加入</p>
            <p className="flex items-center gap-2"><span className="text-base">✨</span> 每天一套刚刚好的推荐</p>
          </div>
        </div>

        <div className="p-6 sm:p-9">
          <div className="mb-7 flex items-center gap-2 lg:hidden">
            <ElephantLogo className="h-9 w-9" />
            <div>
              <div className="font-display text-base leading-none">衣橱小象</div>
              <div className="mt-1 text-[8.5px] uppercase tracking-[0.22em] text-ink-300">ClosetEllie</div>
            </div>
          </div>

          {isAccountMode && (
            <div className="flex rounded-full bg-cream-100 p-1">
              {([
                { value: 'login', label: '登录' },
                { value: 'register', label: '注册' },
              ] as { value: 'login' | 'register'; label: string }[]).map((item) => (
                <button
                  key={item.value}
                  type="button"
                  onClick={() => changeMode(item.value)}
                  className={cn(
                    'flex-1 rounded-full px-4 py-2 text-xs font-semibold transition',
                    mode === item.value ? 'bg-white text-ink-900 shadow-sm' : 'text-ink-500 hover:text-ink-900',
                  )}
                >
                  {item.label}
                </button>
              ))}
            </div>
          )}

          <div className={cn(isAccountMode ? 'mt-7' : 'mt-2')}>
            <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-clay-500">
              {mode === 'forgot' || mode === 'reset' ? 'PASSWORD RECOVERY' : mode === 'login' ? 'WELCOME BACK' : 'CREATE ACCOUNT'}
            </p>
            <h2 className="mt-2 font-display text-[28px] leading-tight tracking-tight">{title}</h2>
            <p className="mt-1.5 text-[11.5px] leading-relaxed text-ink-500">{description}</p>
          </div>

          <form className="mt-6 space-y-3.5" onSubmit={submit}>
            {mode === 'register' && (
              <div>
                <label className="label" htmlFor="auth-name">你的称呼</label>
                <input id="auth-name" className="field" value={name} onChange={(event) => setName(event.target.value)} placeholder="比如：妈妈 / 爸爸 / 奶奶" autoComplete="name" maxLength={30} />
              </div>
            )}

            {mode !== 'reset' && (
              <div>
                <label className="label" htmlFor="auth-email">邮箱</label>
                <input id="auth-email" type="email" className="field" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com" autoComplete="email" required />
              </div>
            )}

            {mode !== 'forgot' && (
              <div>
                <label className="label" htmlFor="auth-password">{mode === 'reset' ? '新密码' : '密码'}</label>
                <input id="auth-password" type="password" className="field" value={password} onChange={(event) => setPassword(event.target.value)} placeholder="至少 6 位" autoComplete={mode === 'login' ? 'current-password' : 'new-password'} minLength={6} required />
              </div>
            )}

            {mode === 'reset' && (
              <div>
                <label className="label" htmlFor="auth-confirm-password">再次输入新密码</label>
                <input id="auth-confirm-password" type="password" className="field" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} placeholder="再输入一次" autoComplete="new-password" minLength={6} required />
              </div>
            )}

            {mode === 'register' && (
              <div>
                <label className="label" htmlFor="auth-invite">邀请码（选填）</label>
                <input id="auth-invite" className="field uppercase tracking-[0.18em]" value={inviteCode} onChange={(event) => setInviteCode(event.target.value.toUpperCase())} placeholder="有邀请码就填，没有会自动建家庭" maxLength={12} />
              </div>
            )}

            {error && <p className="rounded-2xl bg-rose-100 px-4 py-2.5 text-xs font-medium text-clay-600">{error}</p>}
            {notice && <p className="rounded-2xl bg-sage-100 px-4 py-2.5 text-xs font-medium text-sage-700">{notice}</p>}

            <button type="submit" className="btn-primary w-full !py-3" disabled={submitting}>
              {submitting ? '请稍候…' : mode === 'login' ? '登录' : mode === 'register' ? '创建家庭' : mode === 'forgot' ? '发送找回邮件' : '更新密码'}
              {!submitting && <ArrowRightIcon className="h-4 w-4" />}
            </button>
          </form>

          {mode === 'login' && (
            <button type="button" className="mt-4 w-full text-center text-[11px] text-ink-400 transition hover:text-clay-600" onClick={() => changeMode('forgot')}>
              忘记密码？
            </button>
          )}
          {(mode === 'forgot' || mode === 'reset') && (
            <button type="button" className="mt-4 w-full text-center text-[11px] text-ink-400 transition hover:text-clay-600" onClick={() => changeMode('login')}>
              返回登录
            </button>
          )}

          {isAccountMode && (
            <p className="mt-5 text-center text-[10px] leading-relaxed text-ink-300">
              登录即表示你同意家庭内共享宝宝衣物与穿搭记录。
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
