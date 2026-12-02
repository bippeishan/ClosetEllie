import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { api } from './api';
import type { Baby, Family, User, YuanbaoAccount } from './types';
import { errorMessage } from './utils';
import { CheckIcon, CloseIcon } from './components/Icons';

type ToastTone = 'success' | 'error' | 'info';

interface Toast {
  id: number;
  message: string;
  tone: ToastTone;
}

interface AppContextValue {
  user: User | null;
  yuanbao: YuanbaoAccount | null;
  family: Family | null;
  authLoading: boolean;
  babies: Baby[];
  loadingBabies: boolean;
  selectedBabyId: string;
  selectedBaby: Baby | undefined;
  setSelectedBabyId: (id: string) => void;
  refreshBabies: () => Promise<void>;
  refreshFamily: () => Promise<void>;
  login: (email: string, password: string) => Promise<void>;
  register: (input: { email: string; password: string; name: string; inviteCode?: string }) => Promise<void>;
  logout: () => Promise<void>;
  notify: (message: string, tone?: ToastTone) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [yuanbao, setYuanbao] = useState<YuanbaoAccount | null>(null);
  const [family, setFamily] = useState<Family | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [babies, setBabies] = useState<Baby[]>([]);
  const [loadingBabies, setLoadingBabies] = useState(true);
  const [selectedBabyId, setSelectedBabyId] = useState('');
  const [toasts, setToasts] = useState<Toast[]>([]);
  const toastId = useRef(0);

  const dismiss = useCallback((id: number) => {
    setToasts((current) => current.filter((toast) => toast.id !== id));
  }, []);

  const notify = useCallback(
    (message: string, tone: ToastTone = 'success') => {
      const id = ++toastId.current;
      setToasts((current) => [...current.slice(-2), { id, message, tone }]);
      window.setTimeout(() => dismiss(id), 3200);
    },
    [dismiss],
  );

  const refreshBabies = useCallback(async () => {
    if (!user) {
      setBabies([]);
      return;
    }
    try {
      setBabies(await api.babies.list());
    } catch (error) {
      notify(errorMessage(error), 'error');
    }
  }, [user, notify]);

  const refreshFamily = useCallback(async () => {
    if (!user) return;
    try {
      const data = await api.family.get();
      setFamily(data.family);
    } catch (error) {
      notify(errorMessage(error), 'error');
    }
  }, [user, notify]);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const payload = await api.auth.session();
        if (!cancelled && payload.user && payload.family) {
          setUser(payload.user);
          setFamily(payload.family);
          void api.yuanbao.account().then(setYuanbao).catch(() => undefined);
        }
      } catch {
        // 401 is the normal logged-out state.
      } finally {
        if (!cancelled) setAuthLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      setBabies([]);
      setLoadingBabies(false);
      return;
    }
    setLoadingBabies(true);
    void refreshBabies().finally(() => setLoadingBabies(false));
  }, [user, authLoading, refreshBabies]);

  useEffect(() => {
    if (!family) {
      setSelectedBabyId('');
      return;
    }
    setSelectedBabyId(localStorage.getItem(`closetellie.baby.${family.id}`) ?? '');
  }, [family?.id]);

  useEffect(() => {
    if (!family) return;
    if (selectedBabyId) {
      localStorage.setItem(`closetellie.baby.${family.id}`, selectedBabyId);
    } else {
      localStorage.removeItem(`closetellie.baby.${family.id}`);
    }
  }, [selectedBabyId, family?.id]);

  useEffect(() => {
    if (!user) return;
    if (babies.length === 0) {
      if (selectedBabyId) setSelectedBabyId('');
      return;
    }
    if (!babies.some((baby) => baby.id === selectedBabyId)) {
      setSelectedBabyId(babies[0].id);
    }
  }, [babies, selectedBabyId, user]);

  const login = useCallback(async (email: string, password: string) => {
    const payload = await api.auth.login({ email, password });
    setUser(payload.user);
    setFamily(payload.family);
    setYuanbao(await api.yuanbao.account());
  }, []);

  const register = useCallback(
    async (input: { email: string; password: string; name: string; inviteCode?: string }) => {
      const payload = await api.auth.register(input);
      setUser(payload.user);
      setFamily(payload.family);
      setYuanbao(await api.yuanbao.account());
    },
    [],
  );

  const logout = useCallback(async () => {
    try {
      await api.auth.logout();
    } finally {
      setUser(null);
      setFamily(null);
      setYuanbao(null);
      setBabies([]);
      setSelectedBabyId('');
    }
  }, []);

  const selectedBaby = useMemo(
    () => babies.find((baby) => baby.id === selectedBabyId),
    [babies, selectedBabyId],
  );

  const value = useMemo<AppContextValue>(
    () => ({
      user,
      yuanbao,
      family,
      authLoading,
      babies,
      loadingBabies,
      selectedBabyId,
      selectedBaby,
      setSelectedBabyId,
      refreshBabies,
      refreshFamily,
      login,
      register,
      logout,
      notify,
    }),
    [
      user,
      yuanbao,
      family,
      authLoading,
      babies,
      loadingBabies,
      selectedBabyId,
      selectedBaby,
      refreshBabies,
      refreshFamily,
      login,
      register,
      logout,
      notify,
    ],
  );

  return (
    <AppContext.Provider value={value}>
      {children}
      <div className="pointer-events-none fixed bottom-6 left-1/2 z-[100] flex w-full max-w-sm -translate-x-1/2 flex-col items-center gap-2 px-4">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className="animate-toast pointer-events-auto flex w-full items-center gap-3 rounded-2xl border border-ink-900/10 bg-ink-900 px-4 py-3 text-sm text-cream-50 shadow-xl"
          >
            <span
              className={
                toast.tone === 'error'
                  ? 'flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-rose-400/25 text-rose-200'
                  : 'flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-sage-500/30 text-sage-200'
              }
            >
              {toast.tone === 'error' ? <CloseIcon className="h-3.5 w-3.5" /> : <CheckIcon className="h-3.5 w-3.5" />}
            </span>
            <span className="flex-1 leading-snug">{toast.message}</span>
            <button
              type="button"
              onClick={() => dismiss(toast.id)}
              className="text-cream-300 transition hover:text-white"
              aria-label="关闭提示"
            >
              <CloseIcon className="h-4 w-4" />
            </button>
          </div>
        ))}
      </div>
    </AppContext.Provider>
  );
}

export function useApp(): AppContextValue {
  const context = useContext(AppContext);
  if (!context) throw new Error('useApp must be used inside AppProvider');
  return context;
}
