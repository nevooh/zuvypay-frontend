import { useState, useEffect } from 'react';
import client from '../api/client';
import { downloadFile } from '../utils/downloadFile';

function fmtDate(d) {
  return new Date(d).toLocaleString('en-KE', { dateStyle: 'medium', timeStyle: 'short' });
}

export default function AdminBankSubmissions() {
  const [submissions, setSubmissions] = useState(null); // null = loading
  const [error, setError] = useState('');
  const [busy, setBusy] = useState('');

  async function load() {
    setError('');
    try {
      const res = await client.get('/bank/admin/bank-submissions');
      setSubmissions(res.data.submissions);
    } catch (err) {
      setError(err.response?.data?.message || 'Could not load submissions.');
      setSubmissions([]);
    }
  }

  useEffect(() => { load(); }, []);

  async function handleDownload(sub) {
    setBusy(`dl-${sub.id}`);
    setError('');
    try {
      await downloadFile(`/bank/admin/bank-submissions/${sub.id}/download`, `${sub.bank_name}_template.xlsx`);
    } catch (err) {
      setError(err.response?.data?.message || 'Could not download this file.');
    } finally {
      setBusy('');
    }
  }

  async function handleMarkBuilt(sub) {
    setBusy(`built-${sub.id}`);
    setError('');
    try {
      await client.post(`/bank/admin/bank-submissions/${sub.id}/mark-built`);
      setSubmissions(list => list.filter(s => s.id !== sub.id));
    } catch (err) {
      setError(err.response?.data?.message || 'Could not mark this as built.');
    } finally {
      setBusy('');
    }
  }

  return (
    <section>
      <div className="eyebrow">Admin only</div>
      <h1 className="screen-title">Bank template queue</h1>
      <p className="screen-sub">
        Every bank a company has submitted a template for, waiting on a hardcoded generator. Download the real file, write the generator (same pattern as the others in <code>generators/bankGenerators/</code>), then mark it built — every company on that bank unblocks immediately, no setup on their end.
      </p>

      {error && <p className="error-text">{error}</p>}

      {submissions === null ? (
        <p style={{ color: 'var(--text-soft)', fontSize: '14px' }}>Loading…</p>
      ) : submissions.length === 0 ? (
        <div className="card"><div className="empty-state">Nothing waiting — the queue is empty.</div></div>
      ) : (
        <div className="card">
          <table>
            <thead>
              <tr>
                <th>Bank</th>
                <th>Submitted by</th>
                <th>Submitted</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {submissions.map(sub => (
                <tr key={sub.id}>
                  <td>{sub.bank_name}</td>
                  <td>{sub.company_name}</td>
                  <td>{fmtDate(sub.submitted_at)}</td>
                  <td className="amt" style={{ display: 'flex', gap: '8px', justifyContent: 'flex-end' }}>
                    <button className="ghost" disabled={busy === `dl-${sub.id}`} onClick={() => handleDownload(sub)}>
                      {busy === `dl-${sub.id}` ? 'Preparing…' : '⬇ Download'}
                    </button>
                    <button className="primary" style={{ width: 'auto' }} disabled={busy === `built-${sub.id}`} onClick={() => handleMarkBuilt(sub)}>
                      {busy === `built-${sub.id}` ? 'Marking…' : '✓ Mark built'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}