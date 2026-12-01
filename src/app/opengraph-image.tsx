import { ImageResponse } from "next/og";
import { person } from "@/data/content";

export const alt = `${person.fullName} — ${person.role}`;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const layers = [
  { label: "APP", fill: "#2f5bff", y: 40 },
  { label: "API", fill: "#8aa5ff", y: 170 },
  { label: "DATABASE", fill: "#ff7a1a", y: 300 },
];

export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          background: "#f4f2ee",
          backgroundImage: "radial-gradient(rgba(14,17,22,0.12) 1.5px, transparent 1.5px)",
          backgroundSize: "26px 26px",
          padding: 64,
          color: "#0e1116",
        }}
      >
        <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", width: 640 }}>
          <div style={{ display: "flex", fontSize: 22, letterSpacing: 3, color: "#2549e0" }}>PORTFOLIO · {person.nickname.toUpperCase()}</div>
          <div style={{ display: "flex", flexDirection: "column" }}>
            {person.heroLines.map((line, i) => (
              <div key={line} style={{ display: "flex", fontSize: 96, fontWeight: 700, lineHeight: 0.92, letterSpacing: -4 }}>
                {line}
                {i === person.heroLines.length - 1 && <span style={{ color: "#ff7a1a" }}>.</span>}
              </div>
            ))}
            <div style={{ fontSize: 34, marginTop: 28, color: "#4a4f59" }}>{person.role}</div>
          </div>
          <div style={{ display: "flex", fontSize: 20, color: "#4a4f59" }}>Database · API · App — the full stack, exploded.</div>
        </div>
        <div style={{ display: "flex", flex: 1, alignItems: "center", justifyContent: "center" }}>
          <svg width="420" height="500" viewBox="0 0 420 500">
            {[...layers].reverse().map((l) => (
              <g key={l.label}>
                <path d={`M210 ${l.y} L390 ${l.y + 70} L210 ${l.y + 140} L30 ${l.y + 70} Z`} fill={l.fill} fillOpacity="0.85" stroke="#0e1116" strokeWidth="2" />
              </g>
            ))}
          </svg>
        </div>
      </div>
    ),
    size,
  );
}
