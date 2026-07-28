import { useState, useEffect } from 'react';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import client from '../api/client';
import StaticLeftPanel from '../components/StaticLeftPanel';
import PasswordField from '../components/PasswordField';

export default function ResetPassword() {
  const location = useLocation();
  const navigate = useNavigate();
  const email = location.state?.email;

  const [otp, setOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!email) navigate('/forgot-password');
  }, [email, navigate]);

  const touched = confirmNewPassword.length > 0;
  const matches = newPassword === confirmNewPassword;

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    if (newPassword !== confirmNewPassword) {
      setError('Passwords do not match.');
      return;
    }
    setLoading(true);
    try {
      await client.post('/auth/reset-password', { email, otp, newPassword, confirmNewPassword });
      navigate('/login');
    } catch (err) {
      setError(err.response?.data?.message || 'Something went wrong. Try again.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="login-screen">
      <StaticLeftPanel
        eyebrow="Almost there"
        tagline="Enter the code from your email and pick a new password. Make it one you'll actually remember this time."
        counterCap="Code expires in"
        counterValue="10 minutes"
      />
      <div className="login-right">
        <div className="login-card">
          <div className="eyebrow">New password</div>
          <h1>Reset your password</h1>
          <p className="sub">Enter the code sent to <b>{email}</b> and choose a new password.</p>
          <form onSubmit={handleSubmit}>
            <div className="field">
              <label>Reset code</label>
              <input
                type="text"
                inputMode="numeric"
                maxLength={6}
                value={otp}
                onChange={e => setOtp(e.target.value.replace(/\D/g, ''))}
                required
              />
            </div>
            <PasswordField
              label="New password"
              value={newPassword}
              onChange={e => setNewPassword(e.target.value)}
              required
              minLength={8}
              autoComplete="new-password"
            />
            <PasswordField
              label="Confirm new password"
              value={confirmNewPassword}
              onChange={e => setConfirmNewPassword(e.target.value)}
              required
              minLength={8}
              autoComplete="new-password"
            />
            {touched && (
              <p className={`field-hint ${matches ? 'match' : 'mismatch'}`} style={{ marginTop: '-10px' }}>
                {matches ? 'Passwords match ✓' : "Passwords don't match yet"}
              </p>
            )}
            {error && <p className="error-text">{error}</p>}
            <button className="primary" type="submit" disabled={loading || (touched && !matches)}>
              {loading ? 'Resetting…' : 'Reset password'}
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