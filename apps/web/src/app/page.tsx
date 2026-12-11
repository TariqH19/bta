"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { api, clearToken, getToken, setToken } from "@/lib/api";

type User = { id: string; email: string; username: string; displayName: string };
export default function Home() {
  const [mode, setMode] = useState<"register" | "login">("register");
  const [form, setForm] = useState({ email: "", username: "", displayName: "", identifier: "", password: "" });
  const [user, setUser] = useState<User | null>(null);
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (getToken()) api<{user:User}>("/v1/me").then(x => setUser(x.user)).catch(clearToken); }, []);
  const submit = async (event: React.FormEvent) => {
    event.preventDefault(); setBusy(true); setNotice("");
    try {
      const data = await api<{token:string;user:User}>(mode === "register" ? "/v1/auth/register" : "/v1/auth/login", "POST",
        mode === "register" ? { email: form.email, username: form.username, displayName: form.displayName, password: form.password } : { identifier: form.identifier, password: form.password });
      setToken(data.token); setUser(data.user);
    } catch (error: any) { setNotice(error.message); } finally { setBusy(false); }
  };
  const logout = () => { clearToken(); setUser(null); };
  return <main className="shell">
    <header className="top"><div className="brand"><span className="mark">BTA</span><span>BTA <span className="muted">PAY</span></span></div><span className="pill">SANDBOX PAYMENT METHODS</span></header>
    {user ? <>
      <section className="panel welcome row"><div><div className="muted">Signed in as</div><h1>{user.displayName}</h1></div><button className="action" onClick={logout}>Sign out</button></section>
      <section className="grid">
        <Link className="panel core-link" href="/methods"><h2>Payment methods</h2><p>Manage BTA, demo card, bank and crypto methods.</p></Link>
        <Link className="panel core-link" href="/merchant"><h2>Merchant checkout</h2><p>Create a sandbox checkout link and view its status.</p></Link>
      </section>
    </> : <section className="auth-wrap"><div className="panel auth-panel">
      <div className="eyebrow">BTA PAYMENT METHOD</div><h1 className="auth-title">A simpler way to test payments.</h1>
      <p className="muted">Create a sandbox account to manage demo payment methods and complete test checkouts.</p>
      <div className="tabs"><button className={mode === "register" ? "tab active" : "tab"} onClick={() => setMode("register")}>Create account</button><button className={mode === "login" ? "tab active" : "tab"} onClick={() => setMode("login")}>Sign in</button></div>
      <form className="form" onSubmit={submit}>
        {mode === "register" ? <><label>Name<input required maxLength={120} value={form.displayName} onChange={e => setForm({...form, displayName:e.target.value})}/></label><label>Username<input required minLength={3} maxLength={24} value={form.username} onChange={e => setForm({...form, username:e.target.value})}/></label><label>Email<input required type="email" value={form.email} onChange={e => setForm({...form, email:e.target.value})}/></label></> : <label>Email or username<input required value={form.identifier} onChange={e => setForm({...form, identifier:e.target.value})}/></label>}
        <label>Password<input required type="password" minLength={mode === "register" ? 12 : 1} value={form.password} onChange={e => setForm({...form, password:e.target.value})}/></label>
        <button className="action primary full" disabled={busy}>{busy ? "Please wait…" : mode === "register" ? "Create account" : "Sign in"}</button>
      </form>
      {notice && <p className="notice" role="status">{notice}</p>}
    </div></section>}
    <p className="notice">Sandbox only. Card and bank credentials are not collected. Crypto and BTA payments are simulations; no funds move.</p>
  </main>;
}
