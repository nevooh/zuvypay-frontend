import { useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';

export default function PasswordField({ label, value, onChange, required, minLength, autoComplete }) {
  const [visible, setVisible] = useState(false);
  const [winking, setWinking] = useState(false);

  function toggle() {
    setVisible(v => !v);
    setWinking(true);
    setTimeout(() => setWinking(false), 350);
  }

  return (
    <div className="field">
      {label && <label>{label}</label>}
      <div className="password-wrap">
        <input
          type={visible ? 'text' : 'password'}
          value={value}
          onChange={onChange}
          required={required}
          minLength={minLength}
          autoComplete={autoComplete}
        />
        <button
          type="button"
          className={`eye-toggle${winking ? ' winking' : ''}`}
          onClick={toggle}
          aria-label={visible ? 'Hide password' : 'Show password'}
          title={visible ? "Alright, alright, I'll hide it again" : 'Peeking, are we?'}
        >
          {visible ? <EyeOff size={18} strokeWidth={1.8} /> : <Eye size={18} strokeWidth={1.8} />}
        </button>
      </div>
    </div>
  );
}