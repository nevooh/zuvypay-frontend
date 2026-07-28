import { useState, useEffect } from 'react';
import client from '../api/client';

const emptyTypeForm = { name: '', typeCategory: 'ALLOWANCE' };
const emptyAssignForm = { employeeId: '', paymentTypeId: '', amount: '' };

export default function Allowances() {
  const [paymentTypes, setPaymentTypes] = useState([]);
  const [assignments, setAssignments] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [typeForm, setTypeForm] = useState(emptyTypeForm);
  const [savingType, setSavingType] = useState(false);
  const [typeError, setTypeError] = useState('');

  const [assignForm, setAssignForm] = useState(emptyAssignForm);
  const [savingAssignment, setSavingAssignment] = useState(false);
  const [assignError, setAssignError] = useState('');

  async function loadAll() {
    try {
      const [typesRes, assignRes, empRes] = await Promise.all([
        client.get('/allowances/payment-types'),
        client.get('/allowances/assignments'),
        client.get('/employees')
      ]);
      setPaymentTypes(typesRes.data.paymentTypes);
      setAssignments(assignRes.data.assignments);
      setEmployees(empRes.data.employees);
    } catch (err) {
      setError(err.response?.data?.message || 'Could not load allowances.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { loadAll(); }, []);

  function updateType(field) {
    return (e) => setTypeForm(f => ({ ...f, [field]: e.target.value }));
  }

  async function handleAddType(e) {
    e.preventDefault();
    setTypeError('');
    setSavingType(true);
    try {
      const res = await client.post('/allowances/payment-types', typeForm);
      setPaymentTypes(list => [...list, res.data.data]);
      setTypeForm(emptyTypeForm);
    } catch (err) {
      setTypeError(err.response?.data?.message || 'Could not add this payment type.');
    } finally {
      setSavingType(false);
    }
  }

  async function handleDeleteType(id) {
    try {
      await client.delete(`/allowances/payment-types/${id}`);
      setPaymentTypes(list => list.filter(t => t.id !== id));
    } catch (err) {
      setTypeError(err.response?.data?.message || 'Could not delete this payment type.');
    }
  }

  function updateAssign(field) {
    return (e) => setAssignForm(f => ({ ...f, [field]: e.target.value }));
  }

  async function handleAssign(e) {
    e.preventDefault();
    setAssignError('');
    setSavingAssignment(true);
    try {
      const res = await client.post('/allowances/assignments', assignForm);
      setAssignments(list => [...list, res.data.data]);
      setPaymentTypes(list => list.map(t =>
        t.id === Number(assignForm.paymentTypeId) ? { ...t, employee_count: t.employee_count + 1 } : t
      ));
      setAssignForm(emptyAssignForm);
    } catch (err) {
      setAssignError(err.response?.data?.message || 'Could not add this assignment.');
    } finally {
      setSavingAssignment(false);
    }
  }

  async function handleRemoveAssignment(assignment) {
    try {
      await client.delete(`/allowances/assignments/${assignment.id}`);
      setAssignments(list => list.filter(a => a.id !== assignment.id));
      setPaymentTypes(list => list.map(t =>
        t.id === assignment.payment_type_id ? { ...t, employee_count: Math.max(0, t.employee_count - 1) } : t
      ));
    } catch (err) {
      setAssignError(err.response?.data?.message || 'Could not remove this assignment.');
    }
  }

  if (loading) return <p style={{ padding: '40px' }}>Loading allowances…</p>;

  return (
    <section>
      <div className="eyebrow">Pay components</div>
      <h1 className="screen-title">Allowances &amp; deductions</h1>
      <p className="screen-sub">
        Set up a payment type once — mark whether it's an allowance or a deduction, and whether it's taxable — then attach it to any employee with their own amount. Add or remove one anytime; the next payroll run picks it up automatically.
      </p>

      {error && <p className="error-text">{error}</p>}

      <div className="card">
        <div className="card-head">
          <span className="card-index">01</span>
          <h3>Payment types</h3>
          <span className="card-note">Company-wide — set up once, reuse for anyone</span>
        </div>

        {paymentTypes.length === 0 ? (
          <div className="empty-state">No payment types yet — add one below.</div>
        ) : (
          <div className="type-list">
            {paymentTypes.map(t => (
              <div className="type-row" key={t.id}>
                <span className="type-name">{t.name}</span>
                <span className={`type-badge ${t.type_category === 'ALLOWANCE' ? 'allowance' : 'deduction'}`}>
                  {t.type_category === 'ALLOWANCE' ? 'Allowance' : 'Deduction'}
                </span>
                <span className="type-used">
                  {t.employee_count} employee{t.employee_count === 1 ? '' : 's'}
                </span>
                <div className="type-actions">
                  <button type="button" className="icon-btn" title="Delete" onClick={() => handleDeleteType(t.id)}>✕</button>
                </div>
              </div>
            ))}
          </div>
        )}

        <form className="add-type-row" onSubmit={handleAddType}>
          <div className="mini-field">
            <label>Name</label>
            <input type="text" placeholder="e.g. House Allowance" value={typeForm.name} onChange={updateType('name')} required />
          </div>
          <div className="mini-field narrow">
            <label>Category</label>
            <select value={typeForm.typeCategory} onChange={updateType('typeCategory')}>
              <option value="ALLOWANCE">Allowance</option>
              <option value="DEDUCTION">Deduction</option>
            </select>
          </div>
          <button className="primary" type="submit" disabled={savingType}>
            {savingType ? 'Adding…' : '+ Add type'}
          </button>
        </form>
        {typeError && <p className="error-text" style={{ marginTop: '10px' }}>{typeError}</p>}
        <p className="field-caption" style={{ marginTop: '14px' }}>
          <b>Allowances</b> are always treated as taxable income — that matches how most cash allowances (transport, housing, meals, hardship) are actually taxed by KRA. <b>Deductions</b> always come off net pay, after tax, regardless.
        </p>
      </div>

      <div className="card">
        <div className="card-head">
          <span className="card-index">02</span>
          <h3>Assigned to employees</h3>
          <span className="card-note">Pick a type, pick an employee, set their amount</span>
        </div>

        {assignments.length === 0 ? (
          <div className="empty-state">No assignments yet — attach a payment type to an employee below.</div>
        ) : (
          <table>
            <thead>
              <tr>
                <th>Employee</th>
                <th>Payment type</th>
                <th className="amt">Amount (KES)</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {assignments.map(a => (
                <tr key={a.id}>
                  <td className="emp-name">{a.employee_name}</td>
                  <td>
                    <span className={`type-pill${a.type_category === 'DEDUCTION' ? ' ded' : ''}`}>{a.type_name}</span>
                  </td>
                  <td className="amt num">{Number(a.amount).toLocaleString('en-KE', { minimumFractionDigits: 2 })}</td>
                  <td style={{ textAlign: 'right' }}>
                    <button type="button" className="icon-btn" title="Remove" onClick={() => handleRemoveAssignment(a)}>✕</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        <form className="assign-form" onSubmit={handleAssign}>
          <div className="field">
            <label>Employee</label>
            <select value={assignForm.employeeId} onChange={updateAssign('employeeId')} required>
              <option value="">Select an employee</option>
              {employees.map(e => (
                <option key={e.id} value={e.id}>{e.full_name}</option>
              ))}
            </select>
          </div>
          <div className="field">
            <label>Payment type</label>
            <select value={assignForm.paymentTypeId} onChange={updateAssign('paymentTypeId')} required>
              <option value="">Select a type</option>
              {paymentTypes.map(t => (
                <option key={t.id} value={t.id}>{t.name}</option>
              ))}
            </select>
          </div>
          <div className="field narrow">
            <label>Amount (KES)</label>
            <input type="number" placeholder="0.00" value={assignForm.amount} onChange={updateAssign('amount')} required />
          </div>
          <button className="primary" type="submit" disabled={savingAssignment}>
            {savingAssignment ? 'Adding…' : '+ Assign'}
          </button>
        </form>
        {assignError && <p className="error-text" style={{ marginTop: '10px' }}>{assignError}</p>}
      </div>
    </section>
  );
}