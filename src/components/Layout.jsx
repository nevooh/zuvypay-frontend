import { NavLink, Outlet, useNavigate } from 'react-router-dom';

const NAV_ITEMS = [
  { to: '/app/company', label: 'Company', index: '01' },
  { to: '/app/employees', label: 'Employees', index: '02' },
  { to: '/app/allowances', label: 'Allowances', index: '03' },
  { to: '/app/run', label: 'Run payroll', index: '04' },
  { to: '/app/pay', label: 'Pay & unlock', index: '05' },
  { to: '/app/downloads', label: 'Downloads', index: '06' },
  { to: '/app/history', label: 'History', index: '07' },
  { to: '/app/team', label: 'Team', index: '08' },
];

const ADMIN_NAV_ITEMS = [
  { to: '/app/admin/companies', label: 'Companies (admin)', index: '09' },
  { to: '/app/admin/bank-submissions', label: 'Bank queue (admin)', index: '10' },
];

export default function Layout() {
  const navigate = useNavigate();
  let currentUser = {};
  try { currentUser = JSON.parse(localStorage.getItem('user') || '{}'); } catch { /* ignore malformed storage */ }
  const navItems = currentUser.isAdmin ? [...NAV_ITEMS, ...ADMIN_NAV_ITEMS] : NAV_ITEMS;

  function handleLogout() {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    navigate('/login');
  }

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-mark">ZP</div>
          <div className="brand-text">Zuvy Payroll<span>SME Edition</span></div>
        </div>
        <nav>
         {navItems.map(item => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) => `nav-btn${isActive ? ' active' : ''}`}
            >
              <span className="nav-index">{item.index}</span> {item.label}
            </NavLink>
          ))}
        </nav>
        <button className="logout-btn" onClick={handleLogout}>Log out</button>
      </aside>
      <main>
        <Outlet />
      </main>
    </div>
  );
}