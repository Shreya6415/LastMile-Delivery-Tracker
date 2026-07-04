import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const user = await login(email, password);
      const path = user.role === 'admin' ? '/admin' : user.role === 'delivery_agent' ? '/agent' : '/customer';
      navigate(path);
    } catch (err) {
      setError(err.response?.data?.message || 'Login failed.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="page-center">
      <form className="card auth-form" onSubmit={handleSubmit}>
        <h2>Log in</h2>
        <input type="email" placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        <input
          type="password"
          placeholder="Password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
        />
        {error && <p className="error">{error}</p>}
        <button type="submit" disabled={loading}>
          {loading ? 'Logging in...' : 'Log in'}
        </button>
        <p className="muted">
          No account? <Link to="/register">Register here</Link>
        </p>
        <p className="muted small">
          Demo: admin@lastmile.com / agent1@lastmile.com / customer@lastmile.com — password Passw0rd!
        </p>
      </form>
    </div>
  );
}
