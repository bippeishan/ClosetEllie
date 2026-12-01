import { BrowserRouter, Link, Route, Routes } from 'react-router-dom';
import { AppProvider } from './AppContext';
import Layout from './components/Layout';
import BabiesPage from './pages/BabiesPage';
import ClosetPage from './pages/ClosetPage';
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

export default function App() {
  return (
    <BrowserRouter>
      <AppProvider>
        <Routes>
          <Route element={<Layout />}>
            <Route index element={<HomePage />} />
            <Route path="/closet" element={<ClosetPage />} />
            <Route path="/outfits" element={<OutfitsPage />} />
            <Route path="/babies" element={<BabiesPage />} />
            <Route path="*" element={<NotFoundPage />} />
          </Route>
        </Routes>
      </AppProvider>
    </BrowserRouter>
  );
}
