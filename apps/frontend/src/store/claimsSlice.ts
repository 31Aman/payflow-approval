import { createSlice, createAsyncThunk, PayloadAction } from '@reduxjs/toolkit';
import { ExpenseClaimDTO, AuditTrailDTO, ClaimStatus } from 'shared-types';
import { api } from '../services/api.js';
import axios from 'axios';

interface ClaimsState {
  claims: ExpenseClaimDTO[];
  total: number;
  loading: boolean;
  actionLoading: Record<string, boolean>; // tracks operation spinner by claimId
  currentClaim: ExpenseClaimDTO | null;
  auditTrails: AuditTrailDTO[];
  error: string | null;
  successMessage: string | null;
}

const initialState: ClaimsState = {
  claims: [],
  total: 0,
  loading: false,
  actionLoading: {},
  currentClaim: null,
  auditTrails: [],
  error: null,
  successMessage: null,
};

// Async Thunks
export const fetchClaims = createAsyncThunk(
  'claims/fetchAll',
  async (params: { status?: ClaimStatus; page?: number; limit?: number } | undefined, { rejectWithValue }) => {
    try {
      const response = await api.get<{ claims: ExpenseClaimDTO[]; total: number; page: number; limit: number }>(
        '/claims',
        { params }
      );
      return response.data;
    } catch (err: any) {
      if (axios.isAxiosError(err) && err.response) {
        return rejectWithValue((err.response.data as any).message || 'Failed to fetch claims');
      }
      return rejectWithValue('Network error');
    }
  }
);

export const fetchClaimById = createAsyncThunk(
  'claims/fetchById',
  async (id: string, { rejectWithValue }) => {
    try {
      const response = await api.get<ExpenseClaimDTO>(`/claims/${id}`);
      return response.data;
    } catch (err: any) {
      if (axios.isAxiosError(err) && err.response) {
        return rejectWithValue((err.response.data as any).message || 'Claim not found');
      }
      return rejectWithValue('Network error');
    }
  }
);

export const fetchAuditTrail = createAsyncThunk(
  'claims/fetchAuditTrail',
  async (id: string, { rejectWithValue }) => {
    try {
      const response = await api.get<{ audits: AuditTrailDTO[] }>(`/claims/${id}/audit`);
      return response.data.audits;
    } catch (err: any) {
      if (axios.isAxiosError(err) && err.response) {
        return rejectWithValue((err.response.data as any).message || 'Failed to load audit history');
      }
      return rejectWithValue('Network error');
    }
  }
);

export const createClaim = createAsyncThunk(
  'claims/create',
  async (claim: { amount: number; category: string; description: string }, { rejectWithValue }) => {
    try {
      const response = await api.post<ExpenseClaimDTO>('/claims', claim);
      return response.data;
    } catch (err: any) {
      if (axios.isAxiosError(err) && err.response) {
        return rejectWithValue((err.response.data as any).message || 'Failed to create claim');
      }
      return rejectWithValue('Network error');
    }
  }
);

export const editClaim = createAsyncThunk(
  'claims/edit',
  async (params: { id: string; amount?: number; category?: string; description?: string; version: number }, { rejectWithValue }) => {
    try {
      const response = await api.put<ExpenseClaimDTO>(`/claims/${params.id}`, {
        amount: params.amount,
        category: params.category,
        description: params.description,
        version: params.version,
      });
      return response.data;
    } catch (err: any) {
      if (axios.isAxiosError(err) && err.response) {
        return rejectWithValue((err.response.data as any).message || 'Failed to update claim');
      }
      return rejectWithValue('Network error');
    }
  }
);

export const submitClaim = createAsyncThunk(
  'claims/submit',
  async (params: { id: string; version: number; note?: string }, { rejectWithValue }) => {
    try {
      const response = await api.post<ExpenseClaimDTO>(`/claims/${params.id}/submit`, {
        version: params.version,
        note: params.note,
      });
      return response.data;
    } catch (err: any) {
      if (axios.isAxiosError(err) && err.response) {
        return rejectWithValue((err.response.data as any).message || 'Submission failed');
      }
      return rejectWithValue('Network error');
    }
  }
);

