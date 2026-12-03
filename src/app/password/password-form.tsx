"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "@/lib/api-client";
import { useToast } from "@/components/toast";

export function PasswordForm({ forced }: { forced: boolean }) {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const router = useRouter();
  const toast = useToast();

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (next !== confirm) return toast("Les deux mots de passe ne correspondent pas.", true);
    setBusy(true);
    try {
      await api("POST", "/api/auth/password", { current, next });
      toast("Mot de passe modifié.");
      router.replace("/");
      router.refresh();
    } catch (err) {
      toast((err as Error).message, true);
      setBusy(false);
    }
  }

  return (
    <div className="lg">
      <div className="c">
        <h1 style={{ margin: 0, color: "var(--nv)" }}>🔑 Mot de passe</h1>
        <p className="mu">
          {forced ? "Vous devez choisir un nouveau mot de passe avant de continuer." : "Modifier votre mot de passe."}
          {" "}10 caractères minimum, avec au moins une lettre et un chiffre.
        </p>
        <form onSubmit={submit}>
          <label htmlFor="pc">Mot de passe actuel</label>
          <input id="pc" type="password" autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} required />
          <label htmlFor="pn">Nouveau mot de passe</label>
          <input id="pn" type="password" autoComplete="new-password" value={next} onChange={(e) => setNext(e.target.value)} required />
          <label htmlFor="pf">Confirmation</label>
          <input id="pf" type="password" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} required />
          <button className="bt" type="submit" disabled={busy} style={{ width: "100%", marginTop: 16 }}>Enregistrer</button>
        </form>
      </div>
    </div>
  );
}
