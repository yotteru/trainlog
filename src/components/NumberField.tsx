/** 数の欄：−　数字（押せば直接入力）　＋ */
export function NumberField({
  label,
  value,
  onChange,
  onMinus,
  onPlus,
  decimal,
  invalid,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  onMinus: () => void;
  onPlus: () => void;
  decimal?: boolean;
  invalid?: boolean;
}) {
  return (
    <div className="numfield">
      <span className="numfield-label">{label}</span>
      <div className="numfield-row">
        <button type="button" className="step-btn" aria-label={`${label}を減らす`} onClick={onMinus}>
          −
        </button>
        <input
          type="text"
          inputMode={decimal ? 'decimal' : 'numeric'}
          aria-label={label}
          aria-invalid={invalid || undefined}
          className={invalid ? 'num invalid' : 'num'}
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onFocus={(e) => e.target.select()}
        />
        <button type="button" className="step-btn" aria-label={`${label}を増やす`} onClick={onPlus}>
          ＋
        </button>
      </div>
    </div>
  );
}
