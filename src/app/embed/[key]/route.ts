import { randomBytes } from "node:crypto";
import { buildFrameAncestors } from "@/lib/origins";
import { renderEmbedHtml } from "@/server/embed-html";
import { getWidgetByKey } from "@/server/widget";

type RouteContext = { params: Promise<{ key: string }> };

export async function GET(_req: Request, { params }: RouteContext) {
  const { key } = await params;

  const widget = await getWidgetByKey(key);
  if (!widget) {
    return new Response("Not found", {
      status: 404,
      headers: { "Content-Type": "text/plain; charset=utf-8" },
    });
  }

  // Nonce baru untuk SETIAP request: hanya <style> dan <script> milik kita
  // yang boleh jalan, injeksi apa pun tidak akan dieksekusi.
  const nonce = randomBytes(16).toString("base64");

  const csp = [
    "default-src 'none'",
    `style-src 'nonce-${nonce}'`,
    `script-src 'nonce-${nonce}'`,
    "connect-src 'self'",
    "base-uri 'none'",
    "form-action 'none'",
    // Siapa yang boleh meng-embed halaman ini. Daftar kosong = hanya aplikasi sendiri.
    `frame-ancestors ${buildFrameAncestors(widget.allowedOrigins)}`,
  ].join("; ");

  return new Response(
    renderEmbedHtml({ key, name: widget.name, nonce }),
    {
      status: 200,
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Content-Security-Policy": csp,
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
        "Referrer-Policy": "no-referrer",
      },
    }
  );
}