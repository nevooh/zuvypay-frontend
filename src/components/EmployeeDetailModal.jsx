import { breakdownPayeBands } from '../utils/payeBrackets';

const fmt = n => Number(n || 0).toLocaleString('en-KE', { minimumFractionDigits: 2 });

/**
 * detail shape:
 * {
 *   fullName, basicPay, nonCashBenefits, grossPay, taxableIncome,
 *   allowances: [{ name, amount, taxable }] | null (null when only an aggregate total is available, e.g. from history),
 *   allowancesTotal,
 *   nssf, shif, housingLevy, mortgageRelief, pensionRelief, insuranceRelief, paye, netPay
 * }
 */
export default function EmployeeDetailModal({ detail, onClose }) {
  if (!detail) return null;
  const bands = breakdownPayeBands(detail.taxableIncome);

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card" onClick={e => e.stopPropagation()} style={{ maxWidth: '640px' }}>
        <h3>{detail.fullName}</h3>

        <div className="summary-strip" style={{ marginTop: '8px' }}>
          <div className="sum-box"><div className="label">Gross pay</div><div className="val num">{fmt(detail.grossPay)}</div></div>
          <div className="sum-box"><div className="label">Taxable income</div><div className="val num">{fmt(detail.taxableIncome)}</div></div>
          <div className="sum-box"><div className="label">Net pay</div><div className="val num">{fmt(detail.netPay)}</div></div>
        </div>

        <h4 style={{ marginTop: '20px', marginBottom: '6px' }}>Pay components</h4>
        <table>
          <tbody>
            <tr><td>Basic salary</td><td className="amt num">{fmt(detail.basicPay)}</td></tr>
            {detail.allowances && detail.allowances.length > 0 ? (
              detail.allowances.map((a, i) => (
                <tr key={i}>
                  <td>{a.name} {a.taxable ? '' : <span style={{ color: 'var(--text-soft)' }}>(non-taxable)</span>}</td>
                  <td className="amt num">{fmt(a.amount)}</td>
                </tr>
              ))
            ) : (
              <tr><td>Allowances</td><td className="amt num">{fmt(detail.allowancesTotal)}</td></tr>
            )}
            {Number(detail.nonCashBenefits) > 0 && (
              <tr><td>Non-cash benefits (car/house)</td><td className="amt num">{fmt(detail.nonCashBenefits)}</td></tr>
            )}
          </tbody>
        </table>

        <h4 style={{ marginTop: '20px', marginBottom: '6px' }}>Deductions</h4>
        <table>
          <tbody>
            <tr><td>NSSF</td><td className="amt num">{fmt(detail.nssf)}</td></tr>
            <tr><td>SHIF</td><td className="amt num">{fmt(detail.shif)}</td></tr>
            <tr><td>Housing Levy</td><td className="amt num">{fmt(detail.housingLevy)}</td></tr>
            {Number(detail.mortgageRelief) > 0 && (
              <tr><td>Mortgage interest relief applied</td><td className="amt num">-{fmt(detail.mortgageRelief)}</td></tr>
            )}
            {Number(detail.pensionRelief) > 0 && (
              <tr><td>Pension contribution relief applied</td><td className="amt num">-{fmt(detail.pensionRelief)}</td></tr>
            )}
            {Number(detail.insuranceRelief) > 0 && (
              <tr><td>Insurance relief applied</td><td className="amt num">-{fmt(detail.insuranceRelief)}</td></tr>
            )}
            <tr><td><strong>Tax (PAYE / Withholding)</strong></td><td className="amt num"><strong>{fmt(detail.paye)}</strong></td></tr>
          </tbody>
        </table>

        <h4 style={{ marginTop: '20px', marginBottom: '6px' }}>PAYE tax bands applied</h4>
        <table>
          <thead>
            <tr><th>Band</th><th className="amt">Rate</th><th className="amt">Amount taxed</th><th className="amt">Tax</th></tr>
          </thead>
          <tbody>
            {bands.map((b, i) => (
              <tr key={i}>
                <td>{b.label}</td>
                <td className="amt">{(b.rate * 100).toFixed(1)}%</td>
                <td className="amt num">{fmt(b.amountTaxed)}</td>
                <td className="amt num">{fmt(b.tax)}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <div className="modal-close-row">
          <button className="ghost" type="button" onClick={onClose}>Close</button>
        </div>
      </div>
    </div>
  );
}