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
import type { Baby } from './types';
import { errorMessage } from './utils';
import { CheckIcon, CloseIcon } from './components/Icons';

type ToastTone = 'success' | 'error' | 'info';

interface Toast {
  id: number;
  message: string;
  tone: ToastTone;
}

interface AppContextValue {
  babies: Baby[];
  loadingBabies: boolean;
  selectedBabyId: string;
  selectedBaby: Baby | undefined;
  setSelectedBabyId: (id: string) => void;
  refreshBabies: () => Promise<void>;
  notify: (message: string, tone?: ToastTone) => void;
}

const AppContext = createContext<AppContextValue | null>(null);
const STORAGE_KEY = 'closetellie.selectedBaby';

export function AppProvider({ children }: { children: ReactNode }) {
  const [babies, setBabies] = useState<Baby[]>([]);
  const [loadingBabies, setLoadingBabies] = useState(true);
  const [selectedBabyId, setSelectedBabyId] = useState<string>(
    () => localStorage.getItem(STORAGE_KEY) ?? '',
  );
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
    try {
      const list = await api.babies.list();
      setBabies(list);
    } catch (error) {
      notify(errorMessage(error), 'error');
    }
  }, [notify]);

  useEffect(() => {
    void refreshBabies().finally(() => setLoadingBabies(false));
  }, [refreshBabies]);

  useEffect(() => {
    if (babies.length === 0) {
      if (selectedBabyId) setSelectedBabyId('');
      return;
    }
    if (!babies.some((baby) => baby.id === selectedBabyId)) {
      setSelectedBabyId(babies[0].id);
    }
  }, [babies, selectedBabyId]);

  useEffect(() => {
    if (selectedBabyId) {
      localStorage.setItem(STORAGE_KEY, selectedBabyId);
    } else {
      localStorage.removeItem(STORAGE_KEY);
    }
  }, [selectedBabyId]);

  const selectedBaby = useMemo(
    () => babies.find((baby) => baby.id === selectedBabyId),
    [babies, selectedBabyId],
  );

  const value = useMemo<AppContextValue>(
    () => ({
      babies,
      loadingBabies,
      selectedBabyId,
      selectedBaby,
      setSelectedBabyId,
      refreshBabies,
      notify,
    }),
    [babies, loadingBabies, selectedBabyId, selectedBaby, refreshBabies, notify],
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
