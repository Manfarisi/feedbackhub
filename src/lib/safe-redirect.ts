// Mencegah open redirect: hanya path internal yang boleh dipakai sebagai tujuan.
export function safeNext(
  value: string | null | undefined,
  fallback = "/dashboard"
) {
  if (!value) return fallback;
  if (!value.startsWith("/")) return fallback;
  if (value.startsWith("//")) return fallback;
  if (/[\\\u0000-\u001f]/.test(value)) return fallback;
  return value;
}