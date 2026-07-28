import { useState, useEffect, useRef } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import client from '../api/client';

const MONTH_NAMES = ['', 'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'];

const fmt = n => Number(n || 0).toLocaleString('en-KE', { minimumFractionDigits: 2 });

// Masks a real phone number the same way the mockup showed it: "0722 •• •• 41"
function maskPhone(digits) {
  if (!digits || digits.length < 4) return digits || '';
  const last2 = digits.slice(-2);
  return `${digits.slice(0, 4)} •• •• ${last2}`;
}

export default function Pay() {
  const navigate = useNavigate();
  const location = useLocation();
  const now = new Date();
  const [month] = useState(location.state?.month || now.getMonth() + 1);
  const [year] = useState(location.state?.year || now.getFullYear());

  const [pending, setPending] = useState(null);
  const [phoneNumber, setPhoneNumber] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [stage, setStage] = useState('loading');
  const [error, setError] = useState('');
  const pollRef = useRef(null);

  useEffect(() => {
    client.get('/companies/me').then(res => setCompanyName(res.data.company?.company_name || '')).catch(() => {});
  }, []);

  async function loadStatus() {
    try {
      const res = await client.get(`/payroll/${month}/${year}/status`);
      if (res.data.paid && !res.data.pending) {
        setStage('paid');
      } else if (res.data.justFailed) {
        setError('The last M-Pesa payment attempt failed or was cancelled. You can try again.');
        setStage('noPending');
      } else if (res.data.pending) {
        setPending(res.data.pending);
        setStage('ready');
      } else {
        setStage('noPending');
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Could not load payment status.');
      setStage('noPending');
    }
  }

  useEffect(() => {
    loadStatus();
    return () => { if (pollRef.current) clearInterval(pollRef.current); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  function startPolling() {
    pollRef.current = setInterval(async () => {
      try {
        const res = await client.get(`/payroll/${month}/${year}/status`);
        if (res.data.paid && !res.data.pending) {
          clearInterval(pollRef.current);
          setStage('paid');
        } else if (res.data.justFailed) {
          clearInterval(pollRef.current);
          setError('The M-Pesa payment failed or was cancelled. You can try again.');
          setStage('noPending');
        }
      } catch {
        // transient — keep polling, next tick will retry
      }
    }, 4000);
  }

  async function handlePay(e) {
    e.preventDefault();
    setError('');
    const digitsOnly = phoneNumber.replace(/\D/g, '').replace(/^0/, '');
    if (digitsOnly.length !== 9) {
      setError('Enter a valid 9-digit number after 254 (e.g. 712345678).');
      return;
    }
    try {
      await client.post(`/payroll/${month}/${year}/pay`, { phoneNumber: `254${digitsOnly}` });
      setStage('waiting');
      startPolling();
    } catch (err) {
      setError(err.response?.data?.message || 'Could not send the M-Pesa prompt.');
    }
  }

  return (
    <section>
      <div className="eyebrow">Billing · {MONTH_NAMES[month]} {year}</div>
      <h1 className="screen-title">Pay &amp; unlock downloads</h1>
      <p className="screen-sub">KES 30 per employee, per month. Payslips and filing files unlock the moment payment is confirmed.</p>

      {stage === 'loading' && <p style={{ color: 'var(--text-soft)', fontSize: '14px' }}>Loading…</p>}

      {stage === 'noPending' && (
        <div className="card">
          <div className="empty-state">Nothing is waiting on payment right now.</div>
          <div className="row-actions">
            <button className="ghost" type="button" onClick={() => navigate('/app/run')}>Go to Run payroll</button>
          </div>
        </div>
      )}

      {stage === 'paid' && (
        <div className="card">
          <div className="empty-state">{MONTH_NAMES[month]} {year} payroll is paid. This is now the current run.</div>
          <div className="row-actions">
            <button className="primary" type="button" onClick={() => navigate('/app/downloads', { state: { month, year } })} style={{ width: 'auto' }}>
              Go to Downloads
            </button>
          </div>
        </div>
      )}

      {(stage === 'ready' || stage === 'waiting') && pending && (
        <div className="invoice">
          <div className="invoice-head">
            <div>
              <div className="label">Amount due</div>
              <div className="amount num">KES {fmt(pending.amount_due)}</div>
            </div>
            <div className="to">
              Billed to<br />
              <b>{companyName || 'Your company'}</b><br />
              {pending.employee_count} employees × KES 30
            </div>
          </div>

          <div className="invoice-body">
            {stage === 'ready' ? (
              <form onSubmit={handlePay}>
                <div className="field">
                  <label>M-Pesa phone number</label>
                  <div style={{ display: 'flex', alignItems: 'stretch' }}>
                    <span style={{
                      display: 'flex', alignItems: 'center', padding: '0 12px',
                      border: '1px solid var(--line)', borderRight: 'none',
                      borderRadius: '8px 0 0 8px', background: 'var(--paper-2)', fontSize: '14px'
                    }}>+254</span>
                    <input
                      type="tel"
                      placeholder="712345678"
                      value={phoneNumber}
                      onChange={e => setPhoneNumber(e.target.value.replace(/\D/g, '').slice(0, 10))}
                      style={{ borderRadius: '0 8px 8px 0' }}
                      required
                    />
                  </div>
                </div>
                <div className="invoice-line"><span>Payslips &amp; filings for</span><span>{MONTH_NAMES[month]} {year}</span></div>
                <div className="invoice-actions">
                  <span className="pay-status">Not yet sent</span>
                  <div style={{ display: 'flex', gap: '10px' }}>
                    <button className="gold" type="submit">Send M-Pesa prompt</button>
                  </div>
                </div>
              </form>
            ) : (
              <>
                <div className="invoice-line"><span>M-Pesa number</span><span className="num">{maskPhone(phoneNumber)}</span></div>
                <div className="invoice-line"><span>Payslips &amp; filings for</span><span>{MONTH_NAMES[month]} {year}</span></div>
                <div className="invoice-actions">
                  <span className="pay-status">Check the phone — enter the M-Pesa PIN to complete payment. This updates automatically.</span>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {error && <p className="error-text">{error}</p>}
    </section>
  );
}