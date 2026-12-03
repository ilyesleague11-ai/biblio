"use client";
import { createContext, useCallback, useContext, useState } from "react";

type Toast = { id: number; msg: string; error: boolean };
const Ctx = createContext<(msg: string, error?: boolean) => void>(() => {});
export const useToast = () => useContext(Ctx);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<Toast[]>([]);
  const push = useCallback((msg: string, error = false) => {
    const id = Date.now() + Math.random();
    setItems((x) => [...x, { id, msg, error }]);
    setTimeout(() => setItems((x) => x.filter((t) => t.id !== id)), 3200);
  }, []);
  return (
    <Ctx.Provider value={push}>
      {children}
      <div className="toasts" role="status" aria-live="polite">
        {items.map((t) => (
          <div key={t.id} className={`t${t.error ? " e" : ""}`}>{t.msg}</div>
        ))}
      </div>
    </Ctx.Provider>
  );
}
