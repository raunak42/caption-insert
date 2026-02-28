"use client";

interface ColorPickerProps {
  label?: string;
  value: string;
  onChange: (value: string) => void;
  className?: string;
}

export function ColorPicker({
  label,
  value,
  onChange,
  className = "",
}: ColorPickerProps) {
  return (
    <div className={`flex items-center gap-2 ${className}`}>
      {label && (
        <label className="text-xs text-[var(--muted-foreground)] min-w-0 shrink-0">
          {label}
        </label>
      )}
      <div className="flex items-center gap-2 flex-1 min-w-0">
        <div className="relative w-8 h-8 shrink-0">
          <input
            type="color"
            value={value}
            onChange={(e) => onChange(e.target.value)}
            className="
              absolute inset-0 w-full h-full cursor-pointer
              rounded-md border border-[var(--border)]
              [&::-webkit-color-swatch-wrapper]:p-0.5
              [&::-webkit-color-swatch]:rounded
              [&::-webkit-color-swatch]:border-0
            "
          />
        </div>
        <input
          type="text"
          value={value}
          onChange={(e) => {
            const v = e.target.value;
            if (/^#[0-9a-fA-F]{0,6}$/.test(v)) onChange(v);
          }}
          className="
            w-full px-2 py-1 rounded text-xs font-mono
            bg-[var(--muted)] text-[var(--foreground)]
            border border-[var(--border)]
            focus:outline-none focus:border-[var(--ring)]
          "
          maxLength={7}
        />
      </div>
    </div>
  );
}
