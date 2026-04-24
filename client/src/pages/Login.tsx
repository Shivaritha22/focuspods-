import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";

export function Login() {
  const { login } = useAuth();
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!email.includes("@") || !name.trim()) {
      setError("Enter a valid email and your name.");
      return;
    }
    setLoading(true);
    try {
      await login(email.trim(), name.trim());
      navigate("/");
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center px-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <div className="inline-flex items-center gap-2 rounded-full bg-bark/10 px-3 py-1 text-xs uppercase tracking-widest text-bark/70 mb-3">
            <span>🌸</span> FocusPods
          </div>
          <h1 className="font-display text-4xl text-bark">
            Study with the campus.
          </h1>
          <p className="mt-2 text-bark/65">
            Plant a seed. Run a focus session. Watch UMD bloom in real time.
          </p>
        </div>

        <form
          onSubmit={handleSubmit}
          className="rounded-3xl bg-white/85 backdrop-blur border border-bark/10 shadow-xl p-6 space-y-4"
        >
          <label className="block">
            <span className="text-sm font-medium text-bark/80">Display name</span>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Terp the Turtle"
              className="mt-1 w-full rounded-2xl border border-bark/20 bg-white px-4 py-2.5 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-300"
              autoComplete="nickname"
              maxLength={40}
            />
          </label>
          <label className="block">
            <span className="text-sm font-medium text-bark/80">Email</span>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@gmail.com"
              className="mt-1 w-full rounded-2xl border border-bark/20 bg-white px-4 py-2.5 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-300"
              autoComplete="email"
              maxLength={120}
            />
            <span className="text-[11px] text-bark/50">
              Any email works — gmail, terpmail, whatever.
            </span>
          </label>

          {error && (
            <div className="text-sm text-rose-700 bg-rose-50 rounded-xl px-3 py-2">{error}</div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-2xl bg-emerald-700 hover:bg-emerald-800 disabled:bg-emerald-700/60 text-dawn font-semibold py-3 shadow"
          >
            {loading ? "Entering…" : "Enter the forest →"}
          </button>
        </form>

        <p className="mt-4 text-center text-xs text-bark/50">
          No password. We just remember you on this browser.
        </p>
      </div>
    </div>
  );
}
