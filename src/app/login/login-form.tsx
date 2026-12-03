"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "@/lib/api-client";
import { useToast } from "@/components/toast";

const DEMOS = [
  ["etudiant@univ.tn", "Étudiant", "Amine Ben Salah"],
  ["biblio@univ.tn", "Bibliothécaire", "Mme Karray"],
  ["admin@univ.tn", "Administrateur", "Karim Mansour"],
];

export function LoginForm({ demo, demoPassword }: { demo: boolean; demoPassword: string }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();
  const toast = useToast();

  async function submit(e?: string, p?: string) {
    setBusy(true);
    setError(null);
    try {
      const r = await api<{ mustChangePassword: boolean }>("POST", "/api/auth/login", { email: e ?? email, password: p ?? password });
      router.replace(r.mustChangePassword ? "/password" : "/");
      router.refresh();
    } catch (err) {
      setError((err as Error).message);
      toast((err as Error).message, true);
      setBusy(false);
    }
  }

  return (
    <div className="lg">
      <div className="c">
        <h1 style={{ margin: 0, color: "var(--nv)" }}>📚 BiblioSmart</h1>
        <p className="mu">Système intelligent de gestion de bibliothèque universitaire</p>
        <form onSubmit={(ev) => { ev.preventDefault(); submit(); }}>
          <label htmlFor="le">E-mail</label>
          <input id="le" type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required />
          <label htmlFor="lp">Mot de passe</label>
          <input id="lp" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
          {error && <p role="alert" className="ko" style={{ margin: "10px 0 0", fontSize: 12 }}>{error}</p>}
          <button className="bt" type="submit" disabled={busy} style={{ width: "100%", marginTop: 16 }}>
            {busy ? "Connexion…" : "Se connecter"}
          </button>
        </form>
        {demo && (
          <>
            <div className="dm"><b>Comptes de démonstration</b><span>Connexion rapide</span></div>
            {DEMOS.map(([mail, role, name]) => (
              <button key={mail} type="button" className="ac" disabled={busy} onClick={() => submit(mail, demoPassword)}>
                <b>{role}</b>
                <span>{name} · {mail}</span>
              </button>
            ))}
          </>
        )}
      </div>
    </div>
  );
}
