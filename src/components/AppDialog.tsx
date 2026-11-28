import { useEffect, useId, useState } from "react";
import { X } from "lucide-react";
import { Button, IconButton } from "./ui";
import { useDialogFocus } from "./useDialogFocus";

type PromptDialogProps = {
  eyebrow?: string;
  title: string;
  label: string;
  description?: string;
  initialValue?: string;
  placeholder?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  onConfirm: (value: string) => void;
  onClose: () => void;
};

export function PromptDialog({
  eyebrow,
  title,
  label,
  description,
  initialValue = "",
  placeholder,
  confirmLabel = "Confirmar",
  cancelLabel = "Cancelar",
  onConfirm,
  onClose,
}: PromptDialogProps) {
  const [value, setValue] = useState(initialValue);
  const titleId = useId();
  const inputId = useId();
  const dialogRef = useDialogFocus<HTMLFormElement>();

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  const submit = () => {
    const trimmed = value.trim();
    if (!trimmed) return;
    onConfirm(trimmed);
  };

  return (
    <div className="modal-layer" onMouseDown={onClose}>
      <form
        ref={dialogRef}
        className="appDialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onMouseDown={(event) => event.stopPropagation()}
        onSubmit={(event) => {
          event.preventDefault();
          submit();
        }}
      >
        <header className="appDialog__header">
          <div>
            {eyebrow && <span className="appDialog__eyebrow">{eyebrow}</span>}
            <h2 id={titleId} className="appDialog__title">{title}</h2>
          </div>
          <IconButton type="button" icon={X} label="Fechar" onClick={onClose} />
        </header>
        <div className="appDialog__body">
          <label className="appDialog__label" htmlFor={inputId}>{label}</label>
          <input
            id={inputId}
            className="appDialog__input"
            autoFocus
            value={value}
            placeholder={placeholder}
            onChange={(event) => setValue(event.target.value)}
            onFocus={(event) => event.currentTarget.select()}
          />
          {description && <p className="appDialog__hint">{description}</p>}
        </div>
        <footer className="appDialog__footer">
          <Button type="button" onClick={onClose}>{cancelLabel}</Button>
          <Button tone="primary" type="submit" disabled={!value.trim()}>{confirmLabel}</Button>
        </footer>
      </form>
    </div>
  );
}

type ConfirmDialogProps = {
  eyebrow?: string;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
  onConfirm: () => void;
  onClose: () => void;
};

export function ConfirmDialog({
  eyebrow,
  title,
  message,
  confirmLabel = "Confirmar",
  cancelLabel = "Cancelar",
  danger = false,
  onConfirm,
  onClose,
}: ConfirmDialogProps) {
  const titleId = useId();
  const dialogRef = useDialogFocus<HTMLDivElement>();

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  return (
    <div className="modal-layer" onMouseDown={onClose}>
      <div
        ref={dialogRef}
        className="appDialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onMouseDown={(event) => event.stopPropagation()}
      >
        <header className="appDialog__header">
          <div>
            {eyebrow && <span className="appDialog__eyebrow">{eyebrow}</span>}
            <h2 id={titleId} className="appDialog__title">{title}</h2>
          </div>
          <IconButton type="button" icon={X} label="Fechar" onClick={onClose} />
        </header>
        <div className="appDialog__body">
          <p className="appDialog__message">{message}</p>
        </div>
        <footer className="appDialog__footer">
          <Button type="button" onClick={onClose}>{cancelLabel}</Button>
          <Button
            tone={danger ? "danger" : "primary"}
            type="button"
            onClick={() => {
              onConfirm();
              onClose();
            }}
          >
            {confirmLabel}
          </Button>
        </footer>
      </div>
    </div>
  );
}
