import { useEffect, useRef } from "react";

export function useDialogFocus<T extends HTMLElement>() {
  const dialog = useRef<T>(null);
  const previousFocus = useRef(document.activeElement as HTMLElement | null);

  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    const focusable = () => Array.from(element.querySelectorAll<HTMLElement>('button:not(:disabled), input:not(:disabled):not([type="hidden"]), textarea:not(:disabled), select:not(:disabled), [tabindex]:not([tabindex="-1"])'))
      .filter((item) => item.tabIndex >= 0 && item.getClientRects().length > 0);
    if (!element.contains(document.activeElement)) focusable()[0]?.focus();

    const trapFocus = (event: KeyboardEvent) => {
      if (event.key !== "Tab") return;
      const targets = focusable();
      const first = targets[0];
      const last = targets.at(-1);
      if (!first || !last) { event.preventDefault(); return; }
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    };
    element.addEventListener("keydown", trapFocus);
    return () => {
      element.removeEventListener("keydown", trapFocus);
      if (previousFocus.current?.isConnected) previousFocus.current.focus();
    };
  }, []);

  return dialog;
}
