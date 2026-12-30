import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Layers3, ShieldCheck } from "lucide-react";
import api from "../services/api";

export default function AuthPage({ mode }) {
  const register = mode === "register";
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  const change = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setMessage("");
    try {
      if (register) {
        const { data } = await api.post("/auth/register", form);
        navigate(`/verify-email?email=${encodeURIComponent(data.email || form.email)}`);
      } else {
        const { data } = await api.post("/auth/login", { email: form.email, password: form.password });
        localStorage.setItem("buildledger_token", data.token);
        localStorage.setItem("buildledger_user", JSON.stringify(data.user));
        navigate("/workspace");
      }
    } catch (error) {
      setMessage(error.response?.data?.message || "Unable to complete the request.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="auth-shell">
      <section className="auth-aside">
        <div className="brand"><Layers3 size={25}/> BuildLedger</div>
        <div>
          <span className="eyebrow">TEAM EXECUTION, MADE VISIBLE</span>
          <h1>Build together.<br/><em>Show the work.</em></h1>
          <p>Bring projects, tasks, milestones and evidence-backed contributions into one transparent workspace.</p>
          <div className="trust-line"><ShieldCheck size={18}/> Evidence-linked contribution history</div>
        </div>
        <span className="aside-foot">A clear record of how team work moves forward.</span>
      </section>
      <section className="auth-main">
        <form className="auth-card" onSubmit={submit}>
          <span className="eyebrow">{register ? "GET STARTED" : "WELCOME BACK"}</span>
          <h2>{register ? "Create your account" : "Sign in to BuildLedger"}</h2>
          <p className="muted">{register ? "Use your email to create a verified account." : "Continue to your team workspace."}</p>
          {register && <label>Full name<input name="name" value={form.name} onChange={change} autoComplete="name" required maxLength="80" placeholder="Your name"/></label>}
          <label>Email address<input name="email" type="email" value={form.email} onChange={change} autoComplete="email" required placeholder="you@example.com"/></label>
          <label>Password<input name="password" type="password" value={form.password} onChange={change} autoComplete={register ? "new-password" : "current-password"} minLength={register ? 8 : 1} required placeholder={register ? "At least 8 characters" : "Your password"}/></label>
          {message && <div className="alert">{message}</div>}
          <button className="primary full" disabled={busy}>{busy ? "Please wait…" : register ? "Create account" : "Sign in"}</button>
          <p className="switch-auth">{register ? "Already registered?" : "New to BuildLedger?"} <Link to={register ? "/login" : "/register"}>{register ? "Sign in" : "Create an account"}</Link></p>
        </form>
      </section>
    </main>
  );
}
