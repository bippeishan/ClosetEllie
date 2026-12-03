import { BrowserRouter, Link, Route, Routes, useLocation } from 'react-router-dom';
import { AppProvider, useApp } from './AppContext';
import Layout from './components/Layout';
import { ElephantLogo } from './components/Icons';
import AdminSettingsPage from './pages/AdminSettingsPage';
import AdminConsolePage from './pages/AdminConsolePage';
import AuthPage from './pages/AuthPage';
import BabiesPage from './pages/BabiesPage';
import ClosetPage from './pages/ClosetPage';
import FamilyPage from './pages/FamilyPage';
import HomePage from './pages/HomePage';
import OutfitsPage from './pages/OutfitsPage';

function NotFoundPage() {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center text-center">
      <div className="animate-floaty mb-5 flex h-20 w-20 items-center justify-center rounded-full bg-cream-100 text-4xl">
        🐘
      </div>
      <h1 className="font-display text-3xl tracking-tight">走丢了一小步</h1>
      <p className="mt-2 text-sm text-ink-500">这里没有衣服，也没有小象。</p>
      <Link to="/" className="btn-primary mt-6">
        回到今日穿搭
      </Link>
    </div>
  );
}

function AppContent() {
  const { user, authLoading } = useApp();
  const location = useLocation();
  const resettingPassword = new URLSearchParams(location.search).has('reset');

  if (authLoading) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4">
        <ElephantLogo className="animate-floaty h-16 w-16" />
        <p className="text-xs tracking-wide text-ink-300">正在打开衣橱…</p>
      </div>
    );
  }

  if (!user || resettingPassword) return <AuthPage />;

  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<HomePage />} />
        <Route path="/closet" element={<ClosetPage />} />
        <Route path="/outfits" element={<OutfitsPage />} />
        <Route path="/babies" element={<BabiesPage />} />
        <Route path="/family" element={<FamilyPage />} />
        <Route path="/admin/settings" element={<AdminSettingsPage />} />
        <Route path="/admin/console" element={<AdminConsolePage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AppProvider>
        <AppContent />
      </AppProvider>
    </BrowserRouter>
  );
}
