import { motion } from "framer-motion";
import type { Seed } from "../types";

interface Props {
  seed: Seed;
  isMine?: boolean;
  onClick?: () => void;
}

const FLOWER_COLORS = [
  ["#f9a8d4", "#ec4899"], // pink
  ["#fcd34d", "#f59e0b"], // amber
  ["#a7f3d0", "#10b981"], // emerald
  ["#bfdbfe", "#3b82f6"], // sky
  ["#ddd6fe", "#8b5cf6"], // violet
  ["#fecaca", "#ef4444"], // red
  ["#fed7aa", "#f97316"], // orange
];

function colorsFor(seedId: string) {
  let h = 0;
  for (let i = 0; i < seedId.length; i++) h = (h * 31 + seedId.charCodeAt(i)) >>> 0;
  return FLOWER_COLORS[h % FLOWER_COLORS.length];
}

export function SeedFlower({ seed, isMine, onClick }: Props) {
  const [petal, center] = colorsFor(seed.id);
  const isBloom = seed.status === "bloomed";
  const isGrowing = seed.status === "growing";

  return (
    <motion.button
      type="button"
      onClick={onClick}
      whileHover={{ scale: 1.08 }}
      whileTap={{ scale: 0.95 }}
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className="group relative flex flex-col items-center text-center w-20 focus:outline-none"
      title={`${seed.userName}: ${seed.parsedGoal || seed.commitment}`}
    >
      {isMine && (
        <span className="absolute -top-2 right-1 text-[10px] uppercase tracking-wide bg-bark text-dawn rounded-full px-1.5 py-0.5">
          you
        </span>
      )}
      <div className="relative h-20 w-20 flex items-end justify-center">
        {/* stem */}
        <motion.div
          initial={{ height: 0 }}
          animate={{ height: isGrowing ? 28 : 44 }}
          transition={{ duration: 0.6 }}
          className="absolute bottom-0 w-1 rounded-full bg-emerald-700/80 origin-bottom animate-sway"
        />
        {/* leaf */}
        <div className="absolute bottom-3 left-7 w-3 h-2 rounded-full bg-emerald-600 rotate-[-25deg]" />

        {isGrowing ? (
          <motion.svg
            viewBox="0 0 24 24"
            className="absolute bottom-6 w-10 h-10 drop-shadow"
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            transition={{ duration: 0.5 }}
          >
            <path
              d="M12 22 C8 18 8 12 12 8 C16 12 16 18 12 22 Z"
              fill="#86efac"
              stroke="#15803d"
              strokeWidth="0.6"
            />
          </motion.svg>
        ) : (
          <motion.svg
            viewBox="0 0 64 64"
            className="absolute bottom-7 w-14 h-14 drop-shadow"
            initial={{ scale: 0, rotate: -30 }}
            animate={{ scale: 1, rotate: 0 }}
            transition={{ type: "spring", stiffness: 220, damping: 14 }}
          >
            <g transform="translate(32 32)">
              {[0, 60, 120, 180, 240, 300].map((deg) => (
                <ellipse
                  key={deg}
                  cx="0"
                  cy="-12"
                  rx="7"
                  ry="11"
                  fill={petal}
                  transform={`rotate(${deg})`}
                  opacity="0.95"
                />
              ))}
              <circle r="6" fill={center} />
              <circle r="6" fill="none" stroke="#fff" strokeOpacity="0.3" strokeWidth="1" />
            </g>
          </motion.svg>
        )}
        {isBloom && (
          <span
            className="absolute bottom-10 w-14 h-14 rounded-full bg-yellow-200/40 animate-pulseRing"
            aria-hidden
          />
        )}
      </div>
      <span className="mt-1 text-[11px] font-medium text-bark/80 line-clamp-1 max-w-full">
        {seed.userName}
      </span>
      <span className="text-[10px] text-bark/55 line-clamp-1 max-w-full">
        {seed.parsedGoal || seed.commitment}
      </span>
    </motion.button>
  );
}
