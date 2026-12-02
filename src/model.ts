export const regions = {
  金澤: { roman: "KANAZAWA", municipality: "金沢市" },
  高岡: { roman: "TAKAOKA", municipality: "高岡市" },
  富山: { roman: "TOYAMA", municipality: "富山市" },
  白川鄉: { roman: "SHIRAKAWA-GO", municipality: "白川村" },
  高山: { roman: "TAKAYAMA", municipality: "高山市" },
  敦賀: { roman: "TSURUGA", municipality: "敦賀市" },
};
export type City = keyof typeof regions;
export type Point = { lat: number; lng: number };
export type Schedule = Record<string, [string, string][]>;
export type Restaurant = Point & {
  id: string;
  name: string;
  ja: string;
  city: City;
  category: string;
  specialties: string[];
  note: string;
  price: string | null;
  hours: Schedule | null;
  hoursNote: string | null;
  sources: { label: string; url: string }[];
  tabelogRating: number;
  ratingCheckedOn: string;
  priority: number;
  video?: { label: string; url: string } | null;
  photoPage?: string | null;
  reviewUrl: string;
};
export type FoodStop = Point & { city: City; label: string };
export const radii = [300, 500, 1000, 2000];
export function metres(a: Point, b: Point): number {
  const rad = Math.PI / 180,
    dLat = (b.lat - a.lat) * rad,
    dLng = (b.lng - a.lng) * rad;
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2;
  return 6371008.8 * 2 * Math.asin(Math.sqrt(Math.min(1, h)));
}
export function prettyDistance(m: number) {
  return m < 1000
    ? Math.round(m) + " m"
    : (m / 1000).toLocaleString("en-US", { maximumFractionDigits: 1 }) + " km";
}
export type Hit = Restaurant & { distance: number };
export function nearby(
  rows: Restaurant[],
  point: Point,
  radius: number,
  cat: string,
  order: string,
  saved: string[],
  library = false,
): Hit[] {
  const hits = rows
    .map((r) => ({ ...r, distance: metres(point, r) }))
    .filter(
      (r) =>
        (library ? saved.includes(r.id) : r.distance <= radius) &&
        (cat === "全部" || r.category === cat),
    );
  return hits.sort((a, b) => {
    if (order === "推薦") {
      const preferred =
        Number(saved.includes(b.id)) - Number(saved.includes(a.id));
      if (preferred) return preferred;
      const rank = b.priority - a.priority;
      if (rank) return rank;
    }
    return a.distance - b.distance || a.id.localeCompare(b.id);
  });
}
const japanClock = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Tokyo",
  weekday: "short",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});
const days = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
function minutes(t: string) {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + m;
}
function endMinute(start: number, end: number) {
  return end <= start ? end + 1440 : end;
}
export function opening(
  hours: Schedule | null,
  now: Date,
): "open" | "closed" | "unknown" {
  if (!hours) return "unknown";
  const parts = japanClock.formatToParts(now);
  const value = (p: string) => parts.find((x) => x.type === p)?.value ?? "";
  const day = days.indexOf(value("weekday")),
    time = Number(value("hour")) * 60 + Number(value("minute"));
  const today = hours[day],
    previous = hours[(day + 6) % 7];
  if (!today || !previous) return "unknown";
  function covers(periods: [string, string][], t: number) {
    return periods.some(([s, e]) => {
      const start = minutes(s);
      return start <= t && t < endMinute(start, minutes(e));
    });
  }
  return covers(today, time) || covers(previous, time + 1440)
    ? "open"
    : "closed";
}
export function mapsLink(r: Restaurant) {
  return (
    "https://www.google.com/maps/dir/?" +
    new URLSearchParams({
      api: "1",
      destination: r.lat + "," + r.lng,
      travelmode: "walking",
    })
  );
}
export function placeLink(r: Restaurant) {
  const cityName = regions[r.city].municipality;
  return (
    "https://www.google.com/maps/search/?" +
    new URLSearchParams({ api: "1", query: r.ja + " " + cityName })
  );
}
