import { useEffect, useRef, useState } from 'react';

const NAMES = ['Mwangi Otieno', 'Grace Wanjiru', 'Samuel Kiptoo', 'Amina Hassan'];

export default function AnimatedLeftPanel() {
  const leftRef = useRef(null);
  const [nameIdx, setNameIdx] = useState(0);
  const [ticker, setTicker] = useState(4218600);

  // glow follows the cursor, like it's catching light off the ink
  useEffect(() => {
    const el = leftRef.current;
    if (!el) return;
    function handleMove(e) {
      const r = el.getBoundingClientRect();
      const gx = ((e.clientX - r.left) / r.width * 100).toFixed(1) + '%';
      const gy = ((e.clientY - r.top) / r.height * 100).toFixed(1) + '%';
      el.style.setProperty('--gx', gx);
      el.style.setProperty('--gy', gy);
    }
    el.addEventListener('mousemove', handleMove);
    return () => el.removeEventListener('mousemove', handleMove);
  }, []);

  // a name from the payroll, cycling — this is for real people, not just numbers
  useEffect(() => {
    const id = setInterval(() => {
      setNameIdx(i => (i + 1) % NAMES.length);
    }, 2800);
    return () => clearInterval(id);
  }, []);

  // ticking counter — purely cosmetic, resets each mount
  useEffect(() => {
    const id = setInterval(() => {
      setTicker(t => t + Math.floor(Math.random() * 900) + 100);
    }, 900);
    return () => clearInterval(id);
  }, []);

  return (
    <div className="login-left" ref={leftRef}>
      <div className="paper-grain"></div>
      <div className="login-mark">
        <div className="login-eyebrow">Zuvy Payroll · SME Edition</div>
        <div className="signature" style={{ position: 'relative' }}>
          <div className="ink-bleed"></div>
          <svg viewBox="0 0 280 70">
            <path
              pathLength="1"
              d="M6,46 C34,14 52,64 78,38 C96,20 100,54 126,40 C142,32 148,52 168,44 C182,38 190,50 210,42 C222,37 232,46 246,40"
            />
          </svg>
        </div>
        <div className="wordmark">Zuvy<span>.</span> Payroll</div>
        <p className="login-tagline">
          Payslips, PAYE, NSSF, SHIF and the Housing Levy — filed correctly, every month, without an accountant on retainer.
        </p>
        <div className="names-line">
          Prepared this month for <b><span key={nameIdx} className="names-fade">{NAMES[nameIdx]}</span></b>
        </div>
      </div>
      <div className="login-counter">
        <div className="cap">Payroll processed on Zuvy this month</div>
        <div className="val num">{ticker.toLocaleString('en-US')}</div>
      </div>
    </div>
  );
}
