import { useMemo } from "react";
import { AnimatePresence, motion } from "framer-motion";
import type { Seed } from "../types";
import { SeedFlower } from "./SeedFlower";

interface Props {
  seeds: Seed[];
  myUserId?: string;
  onSelectSeed?: (seed: Seed) => void;
}

export function GardenCanvas({ seeds, myUserId, onSelectSeed }: Props) {
  const sorted = useMemo(() => {
    return [...seeds].sort((a, b) => {
      if (a.status !== b.status) {
        return a.status === "bloomed" ? -1 : 1;
      }
      return b.startedAt - a.startedAt;
    });
  }, [seeds]);

  if (seeds.length === 0) {
    return (
      <div className="rounded-3xl bg-emerald-50/70 border border-emerald-700/15 p-10 text-center">
        <div className="text-5xl mb-3">🌱</div>
        <h3 className="font-display text-2xl text-bark">A quiet grove, waiting.</h3>
        <p className="text-bark/65 text-sm mt-1">
          Be the first to plant a seed. The garden grows when someone commits.
        </p>
      </div>
    );
  }

  return (
    <div className="relative rounded-3xl bg-gradient-to-b from-emerald-50 to-amber-50 border border-emerald-700/15 p-6 overflow-hidden">
      <Soil />
      <div className="relative grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-y-3 gap-x-1 z-10">
        <AnimatePresence>
          {sorted.map((seed) => (
            <motion.div
              key={seed.id}
              layout
              exit={{ opacity: 0, scale: 0.5 }}
              transition={{ duration: 0.4 }}
            >
              <SeedFlower
                seed={seed}
                isMine={seed.userId === myUserId}
                onClick={() => onSelectSeed?.(seed)}
              />
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </div>
  );
}

function Soil() {
  return (
    <svg
      aria-hidden
      viewBox="0 0 800 200"
      preserveAspectRatio="none"
      className="absolute inset-x-0 bottom-0 h-24 w-full opacity-40"
    >
      <defs>
        <linearGradient id="soil" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#bda47a" />
          <stop offset="100%" stopColor="#7a5a36" />
        </linearGradient>
      </defs>
      <path d="M0 80 Q200 40 400 80 T800 80 V200 H0 Z" fill="url(#soil)" />
    </svg>
  );
}
