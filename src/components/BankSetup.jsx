import { useState, useEffect, useCallback } from 'react';
import client from '../api/client';

export default function BankSetup({ bankName }) {
  const [phase, setPhase] = useState('checking'); // checking | ready | needs-upload | pending | error
  const [file, setFile] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const checkStatus = useCallback(async () => {
    if (!bankName) return;
    setPhase('checking');
    setError('');
    try {
      const existsRes = await client.get(`/bank/check/${encodeURIComponent(bankName)}`);

      if (existsRes.data.exists) {
        setPhase('ready');
        return;
      }

      // Not built yet — check if this company already submitted something
      try {
        const mineRes = await client.get(`/bank/my-submission/${encodeURIComponent(bankName)}`);
        setPhase(mineRes.data.data?.status === 'pending' ? 'pending' : 'needs-upload');
      } catch {
        // No submission found yet — normal for a first-time request
        setPhase('needs-upload');
      }
    } catch (err) {
      setError(err.response?.data?.message || "Could not check this bank's status.");
      setPhase('error');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bankName]);

  useEffect(() => { checkStatus(); }, [checkStatus]);

  async function handleUpload() {
    if (!file) {
      setError('Choose a file first.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const formData = new FormData();
      formData.append('bankName', bankName);
      formData.append('template', file);
      await client.post('/bank/submit-template', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      setPhase('pending');
    } catch (err) {
      setError(err.response?.data?.message || 'Upload failed. Try again.');
    } finally {
      setBusy(false);
    }
  }

  if (!bankName) return null;

  return (
    <div className="bank-setup">
      {phase === 'checking' && <p className="bank-setup-status">Checking {bankName}'s setup…</p>}

      {phase === 'ready' && (
        <p className="bank-setup-status good">✓ {bankName} is already set up — nothing else needed, your bulk-payment file will generate automatically each time you run payroll.</p>
      )}

      {phase === 'pending' && (
        <p className="bank-setup-status good">✓ Submitted — we're setting {bankName} up. This usually takes under 24 hours. We'll notify you the moment it's ready.</p>
      )}

      {phase === 'needs-upload' && (
        <div className="bank-setup-box">
          <p className="bank-setup-lead">We haven't set {bankName} up yet. Upload their blank bulk-payment template and we'll take it from here.</p>
          <div className="bank-upload-row">
            <input type="file" accept=".xlsx,.xls,.csv" onChange={e => setFile(e.target.files[0])} />
            <button className="primary" type="button" onClick={handleUpload} disabled={busy} style={{ width: 'auto' }}>
              {busy ? 'Uploading…' : 'Upload'}
            </button>
          </div>
        </div>
      )}

      {error && <p className="error-text">{error}</p>}
    </div>
  );
}