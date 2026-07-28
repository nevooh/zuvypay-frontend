export default function StaticLeftPanel({ eyebrow, tagline, counterCap, counterValue }) {
  return (
    <div className="login-left">
      <div className="paper-grain"></div>
      <div className="login-mark static">
        <div className="login-eyebrow">{eyebrow}</div>
        <div className="wordmark">Zuvy<span>.</span></div>
        <p className="login-tagline">{tagline}</p>
      </div>
      <div className="login-counter static-counter">
        <div className="cap">{counterCap}</div>
        <div className="val" style={{ fontSize: '14px', color: 'var(--ink-light)', fontFamily: "'IBM Plex Sans',sans-serif" }}>
          {counterValue}
        </div>
      </div>
    </div>
  );
}
