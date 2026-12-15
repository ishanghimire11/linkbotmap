import { ImageResponse } from "next/og";

import { DEPTH_COLORS, ORPHAN_COLOR } from "@/components/map/colors";

export const alt = "Link Map: see how every page on your site connects";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

// A few dots on rings, like the Tree view.
const DOTS: [number, number, string, number][] = [
  [900, 315, DEPTH_COLORS[0], 26],
  [900, 175, DEPTH_COLORS[1], 14],
  [1030, 380, DEPTH_COLORS[1], 14],
  [770, 380, DEPTH_COLORS[1], 14],
  [990, 120, DEPTH_COLORS[2], 9],
  [810, 120, DEPTH_COLORS[2], 9],
  [1110, 300, DEPTH_COLORS[2], 9],
  [1100, 470, DEPTH_COLORS[3], 8],
  [700, 470, DEPTH_COLORS[3], 8],
  [690, 280, DEPTH_COLORS[2], 9],
  [900, 540, DEPTH_COLORS[4], 8],
  [1140, 560, ORPHAN_COLOR, 10],
];

export default function Image() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          background: "#0b0b0c",
          color: "#ededef",
          position: "relative",
          fontFamily: "sans-serif",
        }}
      >
        {DOTS.map(([x, y, color, r], i) => (
          <div
            key={i}
            style={{
              position: "absolute",
              left: x - r,
              top: y - r,
              width: r * 2,
              height: r * 2,
              borderRadius: r,
              background: color,
            }}
          />
        ))}
        <div style={{ display: "flex", flexDirection: "column", justifyContent: "center", padding: "0 80px", width: 640 }}>
          <div style={{ fontSize: 30, color: "#8f8f98", marginBottom: 24 }}>Link Map</div>
          <div style={{ fontSize: 64, fontWeight: 700, lineHeight: 1.08, letterSpacing: -2 }}>
            See how every page on your site connects.
          </div>
        </div>
      </div>
    ),
    size,
  );
}
