import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

function initials(name) {
  return (
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0].toUpperCase())
      .join('') || 'U'
  );
}

export default function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  function handleLogout() {
    logout();
    navigate('/login', { replace: true });
  }

  return (
    <header className="navbar">
      <div className="navbar-inner">
        <div className="brand">
          <span className="brand-mark" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none" width="22" height="22">
              <path
                d="M12 3c3.1 3.9 5.8 7.2 5.8 10.5A5.8 5.8 0 0 1 12 19.3a5.8 5.8 0 0 1-5.8-5.8C6.2 10.2 8.9 6.9 12 3Z"
                fill="currentColor"
              />
              <path
                d="M9.8 14.2c0 1.5.9 2.6 2.1 2.9"
                stroke="#0f766e"
                strokeWidth="1.4"
                strokeLinecap="round"
              />
            </svg>
          </span>
          <span className="brand-text">
            <span className="brand-name">Sweety</span>
            <span className="brand-tagline">Blood Glucose Tracker</span>
          </span>
        </div>

        {user && (
          <div className="navbar-user">
            <span className="avatar" aria-hidden="true">
              {initials(user.name)}
            </span>
            <span className="navbar-username" title={user.email}>
              {user.name}
            </span>
            <button type="button" className="btn btn-ghost btn-sm" onClick={handleLogout}>
              Log out
            </button>
          </div>
        )}
      </div>
    </header>
  );
}
