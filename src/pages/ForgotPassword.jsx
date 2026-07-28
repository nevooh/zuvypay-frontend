import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import client from '../api/client';
import StaticLeftPanel from '../components/StaticLeftPanel';

export default function ForgotPassword() {
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await client.post('/auth/forgot-password', { email });
      navigate('/reset-password', { state: { email } });
    } catch (err) {
      setError(err.response?.data?.message || 'Something went wrong. Try again.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="login-screen">
      <StaticLeftPanel
        eyebrow="It happens"
        tagline="Forgotten passwords are the most normal thing in payroll. We'll send a code and get you back in."
        counterCap="You'll need"
        counterValue="Access to your registered email"
      />
      <div className="login-right">
        <div className="login-card">
          <div className="eyebrow">Reset your password</div>
          <h1>Forgot password?</h1>
          <p className="sub">Enter the email on your account and we'll send a 6-digit reset code.</p>
          <form onSubmit={handleSubmit}>
            <div className="field">
              <label>Email</label>
              <input type="email" value={email} onChange={e => setEmail(e.target.value)} required />
            </div>
            {error && <p className="error-text">{error}</p>}
            <button className="primary" type="submit" disabled={loading}>
              {loading ? 'Sending…' : 'Send reset code'}
            </button>
          </form>
          <p className="login-foot">
            <Link to="/login">← Back to sign in</Link>
          </p>
        </div>
      </div>
    </div>
  );
}