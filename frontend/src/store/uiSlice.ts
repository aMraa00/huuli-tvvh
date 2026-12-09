import { createSlice, nanoid, type PayloadAction } from '@reduxjs/toolkit';

export interface Toast {
  id: string;
  kind: 'success' | 'error' | 'info';
  message: string;
}

export interface ReaderPrefs {
  fontSize: number;
  lineHeight: number;
  theme: 'light' | 'dark' | 'sepia';
  ttsRate: number;
}

export type AppTheme = 'system' | 'light' | 'dark';

interface UiState {
  toasts: Toast[];
  online: boolean;
  pendingSync: number;
  reader: ReaderPrefs;
  animations: boolean;
  theme: AppTheme;
}

const READER_KEY = 'sa_reader_prefs';
/** index.html дахь анивчихаас сэргийлэх скрипт ижил түлхүүрийг уншина. */
export const THEME_KEY = 'sa_theme';

function loadTheme(): AppTheme {
  try {
    const t = localStorage.getItem(THEME_KEY);
    return t === 'light' || t === 'dark' ? t : 'system';
  } catch {
    return 'system';
  }
}

function loadReader(): ReaderPrefs {
  const def: ReaderPrefs = { fontSize: 18, lineHeight: 1.7, theme: 'light', ttsRate: 1 };
  try {
    const raw = localStorage.getItem(READER_KEY);
    if (!raw) return def;
    const p = JSON.parse(raw) as Partial<ReaderPrefs>;
    return {
      fontSize: Math.min(26, Math.max(16, Number(p.fontSize) || def.fontSize)),
      lineHeight: Math.min(2.4, Math.max(1.2, Number(p.lineHeight) || def.lineHeight)),
      theme: p.theme === 'dark' || p.theme === 'sepia' ? p.theme : 'light',
      ttsRate: Math.min(2, Math.max(0.5, Number(p.ttsRate) || 1))
    };
  } catch {
    return def;
  }
}

const initialState: UiState = {
  toasts: [],
  online: typeof navigator === 'undefined' ? true : navigator.onLine,
  pendingSync: 0,
  reader: loadReader(),
  animations: typeof window === 'undefined' || !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches,
  theme: loadTheme()
};

const uiSlice = createSlice({
  name: 'ui',
  initialState,
  reducers: {
    pushToast: {
      reducer(state, action: PayloadAction<Toast>) {
        state.toasts.push(action.payload);
        if (state.toasts.length > 4) state.toasts.shift();
      },
      prepare(kind: Toast['kind'], message: string) {
        return { payload: { id: nanoid(), kind, message } };
      }
    },
    dismissToast(state, action: PayloadAction<string>) {
      state.toasts = state.toasts.filter((t) => t.id !== action.payload);
    },
    setOnline(state, action: PayloadAction<boolean>) {
      state.online = action.payload;
    },
    setPendingSync(state, action: PayloadAction<number>) {
      state.pendingSync = action.payload;
    },
    setReader(state, action: PayloadAction<Partial<ReaderPrefs>>) {
      state.reader = { ...state.reader, ...action.payload };
      state.reader.fontSize = Math.min(26, Math.max(16, state.reader.fontSize));
      try {
        localStorage.setItem(READER_KEY, JSON.stringify(state.reader));
      } catch {
        /* ignore */
      }
    },
    setAnimations(state, action: PayloadAction<boolean>) {
      state.animations = action.payload;
    },
    setTheme(state, action: PayloadAction<AppTheme>) {
      state.theme = action.payload;
      try {
        if (action.payload === 'system') localStorage.removeItem(THEME_KEY);
        else localStorage.setItem(THEME_KEY, action.payload);
      } catch {
        /* ignore */
      }
    }
  }
});

export const { pushToast, dismissToast, setOnline, setPendingSync, setReader, setAnimations, setTheme } = uiSlice.actions;
export default uiSlice.reducer;
