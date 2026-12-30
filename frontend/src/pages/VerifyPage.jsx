import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import api from "../services/api";
import { MailCheck } from "lucide-react";

export default function VerifyPage() {
  const [params] = useSearchParams();
  const email = params.get("email") || "";
  const navigate = useNavigate();
  const [otp, setOtp] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function verify(e) {
    e.preventDefault();
    setBusy(true); setMessage("");
    try {
      const { data } = await api.post("/auth/verify-email", { email, otp });
      setMessage(data.message);
      setTimeout(() => navigate("/login"), 900);
    } catch (error) {
      setMessage(error.response?.data?.message || "Verification failed.");
    } finally { setBusy(false); }
  }

  async function resend() {
    setMessage("");
    try {
      const { data } = await api.post("/auth/resend-otp", { email });
      setMessage(data.message);
    } catch (error) {
      setMessage(error.response?.data?.message || "Could not resend the code.");
    }
  }

  return (
    <main className="verify-shell">
      <form className="auth-card verify-card" onSubmit={verify}>
        <div className="verify-icon"><MailCheck size={30}/></div>
        <span className="eyebrow">EMAIL VERIFICATION</span>
        <h2>Check your inbox</h2>
        <p className="muted">Enter the six-digit code sent to <strong>{email || "your email"}</strong>.</p>
        <label>Verification code<input className="otp-input" inputMode="numeric" autoComplete="one-time-code" value={otp} onChange={(e) => setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))} required placeholder="000000"/></label>
        {message && <div className="alert">{message}</div>}
        <button className="primary full" disabled={busy || !email || otp.length !== 6}>{busy ? "Verifying…" : "Verify email"}</button>
        <button type="button" className="text-button" onClick={resend} disabled={!email}>Resend code</button>
        <p className="switch-auth"><Link to="/register">Back to registration</Link></p>
      </form>
    </main>
  );
}
