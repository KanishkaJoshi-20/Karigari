import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import api from "../api/axiosConfig";

export default function Recover() {
  const [token] = useState(() => window.location.hash.slice(1));
  const [value, setValue] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  useEffect(() => { if (token) window.history.replaceState(null, "", window.location.pathname); }, [token]);
  async function submit(e) {
    e.preventDefault(); setBusy(true);
    try {
      const { data } = await api.post(token ? "/users/recover/confirm" : "/users/recover", token ? { token, password: value } : { email: value });
      setMessage(data.message); setDone(true); setValue("");
    } catch (err) { setMessage(err.response?.data?.message || "Unable to process this request."); }
    finally { setBusy(false); }
  }
  return <section className="mx-auto max-w-md space-y-4 px-4 py-16">
    <h1 className="text-2xl font-semibold">{token ? "Choose a new password" : "Recover your account"}</h1>
    {!done && <form onSubmit={submit} className="space-y-4"><label className="block">{token ? "New password" : "Account email"}
      <input className="block w-full rounded border p-2" type={token ? "password" : "email"} autoComplete={token ? "new-password" : "email"}
        minLength={token ? 8 : undefined} required value={value} onChange={e=>setValue(e.target.value)} /></label>
      <button disabled={busy} className="rounded bg-black px-4 py-2 text-white">{token ? "Save password" : "Request reset link"}</button></form>}
    {message && <p role="status">{message}</p>}<Link className="underline" to="/login">Return to sign in</Link>
  </section>;
}
