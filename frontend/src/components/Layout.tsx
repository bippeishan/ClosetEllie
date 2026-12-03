import { NavLink, Outlet } from 'react-router-dom';
import {
  BabyFaceIcon,
  CalendarIcon,
  ElephantLogo,
  HangerIcon,
  SparkleIcon,
  UsersIcon,
} from './Icons';
import { cn } from '../utils';
import { useApp } from '../AppContext';

const NAV_ITEMS: Array<{
  to: string;
  label: string;
  hint: string;
  icon: typeof SparkleIcon;
  adminOnly?: boolean;
}> = [
  { to: '/', label: '今日穿搭', hint: 'Daily look', icon: SparkleIcon },
  { to: '/closet', label: '我的衣橱', hint: 'Wardrobe', icon: HangerIcon },
  { to: '/outfits', label: '穿搭记录', hint: 'Diary', icon: CalendarIcon },
  { to: '/babies', label: '宝宝档案', hint: 'Little ones', icon: BabyFaceIcon },
  { to: '/family', label: '家庭', hint: 'Family', icon: UsersIcon },
  { to: '/admin/console', label: '运营后台', hint: 'Console', icon: UsersIcon, adminOnly: true },
  { to: '/admin/settings', label: '平台设置', hint: 'Admin', icon: UsersIcon, adminOnly: true },
];

function NavItems({ mobile = false, showAdmin = false }: { mobile?: boolean; showAdmin?: boolean }) {
  const items = NAV_ITEMS.filter((item) => !item.adminOnly || showAdmin);
  return (
    <>
      {items.map((item) => {
        const Icon = item.icon;
        return (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.to === '/'}
            className={({ isActive }) =>
              cn(
                'group flex items-center gap-3 rounded-2xl transition',
                mobile
                  ? 'flex-col gap-1 rounded-xl px-2 py-2 text-[10px]'
                  : 'px-4 py-3 text-sm',
                isActive
                  ? mobile
                    ? 'text-clay-600'
                    : 'bg-ink-900 text-cream-50 shadow-[0_16px_30px_-20px_rgba(47,42,38,0.9)]'
                  : mobile
                    ? 'text-ink-500'
                    : 'text-ink-500 hover:bg-white/70 hover:text-ink-900',
              )
            }
          >
            {({ isActive }) => (
              <>
                <span
                  className={cn(
                    'flex items-center justify-center rounded-xl transition',
                    mobile ? 'h-6 w-6' : 'h-8 w-8',
                    !mobile && isActive ? 'bg-white/15 text-cream-50' : 'text-inherit',
                  )}
                >
                  <Icon className={mobile ? 'h-[18px] w-[18px]' : 'h-[18px] w-[18px]'} />
                </span>
                <span className={cn('flex flex-col', mobile && 'items-center')}>
                  <span className={cn('font-medium', mobile && (isActive ? 'font-semibold' : ''))}>
                    {item.label}
                  </span>
                  {!mobile && (
                    <span className={cn('text-[10px] tracking-wide', isActive ? 'text-cream-300' : 'text-ink-300')}>
                      {item.hint}
                    </span>
                  )}
                </span>
              </>
            )}
          </NavLink>
        );
      })}
    </>
  );
}

