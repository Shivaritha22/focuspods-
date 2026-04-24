import { useMemo } from "react";
import { MapContainer, Marker, Popup, TileLayer } from "react-leaflet";
import L from "leaflet";
import { useNavigate } from "react-router-dom";
import type { GroveSummary } from "../types";

interface Props {
  groves: GroveSummary[];
}

const UMD_CENTER: [number, number] = [38.9882, -76.9404];

export function CampusMap({ groves }: Props) {
  const maxBloom = useMemo(() => {
    return Math.max(1, ...groves.map((g) => g.bloomed + g.growing));
  }, [groves]);

  return (
    <div className="h-[60vh] min-h-[420px] rounded-3xl overflow-hidden shadow-lg ring-1 ring-emerald-700/15">
      <MapContainer
        center={UMD_CENTER}
        zoom={16}
        scrollWheelZoom={true}
        className="h-full"
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        {groves.map((g) => (
          <GroveMarker key={g.id} grove={g} maxBloom={maxBloom} />
        ))}
      </MapContainer>
    </div>
  );
}

function GroveMarker({ grove, maxBloom }: { grove: GroveSummary; maxBloom: number }) {
  const navigate = useNavigate();
  const total = grove.growing + grove.bloomed;
  const intensity = Math.min(1, total / maxBloom);
  const size = 36 + Math.round(intensity * 28);
  const blooming = total > 0;

  const html = `
    <div class="grove-marker-wrap" style="--size:${size}px">
      ${blooming ? '<div class="grove-pulse"></div>' : ""}
      <div class="grove-icon">
        <span class="grove-emoji">${grove.emoji}</span>
      </div>
      ${
        total > 0
          ? `<div class="grove-badge">${grove.bloomed > 0 ? grove.bloomed + " 🌸" : grove.growing + " 🌱"}</div>`
          : ""
      }
    </div>
  `;

  const icon = L.divIcon({
    html,
    className: "grove-marker",
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
  });

  return (
    <Marker
      position={grove.coords}
      icon={icon}
      eventHandlers={{
        click: () => navigate(`/grove/${grove.id}`),
      }}
    >
      <Popup>
        <div className="text-sm">
          <div className="font-semibold mb-0.5">
            {grove.emoji} {grove.name}
          </div>
          <div className="text-xs text-stone-600 mb-2">{grove.description}</div>
          <div className="flex gap-3 text-xs mb-2">
            <span>🌱 {grove.growing} growing</span>
            <span>🌸 {grove.bloomed} bloomed</span>
          </div>
          <button
            onClick={() => navigate(`/grove/${grove.id}`)}
            className="text-emerald-700 font-medium underline"
          >
            Enter grove →
          </button>
        </div>
      </Popup>
    </Marker>
  );
}
