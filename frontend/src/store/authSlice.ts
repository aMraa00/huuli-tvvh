import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type { User } from '@/types';

interface AuthState {
  user: User | null;
  accessToken: string | null;
  /** Апп ачаалахад refresh оролдлого дууссан эсэх */
  initialized: boolean;
}

const initialState: AuthState = { user: null, accessToken: null, initialized: false };

export const SESSION_HINT = 'sa_has_session';
export const CSRF_FALLBACK = 'sa_csrf_token';

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    setSession(state, action: PayloadAction<{ accessToken: string; user: User; csrfToken?: string }>) {
      state.accessToken = action.payload.accessToken;
      state.user = action.payload.user;
      state.initialized = true;
      try {
        localStorage.setItem(SESSION_HINT, '1');
        if (action.payload.csrfToken) localStorage.setItem(CSRF_FALLBACK, action.payload.csrfToken);
      } catch {
        /* хувийн горимд localStorage хаалттай байж болно */
      }
    },
    setUser(state, action: PayloadAction<User>) {
      state.user = action.payload;
    },
    clearSession(state) {
      state.accessToken = null;
      state.user = null;
      state.initialized = true;
      try {
        localStorage.removeItem(SESSION_HINT);
        localStorage.removeItem(CSRF_FALLBACK);
      } catch {
        /* ignore */
      }
    },
    markInitialized(state) {
      state.initialized = true;
    }
  }
});

export const { setSession, setUser, clearSession, markInitialized } = authSlice.actions;
export default authSlice.reducer;
