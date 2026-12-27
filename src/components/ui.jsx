import { STATUS } from '../data/zones.js';

export function Logo({ small = false }) {
  return (
    <div className={`logo ${small ? 'logo-sm' : ''}`}>
      <span className="logo-clock" aria-hidden>
        🧭
      </span>
      <span className="logo-text">
        TREASURE HUNT <b>BETEL</b>
      </span>
    </div>
  );
}

export function StatusChip({ status }) {
  const s = STATUS[status || 'none'] || STATUS.none;
  return <span className={`chip chip-${s.tone}`}>{s.label}</span>;
}

export function ProgressBar({ value, max, label, tone = 'accent' }) {
  const pct = max ? Math.min(100, Math.round((value / max) * 100)) : 0;
  return (
    <div className="progress">
      {label && (
        <div className="progress-label">
          <span>{label}</span>
          <span>
            {value}/{max}
          </span>
        </div>
      )}
      <div className="progress-track" role="progressbar" aria-valuenow={value} aria-valuemin={0} aria-valuemax={max}>
        <div className={`progress-fill progress-${tone}`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

export function MediaPreview({ file, className = '' }) {
  if (!file?.url) return null;
  const isVideo = (file.contentType || '').startsWith('video/');
  const isHeic = /heic|heif/i.test(file.contentType || '');
  if (isVideo) {
    return <video className={`media ${className}`} src={file.url} controls playsInline preload="metadata" />;
  }
  if (isHeic) {
    return (
      <a className={`media media-file ${className}`} href={file.url} target="_blank" rel="noreferrer">
        📷 {file.name || 'Imagine HEIC'}
      </a>
    );
  }
  return (
    <a href={file.url} target="_blank" rel="noreferrer">
      <img className={`media ${className}`} src={file.url} alt={file.name || ''} loading="lazy" />
    </a>
  );
}

export function Spinner({ label }) {
  return (
    <div className="spinner-wrap">
      <div className="spinner" />
      {label && <p className="muted">{label}</p>}
    </div>
  );
}

export function Notice({ tone = 'info', children }) {
  return <div className={`notice notice-${tone}`}>{children}</div>;
}