export const approveClaim = createAsyncThunk(
  'claims/approve',
  async (params: { id: string; version: number; note?: string }, { rejectWithValue }) => {
    try {
      const response = await api.post<ExpenseClaimDTO>(`/claims/${params.id}/approve`, {
        version: params.version,
        note: params.note,
      });
      return response.data;
    } catch (err: any) {
      if (axios.isAxiosError(err) && err.response) {
        return rejectWithValue((err.response.data as any).message || 'Approval failed');
      }
      return rejectWithValue('Network error');
    }
  }
);

export const rejectClaim = createAsyncThunk(
  'claims/reject',
  async (params: { id: string; version: number; note?: string }, { rejectWithValue }) => {
    try {
      const response = await api.post<ExpenseClaimDTO>(`/claims/${params.id}/reject`, {
        version: params.version,
        note: params.note,
      });
      return response.data;
    } catch (err: any) {
      if (axios.isAxiosError(err) && err.response) {
        return rejectWithValue((err.response.data as any).message || 'Rejection failed');
      }
      return rejectWithValue('Network error');
    }
  }
);

export const payClaim = createAsyncThunk(
  'claims/pay',
  async (params: { id: string; version: number; note?: string }, { rejectWithValue }) => {
    try {
      const response = await api.post<ExpenseClaimDTO>(`/claims/${params.id}/pay`, {
        version: params.version,
        note: params.note,
      });
      return response.data;
    } catch (err: any) {
      if (axios.isAxiosError(err) && err.response) {
        return rejectWithValue((err.response.data as any).message || 'Payment failed');
      }
      return rejectWithValue('Network error');
    }
  }
);

