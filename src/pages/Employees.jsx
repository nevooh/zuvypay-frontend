import { useState, useEffect } from 'react';
import client from '../api/client';

const emptyForm = {
  surname: '', otherNames: '', nationalId: '', kraPin: '',
  basicSalary: '', bankName: '', kbaBranchCode: '', accountNumber: '',
  nssfNumber: '', email: '', isPrimaryEmployment: true, isResident: true
};

// Purely visual — groups digits in fours as you type, like a card number.
// The raw value in state stays digits-only; this only affects what's shown.
// Strips non-digits defensively (not just trusts the source is already clean)
// because the settings panel feeds this straight from the DB column, unlike
// the Add form where the value is guaranteed clean by updateAccountNumber first.
function formatAccountDisplay(raw) {
  const digits = (raw || '').replace(/\D/g, '');
  return digits.replace(/(.{4})/g, '$1 ').trim();
}

// Converts a DB row (snake_case, booleans as true/false) into the shape the
// settings form uses (camelCase). Numeric columns come back from PG as
// strings, so they're coerced here rather than at every input's value=.
//
// kba_branch_code in the DB is actually the FULL combined code (bank_code +
// branch_code, e.g. "02" + "113" = "02113") — needed later for bank exports.
// The settings form only ever wants the 3-digit branch part back, so the
// bank's own code prefix has to be stripped back off here, or this field
// would show 5 digits in a box meant for 3.
function employeeToSettingsForm(emp, banks) {
  const matchingBank = banks.find(b => b.bank_name === emp.bank_name);
  const storedCode = emp.kba_branch_code || '';
  const branchOnly = matchingBank
    ? storedCode.slice(matchingBank.bank_code.length)
    : storedCode; // fallback: shouldn't happen, but don't crash if the bank isn't found

  return {
    employeeType: emp.employee_type || 'REGULAR',
    surname: emp.surname || '',
    otherNames: emp.other_names || '',
    nationalId: emp.national_id || '',
    kraPin: emp.kra_pin || '',
    nssfNumber: emp.nssf_number || '',
    shaNumber: emp.nhif_or_sha_number || '',
    basicSalary: emp.basic_salary || '',
    bankName: emp.bank_name || '',
    kbaBranchCode: branchOnly,
    accountNumber: (emp.account_number || '').replace(/\D/g, ''),
    email: emp.email || '',
    isResident: emp.is_resident !== false,
    isPrimaryEmployment: emp.is_primary_employment !== false,
    hasDisabilityExemption: emp.has_disability_exemption === true,
    carBenefitValue: emp.car_benefit_value || '',
    houseBenefitValue: emp.house_benefit_value || '',
    insurancePremium: emp.insurance_premium || '',
    mortgageInterest: emp.mortgage_interest || '',
    registeredPensionContribution: emp.registered_pension_contribution || ''
  };
}

function Switch({ on, onToggle }) {
  return (
    <button type="button" className={`switch${on ? ' on' : ''}`} onClick={onToggle} aria-pressed={on} />
  );
}

