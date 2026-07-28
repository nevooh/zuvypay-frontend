import { useState, useEffect } from 'react';
import client from '../api/client';
import { downloadFile } from '../utils/downloadFile';
import EmployeeDetailModal from '../components/EmployeeDetailModal';

const MONTH_NAMES = ['', 'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'];

const fmt = n => Number(n || 0).toLocaleString('en-KE', { minimumFractionDigits: 2 });
const fmtDate = d => d ? new Date(d).toLocaleString('en-KE', { dateStyle: 'medium', timeStyle: 'short' }) : '—';

function detailFromSavedRow(r) {
  return {
    fullName: r.full_name,
    basicPay: r.basic_pay_snapshot,
    allowances: null,
    allowancesTotal: r.allowances_snapshot,
    nonCashBenefits: r.non_cash_benefits_snapshot,
    grossPay: r.gross_pay,
    taxableIncome: r.taxable_income,
    nssf: r.nssf_deduction,
    shif: r.shif_deduction,
    housingLevy: r.housing_levy,
    mortgageRelief: r.mortgage_relief_applied,
    pensionRelief: r.pension_relief_applied,
    insuranceRelief: r.insurance_relief_applied,
    paye: Number(r.paye_tax || 0) + Number(r.withholding_tax_applied || 0),
    netPay: r.net_pay
  };
}

