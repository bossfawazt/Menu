"use client";

export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="ar" dir="rtl">
      <body style={{ fontFamily: "system-ui", display: "grid", placeItems: "center", minHeight: "100vh", margin: 0 }}>
        <div style={{ textAlign: "center" }}>
          <h1>حدث خطأ غير متوقع</h1>
          <p style={{ color: "#64748b" }}>Something went wrong. {error.digest && <code>ref: {error.digest}</code>}</p>
          <button onClick={reset} style={{ padding: "10px 18px", borderRadius: 10, border: 0, background: "#059669", color: "#fff" }}>إعادة المحاولة</button>
        </div>
      </body>
    </html>
  );
}
