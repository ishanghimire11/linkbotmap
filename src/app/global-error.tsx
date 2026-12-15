"use client"; // Error boundaries must be Client Components

// Last-resort fallback if the root layout itself fails. It replaces the whole
// document, so it can't rely on globals.css: plain inline styles only.
export default function GlobalError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          minHeight: "100vh",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          gap: 12,
          fontFamily: "system-ui, sans-serif",
          background: "#0b0b0c",
          color: "#ededef",
        }}
      >
        <h1 style={{ fontSize: 22, fontWeight: 600, margin: 0 }}>Something went wrong.</h1>
        <button
          type="button"
          onClick={() => retry()}
          style={{ padding: "8px 16px", borderRadius: 8, border: 0, background: "#ededef", color: "#0b0b0c", cursor: "pointer" }}
        >
          Try again
        </button>
      </body>
    </html>
  );
}
