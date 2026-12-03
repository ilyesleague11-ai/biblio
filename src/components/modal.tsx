"use client";
import { useEffect } from "react";

export function Modal({ open, onClose, children }: { open: boolean; onClose: () => void; children: React.ReactNode }) {
  useEffect(() => {
    if (!open) return;
    const h = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="modal-bg" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal" role="dialog" aria-modal="true">{children}</div>
    </div>
  );
}

export function ConfirmModal({
  open, message, confirmLabel = "Confirmer", busy, onCancel, onConfirm,
}: { open: boolean; message: string; confirmLabel?: string; busy?: boolean; onCancel: () => void; onConfirm: () => void }) {
  return (
    <Modal open={open} onClose={onCancel}>
      <h3>Confirmation</h3>
      <p>{message}</p>
      <div className="row" style={{ justifyContent: "flex-end", marginTop: 14 }}>
        <button className="bt s" onClick={onCancel}>Annuler</button>
        <button className="bt d" disabled={busy} onClick={onConfirm}>{confirmLabel}</button>
      </div>
    </Modal>
  );
}
