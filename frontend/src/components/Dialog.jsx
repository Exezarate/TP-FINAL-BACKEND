import { useEffect, useId, useRef } from 'react';
import { X } from 'lucide-react';

export function Dialog({ title, onClose, children, busy }) {
  const ref = useRef(null);
  const id = useId();

  useEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  return <dialog ref={ref} className="dialog" aria-labelledby={id} onCancel={(event) => {
    event.preventDefault();
    if (!busy) onClose();
  }}>
    <header className="dialog-header">
      <h2 id={id}>{title}</h2>
      <button type="button" className="button button--icon" onClick={onClose} disabled={busy} aria-label="Cerrar diálogo"><X size={20} /></button>
    </header>
    <div className="dialog-content">{children}</div>
  </dialog>;
}
