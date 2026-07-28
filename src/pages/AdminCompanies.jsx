import { useState, useEffect } from 'react';
import client from '../api/client';

const MONTH_NAMES = ['', 'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'];

function fmtDate(d) {
  return d ? new Date(d).toLocaleDateString('en-KE', { day: 'numeric', month: 'short', year: 'numeric' }) : '—';
}
function fmtDateTime(d) {
  return d ? new Date(d).toLocaleString('en-KE', { dateStyle: 'medium', timeStyle: 'short' }) : '—';
}
function fmtMoney(n) {
  return Number(n || 0).toLocaleString('en-KE', { minimumFractionDigits: 2 });
}

function statusPill(status) {
  if (status === 'PAID') return <span className="pill calc"><span className="dotstamp"></span>Paid</span>;
  if (status === 'PENDING') return <span className="pill" style={{ borderColor: 'var(--gold-dark)', color: 'var(--gold-dark)' }}>Pending</span>;
  return <span className="pill">Expired</span>;
}

export default function AdminCompanies() {
  const [companies, setCompanies] = useState(null); // null = loading
  const [error, setError] = useState('');

  // click-to-expand payment history
  const [selectedCompany, setSelectedCompany] = useState(null);
  const [periods, setPeriods] = useState(null);
  const [periodsError, setPeriodsError] = useState('');

  useEffect(() => {
    client.get('/admin/companies-overview')
      .then(res => setCompanies(res.data.companies))
      .catch(err => {
        setError(err.response?.data?.message || 'Could not load companies.');
        setCompanies([]);
      });
  }, []);

  async function openCompany(company) {
    setSelectedCompany(company);
    setPeriods(null);
    setPeriodsError('');
    try {
      const res = await client.get(`/admin/companies/${company.id}/payments`);
      setPeriods(res.data.periods);
    } catch (err) {
      setPeriodsError(err.response?.data?.message || 'Could not load payment history.');
    }
  }

  function closeCompany() {
    setSelectedCompany(null);
    setPeriods(null);
  }

  const paidCount = companies?.filter(c => c.last_paid_at).length || 0;

  return (
    <section>
      <div className="eyebrow">Admin only</div>
      <h1 className="screen-title">Companies</h1>
      <p className="screen-sub">Every company signed up, and whether they've actually paid for a payroll run. Click a row to see their full payment history — every month, not just the total.</p>

      {error && <p className="error-text">{error}</p>}

      {companies === null ? (
        <p style={{ color: 'var(--text-soft)', fontSize: '14px' }}>Loading…</p>
      ) : companies.length === 0 ? (
        <div className="card"><div className="empty-state">No companies signed up yet.</div></div>
      ) : (
        <>
          <div className="summary-strip" style={{ marginBottom: '20px' }}>
            <div className="sum-box"><div className="label">Total signed up</div><div className="val">{companies.length}</div></div>
            <div className="sum-box"><div className="label">Have paid at least once</div><div className="val">{paidCount}</div></div>
          </div>

          <div className="card">
            <table>
              <thead>
                <tr>
                  <th>Company</th>
                  <th>Owner</th>
                  <th>Signed up</th>
                  <th className="amt">Employees</th>
                  <th className="amt">Total paid (KES)</th>
                  <th>Last paid</th>
                </tr>
              </thead>
              <tbody>
                {companies.map(c => (
                  <tr key={c.id} style={{ cursor: 'pointer' }} onClick={() => openCompany(c)}>
                    <td><span className="emp-name-link">{c.company_name}</span></td>
                    <td>
                      {c.owner_name || '—'}
                      {c.owner_email && <div style={{ fontSize: '12px', color: 'var(--text-soft)' }}>{c.owner_email}</div>}
                    </td>
                    <td>{fmtDate(c.created_at)}</td>
                    <td className="amt num">{c.employee_count}</td>
                    <td className="amt num">{fmtMoney(c.total_paid)}</td>
                    <td>
                      {c.last_paid_at ? (
                        <span className="pill calc"><span className="dotstamp"></span>{fmtDate(c.last_paid_at)}</span>
                      ) : (
                        <span className="pill">Never paid</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {selectedCompany && (
        <div className="modal-backdrop" onClick={closeCompany}>
          <div className="modal-card" onClick={e => e.stopPropagation()}>
            <h3>{selectedCompany.company_name}</h3>
            <p className="field-caption" style={{ marginTop: '-6px', marginBottom: '16px' }}>
              {selectedCompany.owner_name || 'No owner user'} {selectedCompany.owner_email ? `— ${selectedCompany.owner_email}` : ''}
            </p>

            {periodsError ? (
              <p className="error-text">{periodsError}</p>
            ) : periods === null ? (
              <p style={{ color: 'var(--text-soft)', fontSize: '14px' }}>Loading payment history…</p>
            ) : periods.length === 0 ? (
              <div className="empty-state">This company has never confirmed a payroll period.</div>
            ) : (
              <table>
                <thead>
                  <tr>
                    <th>Period</th>
                    <th>Status</th>
                    <th className="amt">Employees</th>
                    <th className="amt">Amount</th>
                    <th>Paid</th>
                  </tr>
                </thead>
                <tbody>
                  {periods.map(p => (
                    <tr key={p.id}>
                      <td>
                        {MONTH_NAMES[p.payroll_month]} {p.payroll_year}
                        {p.is_correction && (
                          <div style={{ fontSize: '11px', color: 'var(--rust)' }}>
                            correction of #{p.correction_of}
                          </div>
                        )}
                      </td>
                      <td>{statusPill(p.status)}</td>
                      <td className="amt num">{p.employee_count}</td>
                      <td className="amt num">{fmtMoney(p.amount_due)}</td>
                      <td style={{ fontSize: '12.5px', color: 'var(--text-soft)' }}>{fmtDateTime(p.paid_at)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}

            <div className="modal-close-row">
              <button className="ghost" type="button" onClick={closeCompany}>Close</button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}