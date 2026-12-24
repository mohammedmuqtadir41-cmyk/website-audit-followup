// Returns a wa.me link, or null unless the number carries its country code (+ or 00).
export function buildWhatsAppUrl(phone, name) {
  const raw = String(phone ?? "").trim();
  if (!/^(\+|00)[\d\s().-]+$/.test(raw)) return null;
  // "(0)" is a domestic trunk prefix that must be dropped from international numbers.
  const digits = raw.replace(/\(0\)/g, "").replace(/^00/, "").replace(/\D/g, "");
  if (!/^[1-9]\d{7,14}$/.test(digits)) return null;
  const greeting = String(name ?? "").trim() || "there";
  const text = `Hello ${greeting}! Following up on your website audit.`;
  return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
}
