import { Link } from "react-router-dom";
import { CampusMap } from "../components/CampusMap";
import { useGroves } from "../hooks/useGroves";
import { useAuth } from "../hooks/useAuth";

export function MapHome() {
  const { groves, error } = useGroves();
  const { user, logout } = useAuth();

  const totalGrowing = groves?.reduce((acc, g) => acc + g.growing, 0) ?? 0;
  const totalBloomed = groves?.reduce((acc, g) => acc + g.bloomed, 0) ?? 0;

  return (
    <div className="min-h-screen px-4 sm:px-6 lg:px-10 py-6">
      <header className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <div>
          <div className="inline-flex items-center gap-2 text-xs uppercase tracking-widest text-bark/55">
            <span>🌸</span> FocusPods
          </div>
          <h1 className="font-display text-3xl sm:text-4xl text-bark">
            UMD is {totalGrowing + totalBloomed > 0 ? "blooming." : "quiet for now."}
          </h1>
          <p className="text-bark/65 text-sm">
            {totalGrowing} growing · {totalBloomed} bloomed in the last 6h
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Link
            to="/tools"
            className="rounded-full bg-bark text-dawn px-3 py-1.5 text-xs font-medium hover:bg-bark/85 transition"
          >
            🎧 Lecture focus tool
          </Link>
          <span className="text-sm text-bark/70">
            Hi, <span className="font-medium text-bark">{user?.displayName}</span>
          </span>
          <button
            onClick={logout}
            className="text-xs text-bark/55 hover:text-bark underline"
          >
            sign out
          </button>
        </div>
      </header>

      <CampusMap groves={groves || []} />

      <section className="mt-6">
        <h2 className="font-display text-xl text-bark mb-3">Pick a grove</h2>
        {error && (
          <div className="text-sm text-rose-700 bg-rose-50 rounded-xl px-3 py-2 mb-3">
            {error}
          </div>
        )}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
          {(groves || []).map((g) => {
            const total = g.growing + g.bloomed;
            return (
              <Link
                key={g.id}
                to={`/grove/${g.id}`}
                className="group rounded-2xl bg-white/80 backdrop-blur border border-bark/10 hover:border-emerald-700/40 transition shadow-sm p-4 flex flex-col"
              >
                <div className="flex items-start justify-between">
                  <span className="text-3xl">{g.emoji}</span>
                  {total > 0 && (
                    <span className="text-[11px] uppercase tracking-wide bg-amber-300/70 text-bark px-2 py-0.5 rounded-full">
                      blooming
                    </span>
                  )}
                </div>
                <div className="font-display text-lg text-bark mt-2">{g.shortName}</div>
                <p className="text-xs text-bark/60 line-clamp-2">{g.description}</p>
                <div className="mt-3 flex gap-3 text-xs text-bark/70">
                  <span>🌱 {g.growing}</span>
                  <span>🌸 {g.bloomed}</span>
                </div>
              </Link>
            );
          })}
        </div>
      </section>
    </div>
  );
}
