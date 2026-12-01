import { ImageResponse } from "next/og";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function AppleIcon() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: "#0e1116" }}>
        <svg width="140" height="140" viewBox="0 0 64 64">
          <path d="M32 36 L52 45 L32 54 L12 45 Z" fill="#ff7a1a" stroke="#0e1116" strokeWidth="1.5" />
          <path d="M32 23 L52 32 L32 41 L12 32 Z" fill="#8aa5ff" stroke="#0e1116" strokeWidth="1.5" />
          <path d="M32 10 L52 19 L32 28 L12 19 Z" fill="#2f5bff" stroke="#0e1116" strokeWidth="1.5" />
        </svg>
      </div>
    ),
    size,
  );
}
