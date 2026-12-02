import type { Point } from "./model";

export const personalStorageKey = "hokuriku-food:personal-places:v1";
export const personalCategories = [
  "海鮮",
  "拉麵",
  "牛肉",
  "甜品",
  "小食",
  "洋食",
  "日本料理",
  "其他",
];
const prefectures =
  "hokkaido aomori iwate miyagi akita yamagata fukushima ibaraki tochigi gunma saitama chiba tokyo kanagawa niigata toyama ishikawa fukui yamanashi nagano gifu shizuoka aichi mie shiga kyoto osaka hyogo nara wakayama tottori shimane okayama hiroshima yamaguchi tokushima kagawa ehime kochi fukuoka saga nagasaki kumamoto oita miyazaki kagoshima okinawa".split(
    " ",
  );

export type PersonalPlace = {
  id: string;
  name: string;
  reviewUrl: string;
  tabelogRating: number;
  category?: string;
  point?: Point;
};

export type KnownPlace = {
  id: string;
  name: string;
  ja: string;
  city?: string;
  reviewUrl?: string | null;
};

export function canonicalTabelogUrl(raw?: string | null): string | undefined {
  if (!raw || !/^https:\/\//i.test(raw.trim())) return;
  try {
    const url = new URL(raw.trim());
    if (
      !["tabelog.com", "www.tabelog.com", "s.tabelog.com"].includes(
        url.hostname,
      ) ||
      url.username ||
      url.password ||
      url.port
    )
      return;
    const match = url.pathname.match(
      /^\/(?:(?:ja|en|tw|cn|kr|th)\/)?([a-z]+)\/(A\d{4})\/(A\d{6})\/([1-9]\d{6,7})(?:\/(?:dtlrvwlst|dtlphotolst|dtlmap|dtlmenu))?\/?$/,
    );
    if (!match) return;
    const [, prefecture, area, district, branch] = match;
    const prefix = prefectures.indexOf(prefecture) + 1;
    if (
      !prefix ||
      !district.startsWith(area) ||
      Number(area.slice(1, 3)) !== prefix ||
      Number(branch.slice(0, -6)) !== prefix
    )
      return;
    return `https://tabelog.com/${prefecture}/${area}/${district}/${branch}/`;
  } catch {
    return;
  }
}

export function tabelogBranchId(raw?: string | null): string | undefined {
  return canonicalTabelogUrl(raw)?.split("/").at(-2);
}

function normalized(value: string) {
  return value
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[\s・･]/g, "");
}

export function findKnownPlaces(catalog: KnownPlace[], query: string) {
  const text = normalized(query.trim());
  if (!text) return [];
  const branch = tabelogBranchId(query);
  if (branch)
    return catalog.filter((p) => tabelogBranchId(p.reviewUrl) === branch);
  return catalog.filter((p) =>
    [p.name, p.ja].some((n) => normalized(n).includes(text)),
  );
}

export type PersonalInput = {
  name: string;
  url: string;
  rating: string;
  lat?: string;
  lng?: string;
  category?: string;
};
type ParseResult =
  | { place: PersonalPlace; error?: undefined }
  | { place?: undefined; error: string };

export function makePersonalPlace(input: PersonalInput): ParseResult {
  const reviewUrl = canonicalTabelogUrl(input.url);
  if (!reviewUrl) return { error: "請貼上食べログ餐廳分店嘅 HTTPS 連結。" };
  const name = input.name.trim();
  if (!name || name.length > 120)
    return { error: "請輸入餐廳名，最多 120 個字。" };
  const rating = input.rating.trim();
  const tabelogRating = Number(rating);
  if (
    !/^\d(?:\.\d{1,2})?$/.test(rating) ||
    tabelogRating <= 3.3 ||
    tabelogRating > 5
  ) {
    return { error: "食べログ總評須為 3.31 至 5.00，最多兩位小數。" };
  }
  const place: PersonalPlace = {
    id: "personal-" + tabelogBranchId(reviewUrl),
    name,
    reviewUrl,
    tabelogRating,
    category: personalCategories.includes(input.category ?? "")
      ? input.category
      : "其他",
  };
  const lat = input.lat?.trim() ?? "",
    lng = input.lng?.trim() ?? "";
  if (lat || lng) {
    const decimal = /^[+-]?(?:\d+(?:\.\d+)?|\.\d+)$/;
    if (
      !decimal.test(lat) ||
      !decimal.test(lng) ||
      Math.abs(Number(lat)) > 90 ||
      Math.abs(Number(lng)) > 180
    ) {
      return {
        error:
          "請一齊填有效緯度（−90 至 90）同經度（−180 至 180），或者兩格都留空。",
      };
    }
    place.point = { lat: Number(lat), lng: Number(lng) };
  }
  return { place };
}

export function readPersonalPlaces(raw: string | null): {
  places: PersonalPlace[];
  damaged: boolean;
} {
  if (raw === null) return { places: [], damaged: false };
  try {
    const value = JSON.parse(raw);
    if (value?.version !== 1 || !Array.isArray(value.places)) throw Error();
    const entries = new Map<string, PersonalPlace>();
    let damaged = false;
    for (const row of value.places) {
      if (
        !row ||
        typeof row.name !== "string" ||
        typeof row.reviewUrl !== "string" ||
        typeof row.tabelogRating !== "number" ||
        (row.point != null &&
          (typeof row.point.lat !== "number" ||
            typeof row.point.lng !== "number"))
      ) {
        damaged = true;
        continue;
      }
      const { place } = makePersonalPlace({
        name: row.name,
        url: row.reviewUrl,
        rating: String(row.tabelogRating),
        category: row.category,
        lat: row.point?.lat.toString(),
        lng: row.point?.lng.toString(),
      });
      if (place && !entries.has(place.id)) entries.set(place.id, place);
      else damaged = true;
    }
    return { places: [...entries.values()], damaged };
  } catch {
    return { places: [], damaged: true };
  }
}

export type PersonalChange = { add: PersonalPlace } | { remove: string };

export function applyPersonalChanges(
  places: PersonalPlace[],
  changes: PersonalChange[],
): PersonalPlace[] {
  const byId = new Map(places.map((p) => [p.id, p]));
  for (const change of changes) {
    if ("remove" in change) byId.delete(change.remove);
    else if (!byId.has(change.add.id)) byId.set(change.add.id, change.add);
  }
  return [...byId.values()];
}
