// BenitoTools: controlli delle schermate per tipo di file.
import React from 'react';

export function Seg<T extends string | number>({
  label,
  value,
  options,
  onChange
}: {
  label?: string;
  value: T;
  options: [T, string][];
  onChange: (v: T) => void;
}) {
  return (
    <div className="f" role="group" aria-label={label}>
      {label && <span>{label}</span>}
      <div className="seg">
        {options.map(([v, l]) => (
          <button
            type="button"
            key={v}
            aria-pressed={v === value}
            onClick={() => onChange(v)}
          >
            {l}
          </button>
        ))}
      </div>
    </div>
  );
}

export function Range({
  label,
  value,
  min,
  max,
  step = 1,
  unit = '',
  onChange
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  onChange: (v: number) => void;
}) {
  return (
    <label className="f">
      <span>
        {label}
        <output>
          {value}
          {unit}
        </output>
      </span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
      />
    </label>
  );
}

export function Text({
  label,
  hint,
  value,
  onChange,
  type = 'text',
  multiline,
  ...rest
}: {
  label: string;
  hint?: string;
  value: string;
  onChange: (v: string) => void;
  type?: string;
  multiline?: boolean;
  placeholder?: string;
  min?: number;
}) {
  const p = {
    className: 'txt',
    value,
    onChange: (e: { target: { value: string } }) => onChange(e.target.value),
    ...rest
  };
  return (
    <label className="f">
      <span>{label}</span>
      {multiline ? (
        <textarea rows={2} {...p} />
      ) : (
        <input
          type={type}
          autoComplete={type === 'password' ? 'new-password' : 'off'}
          {...p}
        />
      )}
      {hint && (
        <span className="small" style={{ fontWeight: 400, margin: '4px 0 0' }}>
          {hint}
        </span>
      )}
    </label>
  );
}

export function Check({
  label,
  value,
  onChange
}: {
  label: string;
  value: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <label className="check">
      <input
        type="checkbox"
        checked={value}
        onChange={(e) => onChange(e.target.checked)}
      />
      {label}
    </label>
  );
}

export function Color({
  label,
  value,
  onChange
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <label className="f">
      <span>{label}</span>
      <input
        type="color"
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
    </label>
  );
}

export function Pick({
  label,
  value,
  options,
  onChange
}: {
  label: string;
  value: string;
  options: [string, string][];
  onChange: (v: string) => void;
}) {
  return (
    <label className="f">
      <span>{label}</span>
      <select
        className="txt"
        value={value}
        onChange={(e) => onChange(e.target.value)}
      >
        {options.map(([v, l]) => (
          <option key={v} value={v}>
            {l}
          </option>
        ))}
      </select>
    </label>
  );
}