const claimsSlice = createSlice({
  name: 'claims',
  initialState,
  reducers: {
    clearSuccess(state) {
      state.successMessage = null;
    },
    clearError(state) {
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    // Fetch claims
    builder.addCase(fetchClaims.pending, (state) => {
      state.loading = true;
      state.error = null;
    });
    builder.addCase(fetchClaims.fulfilled, (state, action) => {
      state.loading = false;
      state.claims = action.payload.claims;
      state.total = action.payload.total;
    });
    builder.addCase(fetchClaims.rejected, (state, action) => {
      state.loading = false;
      state.error = action.payload as string;
    });

    // Fetch claim details
    builder.addCase(fetchClaimById.pending, (state) => {
      state.loading = true;
      state.currentClaim = null;
    });
    builder.addCase(fetchClaimById.fulfilled, (state, action: PayloadAction<ExpenseClaimDTO>) => {
      state.loading = false;
      state.currentClaim = action.payload;
    });
    builder.addCase(fetchClaimById.rejected, (state, action) => {
      state.loading = false;
      state.error = action.payload as string;
    });

    // Fetch Audit trails
    builder.addCase(fetchAuditTrail.fulfilled, (state, action: PayloadAction<AuditTrailDTO[]>) => {
      state.auditTrails = action.payload;
    });

    // Create Claim
    builder.addCase(createClaim.fulfilled, (state, action: PayloadAction<ExpenseClaimDTO>) => {
      state.claims.unshift(action.payload);
      state.successMessage = 'Claim created successfully';
    });
    builder.addCase(createClaim.rejected, (state, action) => {
      state.error = action.payload as string;
    });

    // Edit claim
    builder.addCase(editClaim.fulfilled, (state, action: PayloadAction<ExpenseClaimDTO>) => {
      const idx = state.claims.findIndex(c => c.id === action.payload.id);
      if (idx !== -1) {
        state.claims[idx] = { ...state.claims[idx], ...action.payload };
      }
      if (state.currentClaim && state.currentClaim.id === action.payload.id) {
        state.currentClaim = { ...state.currentClaim, ...action.payload };
      }
      state.successMessage = 'Draft updated successfully';
    });
    builder.addCase(editClaim.rejected, (state, action) => {
      state.error = action.payload as string;
    });

    // Submit claim
    builder.addCase(submitClaim.pending, (state, action) => {
      state.actionLoading[action.meta.arg.id] = true;
      state.error = null;
    });
    builder.addCase(submitClaim.fulfilled, (state, action: PayloadAction<ExpenseClaimDTO>) => {
      state.actionLoading[action.payload.id] = false;
      const idx = state.claims.findIndex(c => c.id === action.payload.id);
      if (idx !== -1) {
        state.claims[idx] = { ...state.claims[idx], ...action.payload };
      }
      if (state.currentClaim && state.currentClaim.id === action.payload.id) {
        state.currentClaim = { ...state.currentClaim, ...action.payload };
      }
      state.successMessage = 'Claim submitted successfully';
    });
    builder.addCase(submitClaim.rejected, (state, action) => {
      if (action.meta.arg.id) {
        state.actionLoading[action.meta.arg.id] = false;
      }
      state.error = action.payload as string;
    });

    // Approve claim
    builder.addCase(approveClaim.pending, (state, action) => {
      state.actionLoading[action.meta.arg.id] = true;
      state.error = null;
    });
    builder.addCase(approveClaim.fulfilled, (state, action: PayloadAction<ExpenseClaimDTO>) => {
      state.actionLoading[action.payload.id] = false;
      const idx = state.claims.findIndex(c => c.id === action.payload.id);
      if (idx !== -1) {
        state.claims[idx] = { ...state.claims[idx], ...action.payload };
      }
      if (state.currentClaim && state.currentClaim.id === action.payload.id) {
        state.currentClaim = { ...state.currentClaim, ...action.payload };
      }
      state.successMessage = 'Claim approved successfully';
    });
    builder.addCase(approveClaim.rejected, (state, action) => {
      if (action.meta.arg.id) {
        state.actionLoading[action.meta.arg.id] = false;
      }
      state.error = action.payload as string;
    });

    // Reject claim
    builder.addCase(rejectClaim.pending, (state, action) => {
      state.actionLoading[action.meta.arg.id] = true;
      state.error = null;
    });
    builder.addCase(rejectClaim.fulfilled, (state, action: PayloadAction<ExpenseClaimDTO>) => {
      state.actionLoading[action.payload.id] = false;
      const idx = state.claims.findIndex(c => c.id === action.payload.id);
      if (idx !== -1) {
        state.claims[idx] = { ...state.claims[idx], ...action.payload };
      }
      if (state.currentClaim && state.currentClaim.id === action.payload.id) {
        state.currentClaim = { ...state.currentClaim, ...action.payload };
      }
      state.successMessage = 'Claim rejected successfully';
    });
    builder.addCase(rejectClaim.rejected, (state, action) => {
      if (action.meta.arg.id) {
        state.actionLoading[action.meta.arg.id] = false;
      }
      state.error = action.payload as string;
    });

    // Pay claim
    builder.addCase(payClaim.pending, (state, action) => {
      state.actionLoading[action.meta.arg.id] = true;
      state.error = null;
    });
    builder.addCase(payClaim.fulfilled, (state, action: PayloadAction<ExpenseClaimDTO>) => {
      state.actionLoading[action.payload.id] = false;
      const idx = state.claims.findIndex(c => c.id === action.payload.id);
      if (idx !== -1) {
        state.claims[idx] = { ...state.claims[idx], ...action.payload };
      }
      if (state.currentClaim && state.currentClaim.id === action.payload.id) {
        state.currentClaim = { ...state.currentClaim, ...action.payload };
      }
      state.successMessage = 'Claim marked as PAID';
    });
    builder.addCase(payClaim.rejected, (state, action) => {
      if (action.meta.arg.id) {
        state.actionLoading[action.meta.arg.id] = false;
      }
      state.error = action.payload as string;
    });
  },
});

export const { clearSuccess, clearError } = claimsSlice.actions;
export default claimsSlice.reducer;
