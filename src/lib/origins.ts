// Origin = skema + host + port, tanpa path. Contoh: https://example.com
// Fungsi-fungsi di sini murni (tanpa database), jadi gampang dites.

export function parseOrigin(input: string): string | null {
  const raw = input.trim();
  if (!raw || raw.length > 200) return null;

  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return null;
  }

  const isLocal = url.hostname === "localhost" || url.hostname === "127.0.0.1";

  // https wajib, kecuali localhost untuk development
  if (url.protocol !== "https:" && !(url.protocol === "http:" && isLocal)) {
    return null;
  }

  // Wildcard sengaja tidak didukung: https://*.example.com membuka semua subdomain,
  // termasuk subdomain yang bisa diambil alih orang lain.
  if (url.hostname.includes("*")) return null;

  if (url.username || url.password) return null;

  // Hanya origin, bukan URL lengkap
  if (url.pathname !== "/" || url.search || url.hash) return null;

  return url.origin;
}

// Header Origin dari browser sudah berupa origin yang diserialisasi,
// jadi cukup dibandingkan persis (tanpa normalisasi).
export function isOriginAllowed(
  origin: string | null | undefined,
  allowed: readonly string[],
  appOrigin: string
) {
  if (!origin) return false;
  return origin === appOrigin || allowed.includes(origin);
}

// Nilai untuk Content-Security-Policy: frame-ancestors.
// Daftar disaring ulang saat dipakai, supaya data aneh di database
// tidak bisa menyisipkan direktif CSP lain.
export function buildFrameAncestors(allowed: readonly string[]) {
  const safe = allowed.filter((o) => parseOrigin(o) === o);
  return ["'self'", ...safe].join(" ");
}