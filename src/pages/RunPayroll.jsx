import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import client from '../api/client';
import EmployeeDetailModal from '../components/EmployeeDetailModal';

const MONTH_NAMES = ['', 'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'];

const fmt = n => Number(n || 0).toLocaleString('en-KE', { minimumFractionDigits: 2 });

// Builds the normalized shape EmployeeDetailModal expects out of a PREVIEW
// item (fresh from /calculate, still unsaved — has the itemized allowance list).
function detailFromPreview(item) {
  const c = item.calculations;
  return {
    fullName: item.fullName,
    basicPay: c.metrics.basicPaySnapshot,
    allowances: item.customPayments.filter(p => p.type_category === 'ALLOWANCE')
      .map(p => ({ name: p.name, amount: p.amount, taxable: p.is_taxable })),
    nonCashBenefits: c.metrics.nonCashBenefitsSnapshot,
    grossPay: c.metrics.grossSalary,
    taxableIncome: c.metrics.taxableIncomeBeforeBrackets,
    nssf: c.employeeDeductions.nssf,
    shif: c.employeeDeductions.shif,
    housingLevy: c.employeeDeductions.housingLevy,
    mortgageRelief: c.employeeDeductions.mortgageReliefApplied,
    pensionRelief: c.employeeDeductions.pensionReliefApplied,
    insuranceRelief: c.employeeDeductions.insuranceReliefApplied,
    // PAYE and withholding tax are mutually exclusive per employee (regular
    // staff pay PAYE, non-executive directors pay flat withholding tax
    // instead) — summing them is always safe and shows the real tax either
    // way, instead of PAYE alone misleadingly reading 0 for a director.
    paye: Number(c.employeeDeductions.payeTax || 0) + Number(c.employeeDeductions.withholdingTaxApplied || 0),
    netPay: c.metrics.netPay
  };
}

// Builds the same normalized shape out of an already-SAVED payroll_runs row
// (used when viewing a paid period) — no itemized allowance list is stored,
// only the aggregate snapshot, so allowances shows as one combined line.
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

