import { isOriginAllowed } from "@/lib/origins";
import { AppError, getErrorMessage } from "@/server/error";
import { hitRateLimit } from "@/server/rate-limit";
import { getWidgetByKey, submitWidgetFeedback } from "@/server/widget";
import {
  IP_LIMIT,
  MAX_BODY_BYTES,
  WORKSPACE_LIMIT,
  corsHeaders,
  getAppOrigin,
  getClientIp,
  hashIp,
} from "@/server/widget-http";

type RouteContext = { params: Promise<{ key: string }> };

// Preflight: browser bertanya "boleh nggak situs ini memanggil API-mu?"
export async function OPTIONS(req: Request, { params }: RouteContext) {
  const { key } = await params;
  const origin = req.headers.get("origin");
  const widget = await getWidgetByKey(key);

  if (
    !widget ||
    !origin ||
    !isOriginAllowed(origin, widget.allowedOrigins, getAppOrigin())
  ) {
    // Tanpa header CORS = browser memblokir request aslinya
    return new Response(null, { status: 403 });
  }

  return new Response(null, { status: 204, headers: corsHeaders(origin) });
}

export async function POST(req: Request, { params }: RouteContext) {
  const { key } = await params;

  // 1) Key tidak ada / format salah / widget mati: semuanya 404
  const widget = await getWidgetByKey(key);
  if (!widget) {
    return Response.json({ error: "Not found" }, { status: 404 });
  }

  // 2) Origin harus terdaftar. Browser SELALU mengirim Origin pada POST.
  // Catatan: ini melindungi dari situs lain di browser pengunjung, BUKAN autentikasi
  // (skrip di server bisa memalsukan Origin). Pertahanan sebenarnya: rate limit + moderasi.
  const origin = req.headers.get("origin");
  if (
    !origin ||
    !isOriginAllowed(origin, widget.allowedOrigins, getAppOrigin())
  ) {
    return Response.json({ error: "Origin not allowed" }, { status: 403 });
  }

  const cors = corsHeaders(origin);
  const respond = (
    body: unknown,
    status: number,
    extra: Record<string, string> = {}
  ) =>
    Response.json(body, {
      status,
      headers: { "Cache-Control": "no-store", ...cors, ...extra },
    });

  // 3) Hanya JSON. Form lintas situs biasa (urlencoded / text/plain) tidak bisa
  // mengirim application/json tanpa preflight, jadi CORS punya kesempatan memblokir.
  const contentType = req.headers.get("content-type")?.toLowerCase() ?? "";
  if (!contentType.startsWith("application/json")) {
    return respond({ error: "Content-Type must be application/json" }, 415);
  }

  // 4) Batas ukuran body
  const declaredLength = Number(req.headers.get("content-length") ?? "0");
  if (declaredLength > MAX_BODY_BYTES) {
    return respond({ error: "Payload too large" }, 413);
  }

  // 5) Rate limit: per IP, lalu per workspace
  const ipKey = `widget:ip:${widget.id}:${hashIp(getClientIp(req))}`;
  const byIp = await hitRateLimit(ipKey, IP_LIMIT);
  if (!byIp.allowed) {
    return respond(
      { error: "Too many requests. Please try again later." },
      429,
      { "Retry-After": String(byIp.retryAfterSec) }
    );
  }

  const byWorkspace = await hitRateLimit(
    `widget:ws:${widget.id}`,
    WORKSPACE_LIMIT
  );
  if (!byWorkspace.allowed) {
    return respond(
      { error: "Too many requests. Please try again later." },
      429,
      { "Retry-After": String(byWorkspace.retryAfterSec) }
    );
  }

  // 6) Baca dan cek body (header content-length bisa tidak ada / bohong)
  const text = await req.text();
  if (text.length > MAX_BODY_BYTES) {
    return respond({ error: "Payload too large" }, 413);
  }

  let payload: unknown;
  try {
    payload = JSON.parse(text);
  } catch {
    return respond({ error: "Invalid JSON" }, 400);
  }

  if (typeof payload !== "object" || payload === null || Array.isArray(payload)) {
    return respond({ error: "Invalid payload" }, 400);
  }

  const data = payload as Record<string, unknown>;

  // 7) Honeypot: kolom tersembunyi yang tidak pernah diisi manusia.
  // Kalau terisi, pura-pura sukses supaya bot tidak tahu ia terdeteksi.
  if (typeof data.website === "string" && data.website.trim() !== "") {
    return respond({ ok: true }, 201);
  }

  // 8) Hanya field yang kita harapkan yang diteruskan (bukan seluruh payload),
  // jadi status, workspaceId, voteCount, dll. dari klien tidak punya pengaruh.
  try {
    await submitWidgetFeedback(widget, {
      title: data.title,
      body: data.body,
      name: data.name,
      email: data.email,
    });
  } catch (e) {
    return respond(
      { error: getErrorMessage(e) },
      e instanceof AppError ? 400 : 500
    );
  }

  return respond({ ok: true }, 201);
}