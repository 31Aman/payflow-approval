import { useEffect } from 'react';
import { Outlet, useNavigate, Link, useLocation } from 'react-router-dom';
import { useAppDispatch, useAppSelector } from '../store/index.js';
import { fetchMe, logout } from '../store/authSlice.js';
import { LogOut, Receipt, User } from 'lucide-react';

export default function DashboardLayout() {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const location = useLocation();

  const { user, isAuthenticated, initialized, loading } = useAppSelector((state) => state.auth);

  useEffect(() => {
    if (!initialized) {
      dispatch(fetchMe());
    }
  }, [initialized, dispatch]);

  useEffect(() => {
    if (initialized && !isAuthenticated) {
      navigate('/login');
    }
  }, [initialized, isAuthenticated, navigate]);

  const handleLogout = async () => {
    await dispatch(logout());
    navigate('/login');
  };

  if (!initialized || (loading && !user)) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh', backgroundColor: 'var(--bg-primary)' }}>
        <div className="skeleton-row" style={{ width: '80px', height: '80px', borderRadius: '50%' }}></div>
      </div>
    );
  }

  if (!user) return null;

  const organizationName = user.email.includes('@acme.com') ? 'Acme Corp' : user.email.includes('@globex.com') ? 'Globex Corp' : `Tenant ID: ${user.organizationId.substring(0, 8)}...`;

  return (
    <div className="app-container">
      <aside className="sidebar">
        <div className="sidebar-brand">PayFlow</div>

        <nav className="sidebar-menu">
          <Link to="/" className={`sidebar-link ${location.pathname === '/' ? 'active' : ''}`}>
            <Receipt size={18} />
            Expense Claims
          </Link>
        </nav>

        <div className="sidebar-user">
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <div style={{ padding: '8px', background: 'rgba(255,255,255,0.03)', borderRadius: '50%', color: 'var(--text-secondary)' }}>
              <User size={20} />
            </div>
            <div className="user-info">
              <span className="user-name">{user.name}</span>
              <span className="user-role-tag">{user.role}</span>
              <span className="user-org">{organizationName}</span>
            </div>
          </div>

          <button onClick={handleLogout} className="btn btn-secondary" style={{ width: '100%', fontSize: '0.85rem' }}>
            <LogOut size={16} />
            Sign Out
          </button>
        </div>
      </aside>

      <main className="main-content">
        <Outlet />
      </main>
    </div>
  );
}
