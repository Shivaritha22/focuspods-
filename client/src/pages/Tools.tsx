import { useState } from "react";
import { Link } from "react-router-dom";
import { LectureFocusPlayer } from "../components/LectureFocusPlayer";
import { MusicPlayer } from "../components/MusicPlayer";
import type { SoundscapeId } from "../lib/soundscape";

export function Tools() {
  const [active, setActive] = useState<SoundscapeId | null>(null);
  return (
    <div className="min-h-screen px-4 sm:px-6 lg:px-10 py-6">
      <Link to="/" className="text-sm text-bark/60 hover:text-bark">
        ← Back to campus map
      </Link>
      <header className="mt-3 mb-6">
        <h1 className="font-display text-3xl sm:text-4xl text-bark">Focus tools</h1>
        <p className="text-bark/65 text-sm">
          Use these without committing to a session. Drop a 10-second lecture clip and let the room
          stop fighting you.
        </p>
      </header>

      <div className="grid lg:grid-cols-[2fr_1fr] gap-6">
        <LectureFocusPlayer />
        <MusicPlayer active={active} onChange={setActive} />
      </div>
    </div>
  );
}
