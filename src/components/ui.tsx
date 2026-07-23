import { Check, ChevronDown, X, type LucideIcon } from "lucide-react";
import { useEffect, useRef, useState, type ButtonHTMLAttributes, type CSSProperties, type HTMLAttributes, type InputHTMLAttributes, type ReactNode } from "react";

export function AppMark({ size = 30 }: { size?: number }) {
  return (
    <div className="app-mark" style={{ width: size, height: size }} aria-label="Appxios">
      <span>A</span>
    </div>
  );
}

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  tone?: "primary" | "secondary" | "ghost" | "danger";
  icon?: LucideIcon;
}

export function Button({ tone = "secondary", icon: Icon, children, className = "", ...props }: ButtonProps) {
  return (
    <button className={`button button-${tone} ${className}`} {...props}>
      {Icon && <Icon size={14} strokeWidth={1.8} />}
      {children}
    </button>
  );
}

interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  icon: LucideIcon;
  label: string;
  size?: "sm" | "md";
}

export function IconButton({ icon: Icon, label, size = "md", className = "", ...props }: IconButtonProps) {
  return (
    <button className={`icon-button icon-button-${size} ${className}`} aria-label={label} title={label} {...props}>
      <Icon size={size === "sm" ? 13 : 16} strokeWidth={1.65} />
    </button>
  );
}

export function Input({ className = "", ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return <input className={`input ${className}`} {...props} />;
}

interface SelectOption<T extends string> {
  value: T;
  label: string;
  disabled?: boolean;
  className?: string;
}

export function Select<T extends string>({ value, options, onChange, ariaLabel, className = "", placeholder = "Selecione" }: {
  value: T;
  options: ReadonlyArray<SelectOption<T>>;
  onChange: (value: T) => void;
  ariaLabel: string;
  className?: string;
  placeholder?: string;
}) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const selected = options.find((option) => option.value === value);

  useEffect(() => {
    if (!open) return;
    const close = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    window.addEventListener("pointerdown", close);
    return () => window.removeEventListener("pointerdown", close);
  }, [open]);

  const move = (direction: 1 | -1) => {
    const enabled = options.filter((option) => !option.disabled);
    const current = enabled.findIndex((option) => option.value === value);
    const next = current < 0 ? 0 : (current + direction + enabled.length) % enabled.length;
    if (enabled[next]) onChange(enabled[next].value);
  };

  return <div ref={rootRef} className={`custom-select ${open ? "is-open" : ""} ${className}`}>
    <button type="button" className="custom-select-trigger" aria-label={ariaLabel} aria-haspopup="listbox" aria-expanded={open} onClick={() => setOpen(!open)} onKeyDown={(event) => {
      if (event.key === "ArrowDown" || event.key === "ArrowUp") {
        event.preventDefault();
        move(event.key === "ArrowDown" ? 1 : -1);
        setOpen(true);
      }
      if (event.key === "Escape") setOpen(false);
    }}>
      <span>{selected?.label ?? placeholder}</span><ChevronDown size={13} strokeWidth={1.7} />
    </button>
    {open && <div className="custom-select-menu" role="listbox" aria-label={ariaLabel}>
      {options.map((option) => <button type="button" role="option" aria-selected={option.value === value} disabled={option.disabled} className={`${option.value === value ? "is-selected" : ""} ${option.className ?? ""}`} key={option.value} onClick={() => {
        onChange(option.value);
        setOpen(false);
      }}><span>{option.label}</span>{option.value === value && <Check size={12} strokeWidth={2} />}</button>)}
    </div>}
  </div>;
}

export function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (checked: boolean) => void; label: string }) {
  return (
    <button type="button" className={`toggle ${checked ? "is-on" : ""}`} role="switch" aria-checked={checked} aria-label={label} onClick={() => onChange(!checked)}>
      <span />
    </button>
  );
}

export function Segmented<T extends string>({ items, value, onChange, className = "" }: { items: Array<{ value: T; label: string }>; value: T; onChange: (value: T) => void; className?: string }) {
  const activeIndex = Math.max(0, items.findIndex((item) => item.value === value));
  return (
    <div className={`segmented ${className}`} style={{ "--segment-count": items.length, "--segment-index": activeIndex } as CSSProperties}>
      {items.map((item) => (
        <button type="button" className={item.value === value ? "is-active" : ""} key={item.value} onClick={() => onChange(item.value)}>
          {item.label}
        </button>
      ))}
    </div>
  );
}

export function EmptyState({ icon: Icon, title, description, action }: { icon: LucideIcon; title: string; description: string; action?: ReactNode }) {
  return (
    <div className="empty-state">
      <div className="empty-icon"><Icon size={22} strokeWidth={1.4} /></div>
      <h3>{title}</h3>
      <p>{description}</p>
      {action && <div className="empty-actions">{action}</div>}
    </div>
  );
}

export function PageHeader({ eyebrow, title, description, actions }: { eyebrow?: string; title: string; description?: string; actions?: ReactNode }) {
  return (
    <header className="page-header">
      <div>
        {eyebrow && <span className="eyebrow">{eyebrow}</span>}
        <h1>{title}</h1>
        {description && <p>{description}</p>}
      </div>
      {actions && <div className="page-actions">{actions}</div>}
    </header>
  );
}

export function Panel({ children, className = "", ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div className={`panel ${className}`} {...props}>{children}</div>;
}

export function Toasts({ items, onDismiss }: { items: Array<{ id: string; tone: string; title: string; message?: string }>; onDismiss: (id: string) => void }) {
  return (
    <div className="toast-region" aria-live="polite">
      {items.map((item) => (
        <div className={`toast toast-${item.tone}`} key={item.id}>
          <span className="toast-indicator" />
          <div><strong>{item.title}</strong>{item.message && <p>{item.message}</p>}</div>
          <IconButton icon={X} label="Fechar" size="sm" onClick={() => onDismiss(item.id)} />
        </div>
      ))}
    </div>
  );
}