export default function Layout() {
  const { user, family, selectedBaby, logout, yuanbao } = useApp();

  return (
    <div className="min-h-screen">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[252px] flex-col border-r border-ink-900/[0.06] bg-white/55 px-6 py-8 backdrop-blur-md lg:flex">
        <div className="flex items-center gap-3 px-2">
          <ElephantLogo className="h-11 w-11 drop-shadow-sm" />
          <div>
            <div className="font-display text-lg leading-tight tracking-tight">衣橱小象</div>
            <div className="text-[10px] font-medium uppercase tracking-[0.22em] text-ink-300">
              ClosetEllie
            </div>
          </div>
        </div>

        <nav className="mt-10 flex flex-col gap-1.5">
          <NavItems showAdmin={Boolean(user?.isPlatformAdmin)} />
        </nav>

        <div className="mt-auto">
          {user && (
            <div className="mb-3 flex items-center gap-2.5 rounded-2xl border border-ink-900/[0.06] bg-white/60 p-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-cream-100 text-lg">
                {user.avatar}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[11.5px] font-semibold text-ink-900">{user.name}</p>
                <p className="truncate text-[9.5px] text-ink-300">{family?.name ?? '我的家庭'}</p>
              </div>
              <button
                type="button"
                onClick={() => void logout()}
                className="text-[9.5px] text-ink-400 transition hover:text-clay-500"
              >
                退出
              </button>
            </div>
          )}
              <div className="mb-3 flex items-center justify-between rounded-2xl border border-butter-300/60 bg-butter-100/60 px-3 py-2.5">
                <span className="text-[10px] font-medium text-amber-800">🪙 元宝余额</span>
                <span className="text-sm font-semibold tabular-nums text-amber-900">{yuanbao?.balance ?? 0}</span>
              </div>

          <div className="relative overflow-hidden rounded-[24px] border border-clay-200/70 bg-gradient-to-br from-cream-100 via-clay-100 to-rose-100 p-5">
            <div className="absolute -right-3 -top-4 h-20 w-20 rounded-full bg-white/40 blur-xl" />
            <ElephantLogo className="animate-floaty mb-3 h-12 w-12" />
            <p className="font-display text-[15px] leading-snug text-ink-900">
              衣服会说话，
              <br />
              今天听它们的。
            </p>
            <p className="mt-2 text-[11px] leading-relaxed text-ink-500">
              {selectedBaby ? `${selectedBaby.name} 的衣橱已经准备好啦。` : '先添加一位宝宝，开始整理衣橱吧。'}
            </p>
          </div>
          <p className="mt-4 px-2 text-[10px] tracking-wide text-ink-300">
            Make everyday dressing a little ritual.
          </p>
        </div>
      </aside>

      <div className="lg:pl-[252px]">
        <header className="sticky top-0 z-20 flex items-center justify-between border-b border-ink-900/[0.05] bg-cream-50/80 px-4 py-3 backdrop-blur-md lg:hidden">
          <div className="flex items-center gap-2.5">
            <ElephantLogo className="h-8 w-8" />
            <div>
              <div className="font-display text-[15px] leading-none">衣橱小象</div>
              <div className="mt-0.5 text-[9px] uppercase tracking-[0.2em] text-ink-300">ClosetEllie</div>
            </div>
          </div>
          <div className="flex items-center gap-2.5">
            <span className="rounded-full border border-butter-300/60 bg-butter-100/70 px-2.5 py-1 text-[10px] font-medium text-amber-800">🪙 {yuanbao?.balance ?? 0}</span>
            {selectedBaby && (
            <div className="flex items-center gap-1.5 rounded-full border border-ink-900/10 bg-white/70 px-2.5 py-1.5 text-xs text-ink-700">
              <span className="text-base leading-none">{selectedBaby.avatar}</span>
              {selectedBaby.name}
            </div>
            )}
          </div>

        </header>

        <main className="mx-auto w-full max-w-[1180px] px-4 pb-28 pt-6 sm:px-6 lg:px-10 lg:pb-16 lg:pt-10">
          <Outlet />
        </main>
      </div>

      <nav className={cn(
        'fixed inset-x-3 bottom-3 z-40 grid gap-1 rounded-[22px] border border-ink-900/[0.07] bg-white/90 px-1.5 py-1.5 shadow-[0_18px_40px_-20px_rgba(47,42,38,0.45)] backdrop-blur-md lg:hidden',
        user?.isPlatformAdmin ? 'grid-cols-6' : 'grid-cols-5',
      )}>
        <NavItems mobile showAdmin={Boolean(user?.isPlatformAdmin)} />
      </nav>
    </div>
  );
}