export default function RunPayroll() {
  const navigate = useNavigate();
  const now = new Date();

  // Bounded to the current month and 3 months back — old enough to cover a
  // late/belated run, not so open-ended that you can back-date payroll from
  // a year ago (KRA filing deadlines make that its own separate problem).
  // No future months: you can't run payroll for something that hasn't happened.
  const periodOptions = [];
  for (let i = 0; i < 4; i++) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    periodOptions.push({ month: d.getMonth() + 1, year: d.getFullYear() });
  }

  const [month, setMonth] = useState(periodOptions[0].month);
  const [year, setYear] = useState(periodOptions[0].year);

  function handlePeriodChange(e) {
    const [m, y] = e.target.value.split('-').map(Number);
    setMonth(m);
    setYear(y);
  }

  const [phase, setPhase] = useState('loading'); // loading | empty | preview | pendingPayment | paid
  const [preview, setPreview] = useState([]);     // unsaved preview rows from /calculate
  const [paidRuns, setPaidRuns] = useState([]);   // saved rows for an already-PAID month
  const [paidPeriod, setPaidPeriod] = useState(null); // the period row itself — who confirmed/paid it
  const [existingPaidPeriod, setExistingPaidPeriod] = useState(null);
  const [calculating, setCalculating] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState('');
  const [selectedDetail, setSelectedDetail] = useState(null);
  const [correctionWarning, setCorrectionWarning] = useState(null); // holds the 409 payload while we ask for a typed confirmation

  async function loadStatus() {
    setPhase('loading');
    setError('');
    try {
      const statusRes = await client.get(`/payroll/${month}/${year}/status`);
      const { pending, paid } = statusRes.data;

      if (pending) {
        setPhase('pendingPayment');
      } else if (paid) {
        const runsRes = await client.get(`/payroll/${month}/${year}`);
        setPaidRuns(runsRes.data.runs);
        setPaidPeriod(paid);
        setPhase('paid');
      } else {
        setPhase('empty');
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Could not load payroll status.');
      setPhase('empty');
    }
  }

  useEffect(() => {
    setPreview([]);
    setError('');
    loadStatus();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [month, year]);

  async function handleCalculate() {
    setCalculating(true);
    setError('');
    try {
      const res = await client.post('/payroll/calculate', { month, year });
      setPreview(res.data.preview);
      setExistingPaidPeriod(res.data.existingPaidPeriod);
      setPhase('preview');
    } catch (err) {
      setError(err.response?.data?.message || 'Could not calculate payroll. Check that employees exist.');
    } finally {
      setCalculating(false);
    }
  }

  async function doConfirm(acknowledgeCorrection) {
    setConfirming(true);
    setError('');
    try {
      await client.post(`/payroll/${month}/${year}/confirm`, { acknowledgeCorrection });
      setCorrectionWarning(null);
      navigate('/app/pay', { state: { month, year } });
    } catch (err) {
      if (err.response?.status === 409) {
        setCorrectionWarning(err.response.data);
      } else {
        setError(err.response?.data?.message || 'Could not confirm payroll.');
      }
    } finally {
      setConfirming(false);
    }
  }

  const totals = preview.reduce((acc, item) => ({
    gross: acc.gross + Number(item.calculations.metrics.grossSalary || 0),
    statutory: acc.statutory + Number(item.calculations.employeeDeductions.nssf || 0)
      + Number(item.calculations.employeeDeductions.shif || 0)
      + Number(item.calculations.employeeDeductions.housingLevy || 0)
      + Number(item.calculations.employeeDeductions.payeTax || 0)
      + Number(item.calculations.employeeDeductions.withholdingTaxApplied || 0),
    net: acc.net + Number(item.calculations.metrics.netPay || 0)
  }), { gross: 0, statutory: 0, net: 0 });

  return (
    <section>
      <div className="eyebrow">{MONTH_NAMES[month]} {year}</div>
      <h1 className="screen-title">Run payroll</h1>
      <p className="screen-sub">
        Statutory deductions calculated automatically using the current PAYE bands, NSSF Tier I/II, SHIF, and the Housing Levy.
        Nothing is saved until you confirm and pay.
      </p>

      <div className="field" style={{ maxWidth: '280px', marginBottom: '24px' }}>
        <label>Period</label>
        <select value={`${month}-${year}`} onChange={handlePeriodChange} disabled={phase === 'loading'}>
          {periodOptions.map(p => (
            <option key={`${p.month}-${p.year}`} value={`${p.month}-${p.year}`}>
              {MONTH_NAMES[p.month]} {p.year}{p.month === now.getMonth() + 1 && p.year === now.getFullYear() ? ' (current)' : ''}
            </option>
          ))}
        </select>
        <p className="field-caption">
          Doing a belated run for an earlier month? Pick it here — this choice carries through to Confirm and Pay, it won't silently switch back to today.
        </p>
      </div>

      {phase === 'loading' && <p style={{ color: 'var(--text-soft)', fontSize: '14px' }}>Loading…</p>}

      {phase === 'empty' && (
        <div className="card">
          <div className="empty-state">No payroll calculated for {MONTH_NAMES[month]} {year} yet.</div>
          <div className="row-actions">
            <button className="primary" type="button" onClick={handleCalculate} disabled={calculating} style={{ width: 'auto' }}>
              {calculating ? 'Calculating…' : 'Run payroll'}
            </button>
          </div>
        </div>
      )}

      {phase === 'pendingPayment' && (
        <div className="card">
          <div className="empty-state">
            Payroll for {MONTH_NAMES[month]} {year} is confirmed and waiting on payment.
          </div>
          <div className="row-actions">
            <button className="primary" type="button" onClick={() => navigate('/app/pay')} style={{ width: 'auto' }}>
              Go to payment
            </button>
          </div>
        </div>
      )}

      {(phase === 'preview' || phase === 'paid') && (
        <>
          {phase === 'preview' && (
            <div className="card" style={{ borderColor: 'var(--rust)', marginBottom: '16px' }}>
              <span className="pill calc"><span className="dotstamp"></span>Preview only — not saved yet</span>
              {existingPaidPeriod && (
                <p style={{ marginTop: '8px', fontSize: '14px' }}>
                  {MONTH_NAMES[month]} {year} was already paid on {new Date(existingPaidPeriod.paid_at).toLocaleDateString()}.
                  Confirming this will create a correction run — the original paid figures stay untouched in History.
                </p>
              )}
            </div>
          )}

          <div className="summary-strip">
            <div className="sum-box"><div className="label">Employees</div><div className="val">{(phase === 'preview' ? preview : paidRuns).length}</div></div>
            <div className="sum-box"><div className="label">Gross payroll</div><div className="val num">
              {fmt(phase === 'preview' ? totals.gross : paidRuns.reduce((s, r) => s + Number(r.gross_pay), 0))}
            </div></div>
            <div className="sum-box"><div className="label">Total statutory</div><div className="val num">
              {fmt(phase === 'preview' ? totals.statutory : paidRuns.reduce((s, r) => s + Number(r.nssf_deduction) + Number(r.shif_deduction) + Number(r.housing_levy) + Number(r.paye_tax) + Number(r.withholding_tax_applied || 0), 0))}
            </div></div>
            <div className="sum-box"><div className="label">Net payable</div><div className="val num">
              {fmt(phase === 'preview' ? totals.net : paidRuns.reduce((s, r) => s + Number(r.net_pay), 0))}
            </div></div>
          </div>

          <div className="card">
            <table>
              <thead>
                <tr>
                  <th>Name</th><th className="amt">Gross</th><th className="amt">Tax</th>
                  <th className="amt">NSSF</th><th className="amt">SHIF</th><th className="amt">Housing</th><th className="amt">Net</th>
                </tr>
              </thead>
              <tbody>
                {phase === 'preview' ? preview.map(item => (
                  <tr key={item.employeeId} onClick={() => setSelectedDetail(detailFromPreview(item))} style={{ cursor: 'pointer' }}>
                    <td>{item.fullName}</td>
                    <td className="amt num">{fmt(item.calculations.metrics.grossSalary)}</td>
                    <td className="amt num">{fmt(Number(item.calculations.employeeDeductions.payeTax || 0) + Number(item.calculations.employeeDeductions.withholdingTaxApplied || 0))}</td>
                    <td className="amt num">{fmt(item.calculations.employeeDeductions.nssf)}</td>
                    <td className="amt num">{fmt(item.calculations.employeeDeductions.shif)}</td>
                    <td className="amt num">{fmt(item.calculations.employeeDeductions.housingLevy)}</td>
                    <td className="amt num">{fmt(item.calculations.metrics.netPay)}</td>
                  </tr>
                )) : paidRuns.map(r => (
                  <tr key={r.id} onClick={() => setSelectedDetail(detailFromSavedRow(r))} style={{ cursor: 'pointer' }}>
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

            <div className="row-actions">
              {phase === 'preview' ? (
                <>
                  <button className="primary" type="button" onClick={() => doConfirm(false)} disabled={confirming} style={{ width: 'auto' }}>
                    {confirming ? 'Confirming…' : 'Confirm'}
                  </button>
                  <button className="ghost" type="button" onClick={() => setPhase('empty')} disabled={confirming}>
                    Discard preview
                  </button>
                </>
              ) : (
                <>
                  <span className="pill calc"><span className="dotstamp"></span>Paid — current run for this month</span>
                  {paidPeriod && (
                    <span style={{ fontSize: '12.5px', color: 'var(--text-soft)', marginLeft: '10px' }}>
                      Confirmed by {paidPeriod.confirmed_by_name || 'unknown'}, paid by {paidPeriod.paid_by_name || 'unknown'}
                    </span>
                  )}
                  <button className="ghost" type="button" onClick={handleCalculate} disabled={calculating}>
                    {calculating ? 'Calculating…' : 'Re-run this month (correction)'}
                  </button>
                </>
              )}
            </div>
          </div>
        </>
      )}

      {error && <p className="error-text">{error}</p>}

      {selectedDetail && <EmployeeDetailModal detail={selectedDetail} onClose={() => setSelectedDetail(null)} />}

      {correctionWarning && (
        <div className="modal-backdrop" onClick={() => setCorrectionWarning(null)}>
          <div className="modal-card" onClick={e => e.stopPropagation()} style={{ maxWidth: '480px' }}>
            <h3>This month was already paid</h3>
            <p style={{ fontSize: '14px' }}>{correctionWarning.message}</p>
            <p style={{ fontSize: '14px', color: 'var(--rust)' }}>
              The original paid figures will stay exactly as they are in History. This creates a new, separate
              correction run — it becomes the current record for downloads once paid.
            </p>
            <div className="modal-close-row">
              <button className="ghost" type="button" onClick={() => setCorrectionWarning(null)}>Cancel</button>
              <button className="primary" type="button" onClick={() => doConfirm(true)} disabled={confirming} style={{ width: 'auto' }}>
                {confirming ? 'Confirming…' : 'Yes, confirm the correction'}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}