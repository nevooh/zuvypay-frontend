import { useState, useEffect, useRef, useMemo } from 'react';
import client from '../api/client';

// Groups digits like a card number: "0470291883222" -> "0470 2918 8322 2"
function formatAccountDisplay(raw) {
  const digits = (raw || '').replace(/\D/g, '');
  return digits.replace(/(.{4})/g, '$1 ').trim();
}

export default function Company() {
  const [form, setForm] = useState({
    companyName: '', kraPin: '', nssfNumber: '', shaNumber: '', selectedBank: '',
    bankBranchCode: '', bankAccountNumber: ''
  });
  const [banks, setBanks] = useState([]);       // full 32-bank list, {bank_name, bank_code}
  const [readyBanks, setReadyBanks] = useState(new Set()); // banks with a confirmed template
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);

  // bank combobox state
  const [bankQuery, setBankQuery] = useState('');
  const [comboOpen, setComboOpen] = useState(false);
  const comboRef = useRef(null);

  // upload / submission state
  const [submission, setSubmission] = useState(null); // {status, submitted_at} | null
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const fileInputRef = useRef(null);

  useEffect(() => {
    async function load() {
      try {
        const [companyRes, banksRes, availableRes] = await Promise.all([
          client.get('/companies/me'),
          client.get('/bank/kenya-banks'),
          client.get('/bank/available')
        ]);
        const c = companyRes.data.company;
        setForm({
          companyName: c.company_name || '',
          kraPin: c.kra_pin || '',
          nssfNumber: c.nssf_number || '',
          shaNumber: c.sha_number || '',
          selectedBank: c.selected_bank || '',
          bankBranchCode: c.bank_branch_code || '',
          bankAccountNumber: (c.bank_account_number || '').replace(/\D/g, '')
        });
        setBankQuery(c.selected_bank || '');
        setBanks(banksRes.data.banks);
        setReadyBanks(new Set(availableRes.data.banks));
      } catch (err) {
        setError(err.response?.data?.message || 'Could not load company details.');
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  // whenever the selected bank changes, check this company's own submission status for it
  useEffect(() => {
    if (!form.selectedBank) { setSubmission(null); return; }
    if (readyBanks.has(form.selectedBank)) { setSubmission(null); return; }
    let cancelled = false;
    client.get(`/bank/my-submission/${encodeURIComponent(form.selectedBank)}`)
      .then(res => { if (!cancelled) setSubmission(res.data.data); })
      .catch(() => { if (!cancelled) setSubmission(null); });
    return () => { cancelled = true; };
  }, [form.selectedBank, readyBanks]);

  // close the combobox on outside click
  useEffect(() => {
    function onClick(e) {
      if (comboRef.current && !comboRef.current.contains(e.target)) setComboOpen(false);
    }
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, []);

  function update(field) {
    return (e) => {
      setSaved(false);
      setForm(f => ({ ...f, [field]: e.target.value }));
    };
  }

  function handleAccountNumberChange(e) {
    const digits = e.target.value.replace(/\D/g, '');
    setSaved(false);
    setForm(f => ({ ...f, bankAccountNumber: digits }));
  }

  const filteredBanks = useMemo(() => {
    const q = bankQuery.trim().toLowerCase();
    const list = !q ? banks : banks.filter(b => b.bank_name.toLowerCase().includes(q));
    // ready-to-use banks float to the top so companies find a working one fastest
    return [...list].sort((a, b) => {
      const aReady = readyBanks.has(a.bank_name), bReady = readyBanks.has(b.bank_name);
      if (aReady !== bReady) return aReady ? -1 : 1;
      return a.bank_name.localeCompare(b.bank_name);
    });
  }, [banks, bankQuery, readyBanks]);

  function selectBank(bankName) {
    setSaved(false);
    setForm(f => ({ ...f, selectedBank: bankName }));
    setBankQuery(bankName);
    setComboOpen(false);
    setUploadError('');
  }

  async function handleUpload(e) {
    const file = e.target.files?.[0];
    if (!file || !form.selectedBank) return;
    setUploading(true);
    setUploadError('');
    try {
      const fd = new FormData();
      fd.append('template', file);
      fd.append('bankName', form.selectedBank);
      await client.post('/bank/submit-template', fd, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      setSubmission({ status: 'pending', submitted_at: new Date().toISOString() });
    } catch (err) {
      setUploadError(err.response?.data?.message || 'Upload failed. Try again.');
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      await client.put('/companies/me', form);
      setSaved(true);
    } catch (err) {
      setError(err.response?.data?.message || 'Could not save. Try again.');
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <p style={{ padding: '40px' }}>Loading company details…</p>;

  const isSelectedBankReady = form.selectedBank && readyBanks.has(form.selectedBank);
  const showUploadBox = form.selectedBank && !isSelectedBankReady && submission?.status !== 'pending';

  return (
    <section>
      <div className="eyebrow">Setup · one-time</div>
      <h1 className="screen-title">Company details</h1>
      <p className="screen-sub">
        This goes on every payslip and every statutory filing you generate — get it right once, and every month after this one is a repeat.
      </p>

      <form onSubmit={handleSubmit}>
        <div className="card">
          <div className="card-head">
            <span className="card-index">01</span>
            <h3>Tax &amp; statutory registration</h3>
            <span className="card-note">Employer identifiers</span>
          </div>

          <div className="field">
            <label>Business name</label>
            <input type="text" value={form.companyName} onChange={update('companyName')} required />
          </div>

          <div className="grid-2">
            <div className="field">
              <label>KRA PIN</label>
              <input type="text" value={form.kraPin} onChange={update('kraPin')} />
              <p className="field-caption">
                Written directly onto <b>every P10 return</b> — this is the one identifier that actually lives inside a filed document, not just a portal login.
              </p>
            </div>
            <div className="field">
              <label>NSSF employer number</label>
              <input type="text" value={form.nssfNumber} onChange={update('nssfNumber')} />
              <p className="field-caption">
                Your <b>NSSF i-portal login</b> already knows this — we keep it here for your own records, not because the upload file needs it.
              </p>
            </div>
          </div>

          <div className="field">
            <label>SHA / SHIF employer number</label>
            <input type="text" value={form.shaNumber} onChange={update('shaNumber')} />
            <p className="field-caption">
              Same story as NSSF — the <b>SHA employer portal</b> reads this from your login, so it's stored here purely for your reference.
            </p>
          </div>
        </div>

        <div className="card">
          <div className="card-head">
            <span className="card-index">02</span>
            <h3>Salary disbursement account</h3>
            <span className="card-note">Your own business account</span>
          </div>
          <p className="screen-sub" style={{ marginBottom: '20px', fontSize: '13.5px' }}>
            This is the account salaries pay <i>from</i>. Each employee's own bank, branch, and account — where their salary pays <i>to</i> — is set individually on the Employees screen, since it varies person to person.
          </p>

          <div className="grid-2">
            <div className="field">
              <label>Bank</label>
              <div className="bank-combo" ref={comboRef}>
                <input
                  type="text"
                  className="bank-combo-input"
                  placeholder="Search for your bank…"
                  value={bankQuery}
                  onFocus={() => setComboOpen(true)}
                  onChange={(e) => { setBankQuery(e.target.value); setComboOpen(true); }}
                />
                {comboOpen && (
                  <div className="bank-combo-list">
                    {filteredBanks.length === 0 && (
                      <div className="bank-combo-empty">No bank matches "{bankQuery}".</div>
                    )}
                    {filteredBanks.map(b => (
                      <div
                        key={b.bank_name}
                        className={`bank-combo-option${b.bank_name === form.selectedBank ? ' active' : ''}`}
                        onClick={() => selectBank(b.bank_name)}
                      >
                        <span>{b.bank_name} <span className="bank-code">({b.bank_code})</span></span>
                        {readyBanks.has(b.bank_name) && <span className="bank-ready-badge">Template ready</span>}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
            <div className="field">
              <label>Branch code<span className="field-optional-tag">Optional</span></label>
              <input
                type="text"
                maxLength={3}
                value={form.bankBranchCode}
                onChange={update('bankBranchCode')}
                placeholder="e.g. 002"
              />
              <p className="field-caption">
                Only needed if your bank requires it for bulk transfers — most business accounts don't.
              </p>
            </div>
          </div>

          <div className="field">
            <label>Business account number</label>
            <input
              type="text"
              inputMode="numeric"
              value={formatAccountDisplay(form.bankAccountNumber)}
              onChange={handleAccountNumberChange}
              placeholder="0000 0000 0000"
            />
          </div>

          {form.selectedBank && (
            <div className="field" style={{ marginTop: '4px' }}>
              {isSelectedBankReady && (
                <p className="field-caption">
                  <b>{form.selectedBank}</b> already has a confirmed bulk-payment template — nothing else to do here.
                </p>
              )}

              {submission?.status === 'pending' && (
                <div className="submission-status pending">
                  ⏳ Your uploaded template for <b>{form.selectedBank}</b> is with the team for review. You'll be notified once it's confirmed.
                </div>
              )}

              {showUploadBox && (
                <>
                  <label className="upload-box" htmlFor="bankTemplateUpload">
                    📄 Upload {form.selectedBank}'s blank bulk-payment template (.xlsx / .csv)
                    <span className="upload-sub">
                      {uploading ? 'Uploading…' : "We'll review it and confirm the column mapping — one-time setup for this bank."}
                    </span>
                    <input
                      id="bankTemplateUpload"
                      ref={fileInputRef}
                      type="file"
                      accept=".xlsx,.xls,.csv"
                      onChange={handleUpload}
                      disabled={uploading}
                    />
                  </label>
                  {uploadError && <p className="error-text" style={{ marginTop: '8px' }}>{uploadError}</p>}
                </>
              )}
            </div>
          )}
        </div>

        {error && <p className="error-text">{error}</p>}
        {saved && <p className="success-text">Saved ✓</p>}
        <button className="primary" type="submit" disabled={saving} style={{ width: 'auto' }}>
          {saving ? 'Saving…' : 'Save company details'}
        </button>
      </form>
    </section>
  );
}