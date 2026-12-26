import { type Data, type Item, occurs, add } from "./model.ts";
const norm = (s: string) =>
  s
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
export function routeFor(i: Item, s: Data, today: string, apple: boolean) {
  const place = i.location?.trim();
  if (
    !place ||
    /^(?:https?:|www\.|tel:|zoom\b|teams\b|microsoft teams\b|google meet\b|online\b|virtual\b|remote\b|en ligne\b|[a-z]\s?\d{2,4}(?: info)?$|[ab] (?:svt|ph-ch)$|(?:room|salle) [a-z]?\d+$)/i.test(
      place,
    )
  )
    return "";
  const name = norm(place);
  if (!name || s.regular?.split("\n").some((x) => norm(x) === name)) return "";
  const previous = s.items.filter(
    (x) =>
      x.location &&
      x.date < today &&
      norm(x.location) === name &&
      ["Class", "Event", "Revision"].includes(x.kind),
  );
  if (previous.length) {
    let count = 0;
    for (let n = 1; n <= 90; n++) {
      const d = add(today, -n);
      if (previous.some((x) => occurs(x, d, s)) && ++count >= 3) return "";
    }
  }
  const useApple =
    s.maps === "Apple Maps" || (s.maps !== "Google Maps" && apple);
  return (
    (useApple
      ? "https://maps.apple.com/?daddr="
      : "https://www.google.com/maps/dir/?api=1&destination=") +
    encodeURIComponent(place)
  );
}
