import Icon from './Icon.jsx';

/** A pill-shaped native <select> with a muted "label" prefix (keyboard + screen-reader friendly). */
export default function FilterSelect({ label, value, onChange, children }) {
  return (
    <label className={`ql-fsel${value !== 'all' ? ' ql-fsel--on' : ''}`} style={{ '--em': `${label.length * 7.5 + 12}px` }}>
      <em>{label}</em>
      <select value={value} onChange={(e) => onChange(e.target.value)} aria-label={label}>
        {children}
      </select>
      <Icon name="chevronDown" size={14} />
    </label>
  );
}
