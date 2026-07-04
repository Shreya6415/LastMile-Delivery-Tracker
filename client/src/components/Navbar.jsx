import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  function handleLogout() {
    logout();
    navigate('/login');
  }

  const dashboardPath =
    user?.role === 'admin' ? '/admin' : user?.role === 'delivery_agent' ? '/agent' : '/customer';

  return (
    <nav className="navbar">
      <Link to="/" className="brand">
        🚚 Last-Mile Tracker
      </Link>
      <div className="nav-links">
        {user ? (
          <>
            <Link to={dashboardPath}>Dashboard</Link>
            <span className="badge">{user.name} · {user.role}</span>
            <button onClick={handleLogout}>Logout</button>
          </>
        ) : (
          <>
            <Link to="/login">Login</Link>
            <Link to="/register">Register</Link>
          </>
        )}
      </div>
    </nav>
  );
}
