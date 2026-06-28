import { createSlice, createAsyncThunk, PayloadAction } from '@reduxjs/toolkit';
import { UserDTO, LoginResponse, AuthMeResponse } from 'shared-types';
import { api } from '../services/api.js';
import axios from 'axios';

interface AuthState {
  user: UserDTO | null;
  isAuthenticated: boolean;
  loading: boolean;
  initialized: boolean;
  error: string | null;
}

const initialState: AuthState = {
  user: null,
  isAuthenticated: false,
  loading: false,
  initialized: false,
  error: null,
};

export const login = createAsyncThunk(
  'auth/login',
  async (credentials: { email: string; passwordPlain: string }, { rejectWithValue }) => {
    try {
      const response = await api.post<LoginResponse>('/auth/login', {
        email: credentials.email,
        password: credentials.passwordPlain,
      });
      return response.data.user;
    } catch (err: any) {
      if (axios.isAxiosError(err) && err.response) {
        const msg = (err.response.data as any)?.message || 'Login failed';
        return rejectWithValue(msg);
      }
      return rejectWithValue('Network error');
    }
  }
);

export const logout = createAsyncThunk('auth/logout', async (_, { rejectWithValue }) => {
  try {
    await api.post('/auth/logout');
    return null;
  } catch (err: any) {
    if (axios.isAxiosError(err) && err.response) {
      const msg = (err.response.data as any)?.message || 'Logout failed';
      return rejectWithValue(msg);
    }
    return rejectWithValue('Network error');
  }
});

export const fetchMe = createAsyncThunk('auth/fetchMe', async (_, { rejectWithValue }) => {
  try {
    const response = await api.get<AuthMeResponse>('/auth/me');
    return response.data.user;
  } catch (err: any) {
    // 401 is expected if not logged in, return null without error
    if (axios.isAxiosError(err) && err.response?.status === 401) {
      return null;
    }
    return rejectWithValue('Session check failed');
  }
});

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    clearError(state) {
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    // Login
    builder.addCase(login.pending, (state) => {
      state.loading = true;
      state.error = null;
    });
    builder.addCase(login.fulfilled, (state, action: PayloadAction<UserDTO>) => {
      state.loading = false;
      state.user = action.payload;
      state.isAuthenticated = true;
    });
    builder.addCase(login.rejected, (state, action) => {
      state.loading = false;
      state.error = action.payload as string;
      state.user = null;
      state.isAuthenticated = false;
    });

    // Logout
    builder.addCase(logout.fulfilled, (state) => {
      state.user = null;
      state.isAuthenticated = false;
      state.loading = false;
      state.error = null;
    });

    // Fetch Me
    builder.addCase(fetchMe.pending, (state) => {
      state.loading = true;
    });
    builder.addCase(fetchMe.fulfilled, (state, action: PayloadAction<UserDTO | null>) => {
      state.loading = false;
      state.initialized = true;
      state.user = action.payload;
      state.isAuthenticated = action.payload !== null;
    });
    builder.addCase(fetchMe.rejected, (state) => {
      state.loading = false;
      state.initialized = true;
      state.user = null;
      state.isAuthenticated = false;
    });
  },
});

export const { clearError } = authSlice.actions;
export default authSlice.reducer;