export default function History() {
  const [periods, setPeriods] = useState(null);
  const [selected, setSelected] = useState(null); // period object once opened
  const [runs, setRuns] = useState([]);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [selectedEmployee, setSelectedEmployee] = useState(null);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    (async () => {
      try {
        const res = await client.get('/payroll/history');
        setPeriods(res.data.periods);
      } catch (err) {
        setError(err.response?.data?.message || 'Could not load payroll history.');
        setPeriods([]);
      }
    })();
  }, []);

  async function openPeriod(period) {
    setSelected(period);
    setLoadingDetail(true);
    setError('');
    try {
      const res = await client.get(`/payroll/history/${period.id}`);
      setRuns(res.data.runs);
    } catch (err) {
      setError(err.response?.data?.message || 'Could not load this period.');
    } finally {
      setLoadingDetail(false);
    }
  }

  async function handleDownload(key, url, filename) {
    setBusy(key);
    setError('');
    try {
      await downloadFile(url, filename);
    } catch (err) {
      setError(err.response?.data?.message || 'Could not download that file.');
    } finally {
      setBusy('');
    }
  }

  if (selected) {
    const m = selected.payroll_month, y = selected.payroll_year, pid = selected.id;
    return (
      <section>
        <div className="eyebrow">{MONTH_NAMES[m]} {y}{selected.is_correction ? ' — Correction' : ''}</div>
        <h1 className="screen-title">Payroll run detail</h1>
        <p className="screen-sub">
          Confirmed by {fmtDate(selected.confirmed_at)} · Paid {fmtDate(selected.paid_at)}
          {selected.is_correction && ' · This is a correction on top of an earlier paid run — that original is unchanged and still in this list.'}
        </p>

        <div className="row-actions" style={{ marginBottom: '16px' }}>
          <button className="ghost" type="button" onClick={() => { setSelected(null); setRuns([]); }}>← Back to History</button>
        </div>

        {loadingDetail ? (
          <p style={{ color: 'var(--text-soft)', fontSize: '14px' }}>Loading…</p>
        ) : (
          <div className="card">
            <div className="row-actions" style={{ flexWrap: 'wrap', gap: '10px', marginBottom: '16px' }}>
              <button className="primary" style={{ width: 'auto' }} disabled={busy === 'bank'}
                onClick={() => handleDownload('bank', `/payroll/bank-file/${m}/${y}?periodId=${pid}`, `Bank_File_${m}_${y}.csv`)}>
                {busy === 'bank' ? 'Preparing…' : 'Bank bulk upload (CSV)'}
              </button>
              <button className="ghost" disabled={busy === 'payslips'}
                onClick={() => handleDownload('payslips', `/payslips/download-all/${m}/${y}?periodId=${pid}`, `All_Payslips_${m}_${y}.pdf`)}>
                {busy === 'payslips' ? 'Preparing…' : 'All payslips (combined PDF)'}
              </button>
              <button className="ghost" disabled={busy === 'p10'}
                onClick={() => handleDownload('p10', `/p10/employee-details/${m}/${y}?periodId=${pid}`, `B_Employees_Dtls_Simp_${m}_${y}.csv`)}>
                {busy === 'p10' ? 'Preparing…' : 'KRA P10 employee details'}
              </button>
              <button className="ghost" disabled={busy === 'nssf'}
                onClick={() => handleDownload('nssf', `/nssf/export/${m}/${y}?periodId=${pid}`, `NSSF_Payroll_${m}_${y}.xlsx`)}>
                {busy === 'nssf' ? 'Preparing…' : 'NSSF contribution file'}
              </button>
              <button className="ghost" disabled={busy === 'shif'}
                onClick={() => handleDownload('shif', `/shif/export/${m}/${y}?periodId=${pid}`, `SHIF_Contributions_${m}_${y}.xlsx`)}>
                {busy === 'shif' ? 'Preparing…' : 'SHIF contribution file'}
              </button>
            </div>

            <table>
              <thead>
                <tr>
                  <th>Name</th><th className="amt">Gross</th><th className="amt">Tax</th>
                  <th className="amt">NSSF</th><th className="amt">SHIF</th><th className="amt">Housing</th><th className="amt">Net</th>
                </tr>
              </thead>
              <tbody>
                {runs.map(r => (
                  <tr key={r.id} onClick={() => setSelectedEmployee(detailFromSavedRow(r))} style={{ cursor: 'pointer' }}>
                    <td>{r.full_name}</td>
                    <td className="amt num">{fmt(r.gross_pay)}</td>
                    <td className="amt num">{fmt(Number(r.paye_tax || 0) + Number(r.withholding_tax_applied || 0))}</td>
                    <td className="amt num">{fmt(r.nssf_deduction)}</td>
                    <td className="amt num">{fmt(r.shif_deduction)}</td>
                    <td className="amt num">{fmt(r.housing_levy)}</td>
                    <td className="amt num">{fmt(r.net_pay)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {error && <p className="error-text">{error}</p>}
        {selectedEmployee && <EmployeeDetailModal detail={selectedEmployee} onClose={() => setSelectedEmployee(null)} />}
      </section>
    );
  }

  return (
    <section>
      <h1 className="screen-title">History</h1>
      <p className="screen-sub">Every payroll run ever confirmed for this company — corrections stay linked to the original they correct.</p>

      {periods === null && <p style={{ color: 'var(--text-soft)', fontSize: '14px' }}>Loading…</p>}

      {periods !== null && periods.length === 0 && (
        <div className="card"><div className="empty-state">No payroll history yet.</div></div>
      )}

      {periods !== null && periods.length > 0 && (
        <div className="card">
          <table>
            <thead>
              <tr>
                <th>Period</th><th>Status</th><th>Confirmed by</th><th>Paid by</th><th className="amt">Employees</th><th className="amt">Amount</th><th></th>
              </tr>
            </thead>
            <tbody>
              {periods.map(p => (
                <tr key={p.id} onClick={() => openPeriod(p)} style={{ cursor: 'pointer' }}>
                  <td>{MONTH_NAMES[p.payroll_month]} {p.payroll_year}{p.is_correction ? ' (correction)' : ''}</td>
                  <td>
                   <span className={`pill ${p.status === 'PAID' ? 'calc' : ''}`}>
  <span className="dotstamp"></span>
  {p.status === 'PAID' ? 'Paid' : p.status === 'EXPIRED' ? 'Expired (never paid)' : 'Pending payment'}
</span>
                  </td>
                  <td>{p.confirmed_by_name || '—'}</td>
                  <td>{p.paid_by_name || '—'}</td>
                  <td className="amt">{p.employee_count}</td>
                  <td className="amt num">{fmt(p.amount_due)}</td>
                  <td className="amt">View →</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {error && <p className="error-text">{error}</p>}
    </section>
  );
}