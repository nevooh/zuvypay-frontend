import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import client from '../api/client';
import StaticLeftPanel from '../components/StaticLeftPanel';
import PasswordField from '../components/PasswordField';

export default function Signup() {
  const [form, setForm] = useState({
    companyName: '', kraPin: '', fullName: '', email: '', password: '', confirmPassword: ''
  });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  function update(field) {
    return (e) => setForm(f => ({ ...f, [field]: e.target.value }));
  }

  const touchedConfirm = form.confirmPassword.length > 0;
  const passwordsMatch = form.password === form.confirmPassword;

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    if (!passwordsMatch) {
      setError('Passwords do not match.');
      return;
    }
    setLoading(true);
    try {
      const res = await client.post('/auth/register-company', form);
      navigate('/verify-otp', { state: { email: res.data.email } });
    } catch (err) {
      setError(err.response?.data?.message || 'Something went wrong. Try again.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="login-screen">
      <StaticLeftPanel
        eyebrow="First time here"
        tagline="Set up once — your company details, tax numbers, and bank connect flow through everything after this. Most owners finish in under three minutes."
        counterCap="You'll need on hand"
        counterValue="KRA PIN · NSSF number · staff list"
      />
      <div className="login-right">
        <div className="login-card">
          <div className="eyebrow">Create your workspace</div>
          <h1>Set up Zuvy Payroll</h1>
          <form onSubmit={handleSubmit}>
            <div className="field">
              <label>Business name</label>
              <input type="text" value={form.companyName} onChange={update('companyName')} required />
            </div>
            <div className="field">
              <label>KRA PIN (optional for now)</label>
              <input type="text" value={form.kraPin} onChange={update('kraPin')} />
            </div>
            <div className="field">
              <label>Your full name</label>
              <input type="text" value={form.fullName} onChange={update('fullName')} required />
            </div>
            <div className="field">
              <label>Email</label>
              <input type="email" value={form.email} onChange={update('email')} required />
            </div>
            <PasswordField
              label="Password"
              value={form.password}
              onChange={update('password')}
              required
              minLength={8}
              autoComplete="new-password"
            />
            <PasswordField
              label="Confirm password"
              value={form.confirmPassword}
              onChange={update('confirmPassword')}
              required
              minLength={8}
              autoComplete="new-password"
            />
            {touchedConfirm && (
              <p className={`field-hint ${passwordsMatch ? 'match' : 'mismatch'}`} style={{ marginTop: '-10px' }}>
                {passwordsMatch ? 'Passwords match ✓' : "Passwords don't match yet"}
              </p>
            )}
            {error && <p className="error-text">{error}</p>}
            <button className="primary" type="submit" disabled={loading || (touchedConfirm && !passwordsMatch)}>
              {loading ? 'Creating account…' : 'Create account'}
            </button>
          </form>
          <p className="login-foot">
            Already have an account? <Link to="/login">Sign in →</Link>
          </p>
        </div>
      </div>
    </div>
  );
}