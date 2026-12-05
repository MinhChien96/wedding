// Mảnh giao diện dùng chung trong trang quản trị
import { useEffect } from 'react';

export const fmtTime = (t) => (t ? new Date(t).toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit', year: 'numeric' }) : '');

export function downloadCsv(rows, name) {
  const q = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([`﻿${rows.map((r) => r.map(q).join(',')).join('\r\n')}`], { type: 'text/csv;charset=utf-8' }));
  a.download = name;
  a.click();
}

// Ô nhập có nhãn. value/onChange là chuỗi.
export function Field({ label, value, onChange, hint, area, type = 'text', wide, ...rest }) {
  return (
    <label className={`ad-field${wide ? ' wide' : ''}`}>
      <span>{label}</span>
      {area
        ? <textarea rows={area === true ? 3 : area} value={value ?? ''} onChange={(e) => onChange(e.target.value)} {...rest} />
        : <input type={type} value={value ?? ''} onChange={(e) => onChange(e.target.value)} {...rest} />}
      {hint && <small>{hint}</small>}
    </label>
  );
}

export function Select({ label, value, onChange, options, wide }) {
  return (
    <label className={`ad-field${wide ? ' wide' : ''}`}>
      <span>{label}</span>
      <select value={value ?? ''} onChange={(e) => onChange(e.target.value)}>
        {options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
      </select>
    </label>
  );
}

export function Card({ title, sub, children, actions }) {
  return (
    <div className="ad-card">
      <div className="ad-card-head">
        <div><h3>{title}</h3>{sub && <p>{sub}</p>}</div>
        {actions}
      </div>
      {children}
    </div>
  );
}

export function Modal({ onClose, children, wide }) {
  useEffect(() => {
    const k = (e) => { if (e.key === 'Escape') onClose(); };
    addEventListener('keydown', k);
    return () => removeEventListener('keydown', k);
  }, [onClose]);
  return (
    <div className="ad-modal" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className={`ad-modal-box${wide ? ' wide' : ''}`}>
        <button className="ad-x" onClick={onClose} aria-label="Đóng">✕</button>
        {children}
      </div>
    </div>
  );
}

// Cập nhật một nhánh trong object bằng đường dẫn 'a.b.0.c' (trả bản sao mới)
export function setIn(obj, path, value) {
  const ks = String(path).split('.');
  const out = Array.isArray(obj) ? [...obj] : { ...obj };
  let o = out;
  ks.slice(0, -1).forEach((k) => { o[k] = Array.isArray(o[k]) ? [...o[k]] : { ...o[k] }; o = o[k]; });
  o[ks[ks.length - 1]] = value;
  return out;
}
