import { useState, useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import client from '../api/client';
import { downloadFile } from '../utils/downloadFile';

const MONTH_NAMES = ['', 'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'];

export default function Downloads() {
  const location = useLocation();
  const now = new Date();
  const [month] = useState(location.state?.month || now.getMonth() + 1);
  const [year] = useState(location.state?.year || now.getFullYear());
  const [runs, setRuns] = useState(null); // null = loading, [] = nothing paid yet
  const [companyName, setCompanyName] = useState('');
  const [bankName, setBankName] = useState('');
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    client.get('/companies/me').then(res => {
      setCompanyName(res.data.company?.company_name || '');
      setBankName(res.data.company?.selected_bank || '');
    }).catch(() => {});
  }, []);

  useEffect(() => {
    (async () => {
      try {
        const res = await client.get(`/payroll/${month}/${year}`);
        setRuns(res.data.runs);
      } catch {
        setRuns([]);
      }
    })();
  }, [month, year]);

  async function handle(key, fn) {
    setBusy(key);
    setError('');
    try {
      await fn();
    } catch (err) {
      setError(err.response?.data?.message || 'Could not download that file.');
    } finally {
      setBusy('');
    }
  }

  return (
    <section>
      <div className="eyebrow">{MONTH_NAMES[month]} {year}</div>
      <h1 className="screen-title">Download centre</h1>

      {runs === null && <p style={{ color: 'var(--text-soft)', fontSize: '14px' }}>Loading…</p>}

      {runs !== null && runs.length === 0 && (
        <div className="card">
          <div className="empty-state">No paid payroll for {MONTH_NAMES[month]} {year} yet — pay it first on the Pay & unlock page.</div>
        </div>
      )}

      {runs !== null && runs.length > 0 && (
        <>
          <div className="seal-row" style={{ marginBottom: '28px' }}>
            <div className="seal teal stamped">
              <svg viewBox="0 0 80 80"><circle className="ring-outer" cx="40" cy="40" r="37" /><circle className="ring-inner" cx="40" cy="40" r="30" /></svg>
              <div className="seal-label">PAID<br />{MONTH_NAMES[month].slice(0, 3).toUpperCase()} '{String(year).slice(-2)}</div>
            </div>
            <div className="seal-caption">
              Payment confirmed for <b>{runs.length} employees</b>{companyName ? <> at <b>{companyName}</b></> : null}. Everything below is ready to download.
            </div>
          </div>

          <div className="dl-list">
            <div className="dl-item">
              <div className="dl-left">
                <div className="dl-icon">P</div>
                <div>
                  <div className="dl-name">Payslips — all {runs.length} employees</div>
                  <div className="dl-meta">Combined PDF · one page per employee</div>
                </div>
              </div>
              <div className="dl-right">
                <button className="ghost" disabled={busy === 'payslips'}
                  onClick={() => handle('payslips', () => downloadFile(`/payslips/download-all/${month}/${year}`, `All_Payslips_${month}_${year}.pdf`))}>
                  {busy === 'payslips' ? 'Preparing…' : 'Download'}
                </button>
              </div>
            </div>

            <div className="dl-item">
              <div className="dl-left">
                <div className="dl-icon">K</div>
                <div>
                  <div className="dl-name">KRA P10 — Employee Details CSV</div>
                  <div className="dl-meta">Import into Sheet B of your P10 template</div>
                </div>
              </div>
              <div className="dl-right">
                <button className="ghost" disabled={busy === 'p10'}
                  onClick={() => handle('p10', () => downloadFile(`/p10/employee-details/${month}/${year}`, `B_Employees_Dtls_Simp_${month}_${year}.csv`))}>
                  {busy === 'p10' ? 'Preparing…' : 'Download'}
                </button>
              </div>
            </div>

            <div className="dl-item">
              <div className="dl-left">
                <div className="dl-icon">N</div>
                <div>
                  <div className="dl-name">NSSF return file</div>
                  <div className="dl-meta">Tier I &amp; II, ready for the NSSF i-portal</div>
                </div>
              </div>
              <div className="dl-right">
                <button className="ghost" disabled={busy === 'nssf'}
                  onClick={() => handle('nssf', () => downloadFile(`/nssf/export/${month}/${year}`, `NSSF_Payroll_${month}_${year}.xlsx`))}>
                  {busy === 'nssf' ? 'Preparing…' : 'Download'}
                </button>
              </div>
            </div>

            <div className="dl-item">
              <div className="dl-left">
                <div className="dl-icon">S</div>
                <div>
                  <div className="dl-name">SHIF contribution file</div>
                  <div className="dl-meta">Bulk contribution upload file</div>
                </div>
              </div>
              <div className="dl-right">
                <button className="ghost" disabled={busy === 'shif'}
                  onClick={() => handle('shif', () => downloadFile(`/shif/export/${month}/${year}`, `SHIF_Contributions_${month}_${year}.xlsx`))}>
                  {busy === 'shif' ? 'Preparing…' : 'Download'}
                </button>
              </div>
            </div>

            <div className="dl-item">
              <div className="dl-left">
                <div className="dl-icon">{bankName ? bankName.charAt(0) : 'B'}</div>
                <div>
                  <div className="dl-name">{bankName || 'Bank'} bulk payment file</div>
                  <div className="dl-meta">Mapped to your bank's real upload format, once it's been set up</div>
                </div>
              </div>
              <div className="dl-right">
                <button className="ghost" disabled={busy === 'bank'}
                  onClick={() => handle('bank', () => downloadFile(`/payroll/bank-file/${month}/${year}`, `Bank_File_${month}_${year}.csv`))}>
                  {busy === 'bank' ? 'Preparing…' : 'Download'}
                </button>
              </div>
            </div>
          </div>

          <h4 style={{ marginTop: '28px', marginBottom: '8px' }}>Individual payslips</h4>
          <table>
            <thead><tr><th>Name</th><th className="amt">Net pay</th><th></th></tr></thead>
            <tbody>
              {runs.map(r => (
                <tr key={r.id}>
                  <td>{r.full_name}</td>
                  <td className="amt num">{Number(r.net_pay).toLocaleString('en-KE', { minimumFractionDigits: 2 })}</td>
                  <td className="amt">
                    <button className="ghost" disabled={busy === `slip-${r.employee_id}`}
                      onClick={() => handle(`slip-${r.employee_id}`, () => downloadFile(`/payslips/${r.employee_id}/${month}/${year}/download`, `Payslip_${r.full_name}.pdf`))}>
                      {busy === `slip-${r.employee_id}` ? 'Preparing…' : 'Download'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}

      {error && <p className="error-text">{error}</p>}
    </section>
  );
}