import { useEffect, useState } from 'react';
import { useAppDispatch, useAppSelector } from '../store/index.js';
import {
  fetchClaims,
  createClaim,
  editClaim,
  submitClaim,
  approveClaim,
  rejectClaim,
  payClaim,
  fetchAuditTrail,
  clearSuccess,
  clearError,
} from '../store/claimsSlice.js';
import { ClaimStatus, ExpenseClaimDTO } from 'shared-types';
import { useForm } from 'react-hook-form';
import {
  Plus,
  Filter,
  Eye,
  Edit2,
  Send,
  CheckCircle2,
  XCircle,
  CreditCard,
  History,
  AlertCircle,
  Check,
  ChevronLeft,
  ChevronRight,
  TrendingUp,
  Clock,
  CheckSquare,
} from 'lucide-react';

interface ClaimFormInputs {
  amount: number;
  category: string;
  description: string;
}

export default function Dashboard() {
  const dispatch = useAppDispatch();
  const { user } = useAppSelector((state) => state.auth);
  const {
    claims,
    total,
    loading,
    actionLoading,
    auditTrails,
    error,
    successMessage,
  } = useAppSelector((state) => state.claims);

  // Filter & Pagination state
  const [statusFilter, setStatusFilter] = useState<ClaimStatus | 'ALL'>('ALL');
  const [currentPage, setCurrentPage] = useState(1);
  const limit = 6;

  // Modal open states
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [isAuditOpen, setIsAuditOpen] = useState(false);
  const [isTransitionOpen, setIsTransitionOpen] = useState(false);

  // Active items in modal contexts
  const [selectedClaim, setSelectedClaim] = useState<ExpenseClaimDTO | null>(null);
  const [transitionType, setTransitionType] = useState<'submit' | 'approve' | 'reject' | 'pay' | null>(null);
  const [transitionNote, setTransitionNote] = useState('');
  const [formSubmitError, setFormSubmitError] = useState('');

  // Toast Notification states
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [toastType, setToastType] = useState<'success' | 'error'>('success');

  // React Hook Form for Create/Edit
  const {
    register,
    handleSubmit,
    setValue,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ClaimFormInputs>();

  // Fetch claims on status/page changes
  useEffect(() => {
    const status = statusFilter === 'ALL' ? undefined : statusFilter;
    dispatch(fetchClaims({ status, page: currentPage, limit }));
  }, [dispatch, statusFilter, currentPage]);

  // Handle Toast notification trigger from state slice messages
  useEffect(() => {
    if (successMessage) {
      setToastMessage(successMessage);
      setToastType('success');
      dispatch(clearSuccess());
      // Refresh current page
      const status = statusFilter === 'ALL' ? undefined : statusFilter;
      dispatch(fetchClaims({ status, page: currentPage, limit }));
      // Close all modals
      closeAllModals();
    }
    if (error) {
      setToastMessage(error);
      setToastType('error');
      dispatch(clearError());
    }
  }, [successMessage, error, dispatch]);

  const closeAllModals = () => {
    setIsCreateOpen(false);
    setIsEditOpen(false);
    setIsAuditOpen(false);
    setIsTransitionOpen(false);
    setSelectedClaim(null);
    setTransitionType(null);
    setTransitionNote('');
    setFormSubmitError('');
    reset();
  };

  const handleCreateSubmit = async (data: ClaimFormInputs) => {
    setFormSubmitError('');
    try {
      await dispatch(createClaim({
        amount: Number(data.amount),
        category: data.category,
        description: data.description,
      })).unwrap();
    } catch (err: any) {
      setFormSubmitError(err || 'Failed to create claim');
    }
  };

  const handleEditSubmit = async (data: ClaimFormInputs) => {
    if (!selectedClaim) return;
    setFormSubmitError('');
    try {
      await dispatch(editClaim({
        id: selectedClaim.id,
        amount: Number(data.amount),
        category: data.category,
        description: data.description,
        version: selectedClaim.version,
      })).unwrap();
    } catch (err: any) {
      setFormSubmitError(err || 'Failed to update claim');
    }
  };

  const triggerTransition = async () => {
    if (!selectedClaim || !transitionType) return;
    const params = {
      id: selectedClaim.id,
      version: selectedClaim.version,
      note: transitionNote || undefined,
    };

    try {
      if (transitionType === 'submit') {
        await dispatch(submitClaim(params)).unwrap();
      } else if (transitionType === 'approve') {
        await dispatch(approveClaim(params)).unwrap();
      } else if (transitionType === 'reject') {
        await dispatch(rejectClaim(params)).unwrap();
      } else if (transitionType === 'pay') {
        await dispatch(payClaim(params)).unwrap();
      }
    } catch (err) {
      // toast will handle showing error via useEffect
    }
  };

  // Open helper routines
  const openEdit = (claim: ExpenseClaimDTO) => {
    setSelectedClaim(claim);
    setValue('amount', claim.amount);
    setValue('category', claim.category);
    setValue('description', claim.description);
    setIsEditOpen(true);
  };

  const openAudit = (claim: ExpenseClaimDTO) => {
    setSelectedClaim(claim);
    dispatch(fetchAuditTrail(claim.id));
    setIsAuditOpen(true);
  };

  const openTransition = (claim: ExpenseClaimDTO, type: 'submit' | 'approve' | 'reject' | 'pay') => {
    setSelectedClaim(claim);
    setTransitionType(type);
    setIsTransitionOpen(true);
  };

  // Stats calculation
  const totalClaimsSum = claims.reduce((acc, curr) => acc + curr.amount, 0);

  return (
    <div>
      {/* Toast Alert Banner */}
      {toastMessage && (
        <div className="toast-container">
          <div className={`toast toast-${toastType}`}>
            {toastType === 'success' ? <Check className="toast-icon" size={18} /> : <AlertCircle className="toast-icon" size={18} />}
            <span className="toast-message">{toastMessage}</span>
            <button className="toast-close" onClick={() => setToastMessage(null)}>×</button>
          </div>
        </div>
      )}

      {/* Welcome header */}
      <div className="dashboard-header">
        <div>
          <h1 className="dashboard-title">Dashboard</h1>
          <p className="dashboard-subtitle">Welcome back, {user?.name}</p>
        </div>
        {user?.role === 'EMPLOYEE' && (
          <button className="btn btn-primary" onClick={() => setIsCreateOpen(true)}>
            <Plus size={18} />
            Create Claim
          </button>
        )}
      </div>

      {/* Role specific KPI statistics */}
      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-icon">
            <TrendingUp size={24} />
          </div>
          <div className="stat-info">
            <span className="stat-label">Total Claims (Page)</span>
            <span className="stat-value">₹{totalClaimsSum.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
          </div>
        </div>

        {user?.role === 'EMPLOYEE' && (
          <div className="stat-card">
            <div className="stat-icon">
              <Clock size={24} />
            </div>
            <div className="stat-info">
              <span className="stat-label">My Drafts (Page)</span>
              <span className="stat-value">{claims.filter(c => c.status === 'DRAFT').length}</span>
            </div>
          </div>
        )}

        {(user?.role === 'MANAGER' || user?.role === 'FINANCE') && (
          <div className="stat-card">
            <div className="stat-icon">
              <Clock size={24} />
            </div>
            <div className="stat-info">
              <span className="stat-label">Pending Action</span>
              <span className="stat-value">
                {user?.role === 'MANAGER'
                  ? claims.filter(c => c.status === 'SUBMITTED').length
                  : claims.filter(c => c.status === 'APPROVED').length}
              </span>
            </div>
          </div>
        )}

        <div className="stat-card">
          <div className="stat-icon">
            <CheckSquare size={24} />
          </div>
          <div className="stat-info">
            <span className="stat-label">Total Database Claims</span>
            <span className="stat-value">{total}</span>
          </div>
        </div>
      </div>

      {/* Content panel */}
      <div className="content-card">
        <div className="content-header-row">
          <div className="filters-wrapper">
            <Filter size={16} style={{ color: 'var(--text-secondary)' }} />
            <button
              className={`btn btn-secondary ${statusFilter === 'ALL' ? 'active' : ''}`}
              style={{ padding: '6px 12px', fontSize: '0.85rem' }}
              onClick={() => { setStatusFilter('ALL'); setCurrentPage(1); }}
            >
              All
            </button>
            {['DRAFT', 'SUBMITTED', 'APPROVED', 'REJECTED', 'PAID'].map((status) => (
              <button
                key={status}
                className={`btn btn-secondary ${statusFilter === status ? 'active' : ''}`}
                style={{ padding: '6px 12px', fontSize: '0.85rem' }}
                onClick={() => { setStatusFilter(status as ClaimStatus); setCurrentPage(1); }}
              >
                {status}
              </button>
            ))}
          </div>
        </div>

        {/* Loading skeleton */}
        {loading ? (
          <div>
            <div className="skeleton-row"></div>
            <div className="skeleton-row" style={{ width: '90%' }}></div>
            <div className="skeleton-row" style={{ width: '95%' }}></div>
          </div>
        ) : claims.length === 0 ? (
          <div className="empty-state">
            <AlertCircle size={48} className="empty-state-icon" />
            <h3>No expense claims found</h3>
            <p style={{ marginTop: '8px' }}>There are no claims matching the current filters.</p>
          </div>
        ) : (
          <div className="table-responsive">
            <table className="claims-table">
              <thead>
                <tr>
                  <th>Creator</th>
                  <th>Category</th>
                  <th>Description</th>
                  <th>Amount</th>
                  <th>Status</th>
                  <th style={{ textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {claims.map((claim) => (
                  <tr key={claim.id}>
                    <td>
                      <div style={{ display: 'flex', flexDirection: 'column' }}>
                        <span style={{ fontWeight: '600' }}>{claim.createdBy?.name || 'Unknown'}</span>
                        <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{claim.createdBy?.email || ''}</span>
                      </div>
                    </td>
                    <td>
                      <span style={{ textTransform: 'capitalize' }}>{claim.category.toLowerCase()}</span>
                    </td>
                    <td style={{ maxWidth: '240px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {claim.description}
                    </td>
                    <td style={{ fontFamily: 'var(--font-display)', fontWeight: '600' }}>
                      ₹{claim.amount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                    </td>
                    <td>
                      <span className={`badge badge-${claim.status.toLowerCase()}`}>
                        {claim.status}
                      </span>
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      <div style={{ display: 'inline-flex', gap: '8px' }}>
                        <button
                          className="btn btn-secondary"
                          style={{ padding: '8px' }}
                          title="View Details"
                          onClick={() => openAudit(claim)}
                        >
                          <Eye size={15} />
                        </button>

                        {/* Employee Actions */}
                        {user?.role === 'EMPLOYEE' && claim.status === 'DRAFT' && (
                          <>
                            <button
                              className="btn btn-secondary"
                              style={{ padding: '8px', color: 'var(--color-brand)' }}
                              title="Edit Draft"
                              onClick={() => openEdit(claim)}
                            >
                              <Edit2 size={15} />
                            </button>
                            <button
                              className="btn btn-success"
                              style={{ padding: '8px' }}
                              title="Submit Claim"
                              disabled={actionLoading[claim.id]}
                              onClick={() => openTransition(claim, 'submit')}
                            >
                              <Send size={15} />
                            </button>
                          </>
                        )}

                        {/* Manager Actions */}
                        {user?.role === 'MANAGER' && claim.status === 'SUBMITTED' && (
                          <>
                            <button
                              className="btn btn-success"
                              style={{ padding: '8px' }}
                              title="Approve Claim"
                              disabled={actionLoading[claim.id]}
                              onClick={() => openTransition(claim, 'approve')}
                            >
                              <CheckCircle2 size={15} />
                            </button>
                            <button
                              className="btn btn-danger"
                              style={{ padding: '8px' }}
                              title="Reject Claim"
                              disabled={actionLoading[claim.id]}
                              onClick={() => openTransition(claim, 'reject')}
                            >
                              <XCircle size={15} />
                            </button>
                          </>
                        )}

                        {/* Finance Actions */}
                        {user?.role === 'FINANCE' && claim.status === 'APPROVED' && (
                          <button
                            className="btn btn-success"
                            style={{ padding: '8px', color: 'var(--status-paid-text)', backgroundColor: 'var(--status-paid-bg)', borderColor: 'rgba(59,130,246,0.2)' }}
                            title="Mark Paid"
                            disabled={actionLoading[claim.id]}
                            onClick={() => openTransition(claim, 'pay')}
                          >
                            <CreditCard size={15} />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination controls */}
        {total > limit && (
          <div className="pagination">
            <button
              className="btn btn-secondary"
              style={{ padding: '8px' }}
              disabled={currentPage === 1 || loading}
              onClick={() => setCurrentPage((p) => Math.max(p - 1, 1))}
            >
              <ChevronLeft size={16} />
            </button>
            <span className="page-indicator">
              Page {currentPage} of {Math.ceil(total / limit)}
            </span>
            <button
              className="btn btn-secondary"
              style={{ padding: '8px' }}
              disabled={currentPage >= Math.ceil(total / limit) || loading}
              onClick={() => setCurrentPage((p) => p + 1)}
            >
              <ChevronRight size={16} />
            </button>
          </div>
        )}
      </div>

      {/* CREATE CLAIM MODAL */}
      {isCreateOpen && (
        <div className="modal-overlay">
          <div className="modal-content">
            <div className="modal-header">
              <h2 className="modal-title">New Expense Claim</h2>
              <button className="modal-close" onClick={closeAllModals}>×</button>
            </div>
            {formSubmitError && (
              <div className="toast toast-error" style={{ position: 'relative', bottom: '0', right: '0', minWidth: '100%', marginBottom: '20px' }}>
                <AlertCircle className="toast-icon" size={18} />
                <span className="toast-message">{formSubmitError}</span>
              </div>
            )}
            <form onSubmit={handleSubmit(handleCreateSubmit)}>
              <div className="form-group">
                <label className="form-label">Amount (₹)</label>
                <input
                  type="number"
                  step="0.01"
                  className="form-input"
                  placeholder="0.00"
                  {...register('amount', {
                    required: 'Amount is required',
                    min: { value: 1, message: 'Amount must be at least ₹1.00' },
                    max: { value: 1000000, message: 'Amount cannot exceed ₹1,000,000' },
                    valueAsNumber: true,
                  })}
                  disabled={isSubmitting}
                />
                {errors.amount && <p className="form-error-msg">{errors.amount.message}</p>}
              </div>

              <div className="form-group">
                <label className="form-label">Category</label>
                <select
                  className="form-select"
                  {...register('category', { required: 'Category is required' })}
                  disabled={isSubmitting}
                >
                  <option value="TRAVEL">Travel</option>
                  <option value="MEALS">Meals</option>
                  <option value="EQUIPMENT">Equipment</option>
                  <option value="SERVICES">Services</option>
                  <option value="OTHER">Other</option>
                </select>
                {errors.category && <p className="form-error-msg">{errors.category.message}</p>}
              </div>

              <div className="form-group">
                <label className="form-label">Description</label>
                <textarea
                  className="form-textarea"
                  placeholder="Provide context for this claim (vendor, purpose, items purchased)"
                  {...register('description', {
                    required: 'Description is required',
                    maxLength: { value: 500, message: 'Description cannot exceed 500 characters' },
                  })}
                  disabled={isSubmitting}
                ></textarea>
                {errors.description && <p className="form-error-msg">{errors.description.message}</p>}
              </div>

              <div style={{ display: 'flex', gap: '12px', justifyContent: 'flex-end', marginTop: '30px' }}>
                <button type="button" className="btn btn-secondary" onClick={closeAllModals} disabled={isSubmitting}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={isSubmitting}>
                  {isSubmitting ? 'Saving...' : 'Create Draft'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* EDIT DRAFT MODAL */}
      {isEditOpen && (
        <div className="modal-overlay">
          <div className="modal-content">
            <div className="modal-header">
              <h2 className="modal-title">Edit Expense Claim</h2>
              <button className="modal-close" onClick={closeAllModals}>×</button>
            </div>
            {formSubmitError && (
              <div className="toast toast-error" style={{ position: 'relative', bottom: '0', right: '0', minWidth: '100%', marginBottom: '20px' }}>
                <AlertCircle className="toast-icon" size={18} />
                <span className="toast-message">{formSubmitError}</span>
              </div>
            )}
            <form onSubmit={handleSubmit(handleEditSubmit)}>
              <div className="form-group">
                <label className="form-label">Amount (₹)</label>
                <input
                  type="number"
                  step="0.01"
                  className="form-input"
                  placeholder="0.00"
                  {...register('amount', {
                    required: 'Amount is required',
                    min: { value: 1, message: 'Amount must be at least ₹1.00' },
                    max: { value: 1000000, message: 'Amount cannot exceed ₹1,000,000' },
                    valueAsNumber: true,
                  })}
                  disabled={isSubmitting}
                />
                {errors.amount && <p className="form-error-msg">{errors.amount.message}</p>}
              </div>

              <div className="form-group">
                <label className="form-label">Category</label>
                <select
                  className="form-select"
                  {...register('category', { required: 'Category is required' })}
                  disabled={isSubmitting}
                >
                  <option value="TRAVEL">Travel</option>
                  <option value="MEALS">Meals</option>
                  <option value="EQUIPMENT">Equipment</option>
                  <option value="SERVICES">Services</option>
                  <option value="OTHER">Other</option>
                </select>
                {errors.category && <p className="form-error-msg">{errors.category.message}</p>}
              </div>

              <div className="form-group">
                <label className="form-label">Description</label>
                <textarea
                  className="form-textarea"
                  placeholder="Provide context for this claim"
                  {...register('description', {
                    required: 'Description is required',
                    maxLength: { value: 500, message: 'Description cannot exceed 500 characters' },
                  })}
                  disabled={isSubmitting}
                ></textarea>
                {errors.description && <p className="form-error-msg">{errors.description.message}</p>}
              </div>

              <div style={{ display: 'flex', gap: '12px', justifyContent: 'flex-end', marginTop: '30px' }}>
                <button type="button" className="btn btn-secondary" onClick={closeAllModals} disabled={isSubmitting}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={isSubmitting}>
                  {isSubmitting ? 'Saving...' : 'Update Draft'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* CONFIRMATION & NOTE MODAL (APPROVE/REJECT/PAY/SUBMIT) */}
      {isTransitionOpen && selectedClaim && (
        <div className="modal-overlay">
          <div className="modal-content" style={{ maxWidth: '480px' }}>
            <div className="modal-header">
              <h2 className="modal-title" style={{ textTransform: 'capitalize' }}>
                {transitionType} Expense Claim
              </h2>
              <button className="modal-close" onClick={closeAllModals}>×</button>
            </div>
            <div style={{ marginBottom: '20px' }}>
              <p style={{ color: 'var(--text-secondary)', fontSize: '0.95rem' }}>
                Are you sure you want to {transitionType} this claim for{' '}
                <strong style={{ color: '#fff' }}>
                  ₹{selectedClaim.amount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                </strong>
                ?
              </p>
            </div>
            <div className="form-group">
              <label className="form-label">Optional Note</label>
              <textarea
                className="form-input"
                placeholder="Reason or description for this action..."
                style={{ minHeight: '80px' }}
                value={transitionNote}
                onChange={(e) => setTransitionNote(e.target.value)}
              />
            </div>
            <div style={{ display: 'flex', gap: '12px', justifyContent: 'flex-end', marginTop: '30px' }}>
              <button className="btn btn-secondary" onClick={closeAllModals}>
                Cancel
              </button>
              <button
                className={`btn ${transitionType === 'reject' ? 'btn-danger' : 'btn-primary'}`}
                onClick={triggerTransition}
              >
                Confirm
              </button>
            </div>
          </div>
        </div>
      )}

      {/* DETAIL & AUDIT TIMELINE VIEW MODAL */}
      {isAuditOpen && selectedClaim && (
        <div className="modal-overlay">
          <div className="modal-content">
            <div className="modal-header">
              <h2 className="modal-title">Claim Details</h2>
              <button className="modal-close" onClick={closeAllModals}>×</button>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px', background: 'rgba(255,255,255,0.02)', padding: '16px', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-color)' }}>
              <div>
                <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Created By</span>
                <p style={{ fontWeight: '600', fontSize: '0.9rem', marginTop: '2px' }}>{selectedClaim.createdBy?.name || 'Unknown'}</p>
                <p style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>{selectedClaim.createdBy?.email || ''}</p>
              </div>
              <div>
                <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Amount</span>
                <p style={{ fontWeight: '700', fontSize: '1.1rem', color: 'var(--color-brand)', marginTop: '2px', fontFamily: 'var(--font-display)' }}>
                  ₹{selectedClaim.amount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                </p>
              </div>
              <div>
                <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Category</span>
                <p style={{ fontWeight: '600', fontSize: '0.9rem', textTransform: 'capitalize', marginTop: '2px' }}>
                  {selectedClaim.category.toLowerCase()}
                </p>
              </div>
              <div>
                <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Status</span>
                <div style={{ marginTop: '2px' }}>
                  <span className={`badge badge-${selectedClaim.status.toLowerCase()}`}>{selectedClaim.status}</span>
                </div>
              </div>
              <div style={{ gridColumn: 'span 2' }}>
                <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Description</span>
                <p style={{ fontSize: '0.9rem', color: 'var(--text-primary)', marginTop: '4px', whiteSpace: 'pre-wrap' }}>
                  {selectedClaim.description}
                </p>
              </div>
            </div>

            <h3 style={{ marginTop: '24px', fontSize: '1.1rem', fontWeight: '700', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <History size={18} />
              Status Audit History
            </h3>

            <div className="timeline">
              {auditTrails.length === 0 ? (
                <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', textAlign: 'center', padding: '20px' }}>
                  No historical audits recorded for this claim.
                </p>
              ) : (
                auditTrails.map((audit) => (
                  <div key={audit.id} className="timeline-item">
                    <div className="timeline-dot active">
                      <History size={14} />
                    </div>
                    <div className="timeline-content">
                      <div className="timeline-header">
                        <span className="timeline-user">
                          {audit.user.name} ({audit.user.role.toLowerCase()})
                        </span>
                        <span className="timeline-date">
                          {new Date(audit.createdAt).toLocaleString()}
                        </span>
                      </div>
                      <span className="timeline-action">
                        Changed status from{' '}
                        <strong style={{ textTransform: 'uppercase' }}>
                          {audit.oldStatus || 'NONE'}
                        </strong>{' '}
                        to{' '}
                        <strong style={{ color: 'var(--color-brand)', textTransform: 'uppercase' }}>
                          {audit.newStatus}
                        </strong>
                      </span>
                      {audit.note && <p className="timeline-note">{audit.note}</p>}
                    </div>
                  </div>
                ))
              )}
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '30px' }}>
              <button className="btn btn-secondary" onClick={closeAllModals}>
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