export default function Employees() {
  const [employees, setEmployees] = useState([]);
  const [banks, setBanks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [showArchived, setShowArchived] = useState(false);
  const [archiveBusy, setArchiveBusy] = useState('');

  // click-to-expand settings panel
  const [selectedEmployee, setSelectedEmployee] = useState(null); // raw DB row
  const [settingsForm, setSettingsForm] = useState(null);
  const [settingsSaving, setSettingsSaving] = useState(false);
  const [settingsError, setSettingsError] = useState('');
  const [settingsSaved, setSettingsSaved] = useState(false);

  async function loadEmployees() {
    try {
      const res = await client.get(`/employees${showArchived ? '?includeArchived=true' : ''}`);
      setEmployees(res.data.employees);
    } catch (err) {
      setError(err.response?.data?.message || 'Could not load employees.');
    } finally {
      setLoading(false);
    }
  }

  async function handleArchiveToggle(emp) {
    setArchiveBusy(emp.id);
    setError('');
    try {
      const action = emp.is_archived ? 'restore' : 'archive';
      await client.post(`/employees/${emp.id}/${action}`);
      await loadEmployees();
    } catch (err) {
      setError(err.response?.data?.message || 'Could not update this employee.');
    } finally {
      setArchiveBusy('');
    }
  }

  useEffect(() => {
    loadEmployees();
    client.get('/bank/kenya-banks')
      .then(res => setBanks(res.data.banks))
      .catch(err => {
        console.error('Failed to load banks — status:', err.response?.status, 'data:', err.response?.data, 'raw message:', err.message);
      });
  }, [showArchived]); // eslint-disable-line react-hooks/exhaustive-deps

  function update(field) {
    return (e) => {
      const value = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
      setForm(f => ({ ...f, [field]: value }));
    };
  }

  function updateAccountNumber(e) {
    const digitsOnly = e.target.value.replace(/\D/g, '');
    setForm(f => ({ ...f, accountNumber: digitsOnly }));
  }

  function openModal() {
    setForm(emptyForm);
    setError('');
    setModalOpen(true);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      await client.post('/employees/add', form);
      setModalOpen(false);
      await loadEmployees();
    } catch (err) {
      setError(err.response?.data?.message || 'Could not save this employee.');
    } finally {
      setSaving(false);
    }
  }

  // ---------- settings panel (click employee name) ----------
  function openSettings(emp) {
    setSelectedEmployee(emp);
    setSettingsForm(employeeToSettingsForm(emp, banks));
    setSettingsError('');
    setSettingsSaved(false);
  }

  function closeSettings() {
    setSelectedEmployee(null);
    setSettingsForm(null);
  }

  function updateSettings(field) {
    return (e) => {
      setSettingsSaved(false);
      setSettingsForm(f => ({ ...f, [field]: e.target.value }));
    };
  }

  function updateSettingsAccountNumber(e) {
    const digitsOnly = e.target.value.replace(/\D/g, '');
    setSettingsSaved(false);
    setSettingsForm(f => ({ ...f, accountNumber: digitsOnly }));
  }

  function toggleSetting(field) {
    setSettingsSaved(false);
    setSettingsForm(f => ({ ...f, [field]: !f[field] }));
  }

  async function handleSettingsSubmit(e) {
    e.preventDefault();
    setSettingsError('');
    setSettingsSaving(true);
    try {
      const res = await client.put(`/employees/${selectedEmployee.id}`, settingsForm);
      setEmployees(list => list.map(e => (e.id === selectedEmployee.id ? res.data.data : e)));
      setSelectedEmployee(res.data.data);
      setSettingsSaved(true);
    } catch (err) {
      setSettingsError(err.response?.data?.message || 'Could not save changes.');
    } finally {
      setSettingsSaving(false);
    }
  }

  return (
    <section>
      <div className="eyebrow">Staff records</div>
      <h1 className="screen-title">Employees</h1>
      <p className="screen-sub">
        Gross salary, statutory numbers, and bank details for each staff member — this feeds every payslip and filing automatically.
      </p>

      <div className="card">
        <div className="row-actions" style={{ justifyContent: 'flex-start', marginTop: 0, marginBottom: '16px' }}>
          <button
            className={showArchived ? 'primary' : 'ghost'}
            type="button"
            style={{ width: 'auto' }}
            onClick={() => setShowArchived(v => !v)}
          >
            {showArchived ? '← Back to active employees' : 'View archived employees'}
          </button>
        </div>

        {loading ? (
          <p style={{ color: 'var(--text-soft)', fontSize: '14px' }}>Loading employees…</p>
        ) : employees.length === 0 ? (
          <div className="empty-state">
            {showArchived ? 'No archived employees.' : 'No employees yet — add your first one to get started.'}
          </div>
        ) : (
          <table>
            <thead>
              <tr>
                <th>Name</th>
                <th>KRA PIN</th>
                <th>NSSF No.</th>
                <th className="amt">Gross Salary</th>
                <th>Bank</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {employees.map(emp => (
                <tr key={emp.id} style={emp.is_archived ? { opacity: 0.55 } : undefined}>
                  <td>
                    <span className="emp-name-link" onClick={() => openSettings(emp)}>{emp.full_name}</span>
                  </td>
                  <td>{emp.kra_pin || <span style={{ color: 'var(--rust)' }}>Missing</span>}</td>
                  <td>{emp.nssf_number || <span style={{ color: 'var(--rust)' }}>Missing</span>}</td>
                  <td className="amt num">{Number(emp.basic_salary).toLocaleString('en-KE', { minimumFractionDigits: 2 })}</td>
                  <td>{emp.bank_name}</td>
                  <td className="amt">
                    <button
                      className="ghost"
                      type="button"
                      disabled={archiveBusy === emp.id}
                      onClick={() => {
                        if (!emp.is_archived && !window.confirm(`Archive ${emp.full_name}? They'll stop appearing in payroll runs, but every past payslip and filing stays exactly as it is — you can restore them any time.`)) return;
                        handleArchiveToggle(emp);
                      }}
                    >
                      {archiveBusy === emp.id ? '…' : emp.is_archived ? 'Restore' : 'Archive'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        <div className="row-actions">
          <button className="primary" type="button" style={{ width: 'auto' }} onClick={openModal}>
            + Add employee
          </button>
        </div>
      </div>

      {modalOpen && (
        <div className="modal-backdrop" onClick={() => setModalOpen(false)}>
          <div className="modal-card" onClick={e => e.stopPropagation()}>
            <h3>Add employee</h3>

            <form onSubmit={handleSubmit}>
              <div className="grid-2">
                <div className="field">
                  <label>Surname</label>
                  <input type="text" value={form.surname} onChange={update('surname')} required />
                </div>
                <div className="field">
                  <label>Other names</label>
                  <input type="text" value={form.otherNames} onChange={update('otherNames')} required />
                </div>
              </div>

              <div className="grid-2">
                <div className="field">
                  <label>National ID</label>
                  <input type="text" value={form.nationalId} onChange={update('nationalId')} required />
                </div>
                <div className="field">
                  <label>KRA PIN</label>
                  <input type="text" maxLength={11} value={form.kraPin} onChange={update('kraPin')} placeholder="A123456789Z" />
                </div>
              </div>

              <div className="grid-2">
                <div className="field">
                  <label>NSSF number</label>
                  <input type="text" value={form.nssfNumber} onChange={update('nssfNumber')} placeholder="9–10 characters" />
                </div>
                <div className="field">
                  <label>Gross salary (KES)</label>
                  <input type="number" value={form.basicSalary} onChange={update('basicSalary')} required />
                  <p className="field-caption">
                    What you're paying them before any deductions. If you add allowances for them later, we'll factor those in automatically — no need to work out the split yourself.
                  </p>
                </div>
              </div>

              <div className="grid-2">
                <div className="field">
                  <label>Bank</label>
                  <select value={form.bankName} onChange={update('bankName')} required>
                    <option value="">Select a bank</option>
                    {banks.map(b => (
                      <option key={b.bank_name} value={b.bank_name}>{b.bank_name}</option>
                    ))}
                  </select>
                </div>
                <div className="field">
                  <label>Branch code</label>
                  <input
                    type="text"
                    maxLength={3}
                    value={form.kbaBranchCode}
                    onChange={update('kbaBranchCode')}
                    placeholder="e.g. 000"
                    required
                  />
                  <p className="field-caption">
                    3 digits — <b>000</b> is almost always Head Office. We combine this with the bank's own code automatically.
                  </p>
                </div>
              </div>

              <div className="field">
                <label>Account number</label>
                <input
                  type="text"
                  value={formatAccountDisplay(form.accountNumber)}
                  onChange={updateAccountNumber}
                  required
                />
              </div>

              <div className="field">
                <label>Email<span className="field-optional-tag">Optional</span></label>
                <input type="email" value={form.email} onChange={update('email')} placeholder="For payslip delivery" />
              </div>

              {error && <p className="error-text">{error}</p>}

              <div className="modal-close-row">
                <button className="ghost" type="button" onClick={() => setModalOpen(false)}>Cancel</button>
                <button className="primary" type="submit" disabled={saving} style={{ width: 'auto' }}>
                  {saving ? 'Saving…' : 'Save employee'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {selectedEmployee && settingsForm && (
        <div className="modal-backdrop" onClick={closeSettings}>
          <div className="modal-card" onClick={e => e.stopPropagation()} style={{ maxWidth: '560px' }}>
            <h3>{selectedEmployee.full_name}</h3>
            <p className="field-caption" style={{ marginTop: '-6px', marginBottom: '16px' }}>
              {selectedEmployee.payroll_number} — every setting here changes how their PAYE, NSSF, SHIF, and Housing Levy get calculated.
            </p>

            <form onSubmit={handleSettingsSubmit}>
              <div className="settings-section-label">Identifiers</div>
              <div className="grid-2">
                <div className="field">
                  <label>KRA PIN</label>
                  <input type="text" maxLength={11} value={settingsForm.kraPin} onChange={updateSettings('kraPin')} placeholder="A123456789Z" />
                </div>
                <div className="field">
                  <label>NSSF number</label>
                  <input type="text" value={settingsForm.nssfNumber} onChange={updateSettings('nssfNumber')} />
                </div>
              </div>
              <div className="field">
                <label>SHA / SHIF number</label>
                <input type="text" value={settingsForm.shaNumber} onChange={updateSettings('shaNumber')} />
              </div>

              <div className="settings-section-label">Pay</div>
              <div className="field">
                <label>Gross salary (KES)</label>
                <input type="number" value={settingsForm.basicSalary} onChange={updateSettings('basicSalary')} required />
              </div>

              <div className="settings-section-label">Employment status</div>
              <div className="field">
                <label>Employee type</label>
                <select value={settingsForm.employeeType} onChange={updateSettings('employeeType')}>
                  <option value="REGULAR">Regular employee</option>
                  <option value="NON_EXECUTIVE_DIRECTOR">Non-executive director</option>
                </select>
                <p className="field-caption">
                  Directors are taxed as flat-rate withholding tax, not PAYE bands — this switches the whole calculation, not just the label.
                </p>
              </div>

              <div className="switch-row">
                <div>
                  <div className="switch-label">Resident for tax purposes</div>
                  <div className="switch-sub">Off applies non-resident rates and removes personal relief.</div>
                </div>
                <Switch on={settingsForm.isResident} onToggle={() => toggleSetting('isResident')} />
              </div>
              <div className="switch-row">
                <div>
                  <div className="switch-label">This is their primary employment</div>
                  <div className="switch-sub">Off removes personal relief — used for a second/side job.</div>
                </div>
                <Switch on={settingsForm.isPrimaryEmployment} onToggle={() => toggleSetting('isPrimaryEmployment')} />
              </div>
              <div className="switch-row">
                <div>
                  <div className="switch-label">Registered disability exemption</div>
                  <div className="switch-sub">First KES 150,000/month becomes tax-free.</div>
                </div>
                <Switch on={settingsForm.hasDisabilityExemption} onToggle={() => toggleSetting('hasDisabilityExemption')} />
              </div>

              <div className="settings-section-label">Non-cash benefits</div>
              <div className="grid-2">
                <div className="field">
                  <label>Car benefit value (KES)<span className="field-optional-tag">Optional</span></label>
                  <input type="number" value={settingsForm.carBenefitValue} onChange={updateSettings('carBenefitValue')} />
                </div>
                <div className="field">
                  <label>House benefit value (KES)<span className="field-optional-tag">Optional</span></label>
                  <input type="number" value={settingsForm.houseBenefitValue} onChange={updateSettings('houseBenefitValue')} />
                </div>
              </div>
              <p className="field-caption">Added to taxable income — these increase tax, they don't reduce it.</p>

              <div className="settings-section-label">Tax reliefs</div>
              <div className="grid-2">
                <div className="field">
                  <label>Insurance premium (KES/mo)<span className="field-optional-tag">Optional</span></label>
                  <input type="number" value={settingsForm.insurancePremium} onChange={updateSettings('insurancePremium')} />
                  <p className="field-caption">15% relief, capped at KES 5,000/month.</p>
                </div>
                <div className="field">
                  <label>Mortgage interest (KES/mo)<span className="field-optional-tag">Optional</span></label>
                  <input type="number" value={settingsForm.mortgageInterest} onChange={updateSettings('mortgageInterest')} />
                  <p className="field-caption">Capped at KES 30,000/month.</p>
                </div>
              </div>
              <div className="field">
                <label>Registered pension contribution (KES/mo)<span className="field-optional-tag">Optional</span></label>
                <input type="number" value={settingsForm.registeredPensionContribution} onChange={updateSettings('registeredPensionContribution')} />
                <p className="field-caption">Capped at KES 30,000/month.</p>
              </div>

              <div className="settings-section-label">Bank details</div>
              <div className="grid-2">
                <div className="field">
                  <label>Bank</label>
                  <select value={settingsForm.bankName} onChange={updateSettings('bankName')} required>
                    <option value="">Select a bank</option>
                    {banks.map(b => (
                      <option key={b.bank_name} value={b.bank_name}>{b.bank_name}</option>
                    ))}
                  </select>
                </div>
                <div className="field">
                  <label>Branch code</label>
                  <input type="text" maxLength={3} value={settingsForm.kbaBranchCode} onChange={updateSettings('kbaBranchCode')} required />
                </div>
              </div>
              <div className="field">
                <label>Account number</label>
                <input
                  type="text"
                  value={formatAccountDisplay(settingsForm.accountNumber)}
                  onChange={updateSettingsAccountNumber}
                  required
                />
              </div>

              <div className="settings-section-label">Payslip delivery</div>
              <div className="field">
                <label>Email<span className="field-optional-tag">Optional</span></label>
                <input type="email" value={settingsForm.email} onChange={updateSettings('email')} placeholder="For payslip delivery" />
              </div>

              {settingsError && <p className="error-text">{settingsError}</p>}
              {settingsSaved && <p className="success-text">Saved ✓</p>}

              <div className="modal-close-row">
                <button className="ghost" type="button" onClick={closeSettings}>Close</button>
                <button className="primary" type="submit" disabled={settingsSaving} style={{ width: 'auto' }}>
                  {settingsSaving ? 'Saving…' : 'Save changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
}