import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import client from '../api/client';
import AnimatedLeftPanel from '../components/AnimatedLeftPanel';
import PasswordField from '../components/PasswordField';

export default function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await client.post('/auth/login', { email, password });
      localStorage.setItem('token', res.data.token);
      localStorage.setItem('user', JSON.stringify(res.data.user));
      navigate('/app/company');
    } catch (err) {
      const data = err.response?.data;
      if (data?.needsVerification) {
        navigate('/verify-otp', { state: { email: data.email } });
        return;
      }
      setError(data?.message || 'Something went wrong. Try again.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="login-screen">
      <AnimatedLeftPanel />
      <div className="login-right">
        <div className="login-card">
          <div className="eyebrow">Welcome back</div>
          <h1>Sign in to your workspace</h1>
          <form onSubmit={handleSubmit}>
            <div className="field">
              <label>Email</label>
              <input type="email" value={email} onChange={e => setEmail(e.target.value)} required />
            </div>
            <PasswordField
              label="Password"
              value={password}
              onChange={e => setPassword(e.target.value)}
              required
              autoComplete="current-password"
            />
            <div className="forgot-link-row">
              <Link to="/forgot-password">Forgot password?</Link>
            </div>
            {error && <p className="error-text">{error}</p>}
            <button className="primary" type="submit" disabled={loading}>
              {loading ? 'Signing in…' : 'Continue'}
            </button>
          </form>
          <p className="login-foot">
            New to Zuvy? <Link to="/signup">Set up your company →</Link>
          </p>
        </div>
      </div>
    </div>
  );
}