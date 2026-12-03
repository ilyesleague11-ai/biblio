"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useToast } from "./toast";

/** Exécute une action API avec état "occupé", toast de succès/erreur puis rafraîchissement des données serveur. */
export function useRun() {
  const toast = useToast();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  async function run<T>(fn: () => Promise<T>, success?: string, after?: (r: T) => void): Promise<T | undefined> {
    if (busy) return;
    setBusy(true);
    try {
      const r = await fn();
      if (success) toast(success);
      after?.(r);
      router.refresh();
      return r;
    } catch (e) {
      toast((e as Error).message, true);
    } finally {
      setBusy(false);
    }
  }
  return { busy, run };
}
