import { useState, useEffect } from 'react';
import client from '../api/client';

function getCurrentUser() {
  try { return JSON.parse(localStorage.getItem('user') || '{}'); } catch { return {}; }
}

export default function Team() {
  const currentUser = getCurrentUser();
  const isOwner = currentUser.role === 'Owner';

  const [users, setUsers] = useState(null);
  const [error, setError] = useState('');

  const [addOpen, setAddOpen] = useState(false);
  const [addForm, setAddForm] = useState({ fullName: '', email: '' });
  const [addSaving, setAddSaving] = useState(false);
  const [addError, setAddError] = useState('');
  const [justAdded, setJustAdded] = useState(null); // { fullName, email, loginPin, emailSent } — shown once right after adding

  const [removeBusy, setRemoveBusy] = useState('');

  const [pwForm, setPwForm] = useState({ currentPassword: '', newPassword: '', confirmNewPassword: '' });
  const [pwSaving, setPwSaving] = useState(false);
  const [pwError, setPwError] = useState('');
  const [pwSaved, setPwSaved] = useState(false);

  async function loadUsers() {
    try {
      const res = await client.get('/companies/users');
      setUsers(res.data.users);
    } catch (err) {
      setError(err.response?.data?.message || 'Could not load the team list.');
    }
  }

  useEffect(() => { loadUsers(); }, []);

  async function handleAdd(e) {
    e.preventDefault();
    setAddSaving(true);
    setAddError('');
    try {
      const res = await client.post('/companies/users', addForm);
      setJustAdded({ fullName: addForm.fullName, email: addForm.email, loginPin: res.data.loginPin, emailSent: res.data.emailSent });
      setAddForm({ fullName: '', email: '' });
      setAddOpen(false);
      await loadUsers();
    } catch (err) {
      setAddError(err.response?.data?.message || 'Could not add this account.');
    } finally {
      setAddSaving(false);
    }
  }

  async function handleRemove(user) {
    if (!window.confirm(`Remove ${user.full_name}'s account? They won't be able to log in anymore. Anything they did in payroll history stays exactly as it was.`)) return;
    setRemoveBusy(user.id);
    setError('');
    try {
      await client.delete(`/companies/users/${user.id}`);
      await loadUsers();
    } catch (err) {
      setError(err.response?.data?.message || 'Could not remove this account.');
    } finally {
      setRemoveBusy('');
    }
  }

  async function handleChangePassword(e) {
    e.preventDefault();
    setPwSaving(true);
    setPwError('');
    setPwSaved(false);
    if (pwForm.newPassword !== pwForm.confirmNewPassword) {
      setPwError("New passwords don't match.");
      setPwSaving(false);
      return;
    }
    try {
      await client.put('/auth/change-password', {
        currentPassword: pwForm.currentPassword,
        newPassword: pwForm.newPassword
      });
      setPwForm({ currentPassword: '', newPassword: '', confirmNewPassword: '' });
      setPwSaved(true);
    } catch (err) {
      setPwError(err.response?.data?.message || 'Could not change your password.');
    } finally {
      setPwSaving(false);
    }
  }

  return (
    <section>
      <h1 className="screen-title">Team</h1>
      <p className="screen-sub">
        Everyone here has full access to run payroll, add employees, and pay — the only difference is the admin can add or remove accounts.
      </p>

      <div className="card">
        {justAdded && (
          <div className="submission-status pending" style={{ marginBottom: '16px' }}>
            {justAdded.emailSent ? (
              <>✅ <b>{justAdded.fullName}</b> was added — a login PIN was emailed to {justAdded.email}.</>
            ) : (
              <>⚠️ <b>{justAdded.fullName}</b> was added, but the email couldn't be sent. Their login PIN is <b style={{ fontFamily: 'monospace', fontSize: '16px' }}>{justAdded.loginPin}</b> — share it with them directly, it won't be shown again.</>
            )}
            <div style={{ marginTop: '8px' }}>
              <button type="button" className="ghost" onClick={() => setJustAdded(null)}>Dismiss</button>
            </div>
          </div>
        )}
        {users === null ? (
          <p style={{ color: 'var(--text-soft)', fontSize: '14px' }}>Loading…</p>
        ) : (
          <table>
            <thead><tr><th>Name</th><th>Email</th><th>Role</th><th></th></tr></thead>
            <tbody>
              {users.map(u => (
                <tr key={u.id}>
                  <td>{u.full_name}{u.id === currentUser.id ? ' (you)' : ''}</td>
                  <td>{u.email}</td>
                  <td>{u.role === 'Owner' ? 'Admin' : u.role}</td>
                  <td className="amt">
                    {isOwner && u.id !== currentUser.id && (
                      <button className="ghost" type="button" disabled={removeBusy === u.id} onClick={() => handleRemove(u)}>
                        {removeBusy === u.id ? 'Removing…' : 'Remove'}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        {isOwner && (
          <div className="row-actions">
            <button className="primary" type="button" style={{ width: 'auto' }} onClick={() => setAddOpen(true)}>
              + Add account
            </button>
          </div>
        )}

        {error && <p className="error-text">{error}</p>}
      </div>

      <h1 className="screen-title" style={{ marginTop: '32px' }}>Change your password</h1>
      <div className="card">
        <form onSubmit={handleChangePassword}>
          <div className="field">
            <label>Current password</label>
            <input type="password" value={pwForm.currentPassword}
              onChange={e => setPwForm({ ...pwForm, currentPassword: e.target.value })} required />
          </div>
          <div className="field">
            <label>New password</label>
            <input type="password" value={pwForm.newPassword}
              onChange={e => setPwForm({ ...pwForm, newPassword: e.target.value })} required minLength={6} />
          </div>
          <div className="field">
            <label>Confirm new password</label>
            <input type="password" value={pwForm.confirmNewPassword}
              onChange={e => setPwForm({ ...pwForm, confirmNewPassword: e.target.value })} required minLength={6} />
          </div>
          <div className="row-actions">
            <button className="primary" type="submit" disabled={pwSaving} style={{ width: 'auto' }}>
              {pwSaving ? 'Saving…' : 'Change password'}
            </button>
          </div>
          {pwSaved && <p style={{ color: 'var(--teal)', fontSize: '14px' }}>Password changed.</p>}
          {pwError && <p className="error-text">{pwError}</p>}
        </form>
      </div>

      {addOpen && (
        <div className="modal-backdrop" onClick={() => setAddOpen(false)}>
          <div className="modal-card" onClick={e => e.stopPropagation()}>
            <h3>Add an account</h3>
            <p style={{ fontSize: '13px', color: 'var(--text-soft)' }}>
              A random login PIN will be generated and emailed to them automatically.
            </p>
            <form onSubmit={handleAdd}>
              <div className="field">
                <label>Full name</label>
                <input type="text" value={addForm.fullName} onChange={e => setAddForm({ ...addForm, fullName: e.target.value })} required />
              </div>
              <div className="field">
                <label>Email</label>
                <input type="email" value={addForm.email} onChange={e => setAddForm({ ...addForm, email: e.target.value })} required />
              </div>
              {addError && <p className="error-text">{addError}</p>}
              <div className="modal-close-row">
                <button className="ghost" type="button" onClick={() => setAddOpen(false)}>Cancel</button>
                <button className="primary" type="submit" disabled={addSaving} style={{ width: 'auto' }}>
                  {addSaving ? 'Adding…' : 'Add account'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
}