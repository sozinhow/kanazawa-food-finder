import assert from "node:assert/strict";
import test from "node:test";
import { mapsLink, metres, nearby, opening, radii } from "../src/model.ts";

const origin = { lat: 36.14, lng: 137.25 };

function restaurant(id, latitudeOffset, category, priority) {
  return {
    id,
    name: id,
    ja: "試験店",
    city: "高山",
    category,
    priority,
    lat: origin.lat + latitudeOffset,
    lng: origin.lng,
    specialties: [],
    note: "",
    price: null,
    hours: null,
    hoursNote: null,
    sources: [],
  };
}

const close = restaurant("close", 0.001, "拉麵", 1); // 111 m
const recommended = restaurant("pick", 0.002, "牛肉", 3); // 222 m
const middle = restaurant("middle", 0.003, "拉麵", 2); // 334 m
const saved = restaurant("saved", 0.004, "拉麵", 1); // 445 m
const outer = restaurant("outer", 0.012, "牛肉", 3); // 1.33 km
const places = [outer, middle, saved, recommended, close];
const ids = (hits) => hits.map((hit) => hit.id);

function week(days) {
  return Object.fromEntries(
    Array.from({ length: 7 }, (_, i) => [i, days[i] ?? []]),
  );
}

test("Haversine measures metres, uses longitude at local latitude, and is symmetric", () => {
  const a = { lat: 60, lng: 10 };
  const b = { lat: 60, lng: 11 };
  assert.equal(metres(a, a), 0);
  assert.ok(Math.abs(metres(a, b) - 55_597) < 5);
  assert.ok(Math.abs(metres(a, b) - metres(b, a)) < 0.000001);
  assert.ok(
    Math.abs(metres({ lat: 0, lng: 0 }, { lat: 1, lng: 0 }) - 111_195) < 1,
  );
});

test("all four radii return the corresponding restaurants, closest first", () => {
  assert.deepEqual(radii, [300, 500, 1000, 2000]);
  assert.deepEqual(
    radii.map((radius) =>
      ids(nearby(places, origin, radius, "全部", "距離", [saved.id])),
    ),
    [
      ["close", "pick"],
      ["close", "pick", "middle", "saved"],
      ["close", "pick", "middle", "saved"],
      ["close", "pick", "middle", "saved", "outer"],
    ],
  );
});

test("moving the search centre recalculates membership and includes the exact radius", () => {
  assert.deepEqual(ids(nearby(places, outer, 300, "全部", "距離", [])), [
    "outer",
  ]);
  const distance = metres(origin, close);
  assert.deepEqual(ids(nearby([close], origin, distance, "全部", "距離", [])), [
    "close",
  ]);
  assert.deepEqual(
    nearby([close], origin, distance - 0.01, "全部", "距離", []),
    [],
  );
});

test("recommendations prioritize nearby saved places, then editorial priority, then distance", () => {
  assert.deepEqual(
    ids(nearby(places, origin, 500, "全部", "推薦", ["saved", "outer"])),
    ["saved", "pick", "middle", "close"],
  );
  assert.deepEqual(ids(nearby(places, origin, 2000, "牛肉", "推薦", [])), [
    "pick",
    "outer",
  ]);
});

test("category filtering and the saved library respect distinct radius rules", () => {
  assert.deepEqual(ids(nearby(places, origin, 500, "拉麵", "距離", [])), [
    "close",
    "middle",
    "saved",
  ]);
  assert.deepEqual(nearby(places, origin, 500, "甜品", "推薦", []), []);
  assert.deepEqual(
    ids(nearby(places, origin, 300, "全部", "距離", ["outer", "saved"], true)),
    ["saved", "outer"],
  );
  assert.deepEqual(
    ids(nearby(places, origin, 300, "牛肉", "距離", ["outer", "saved"], true)),
    ["outer"],
  );
  assert.deepEqual(nearby(places, origin, 300, "全部", "推薦", [], true), []);
});

test("Tokyo midnight changes the scheduled weekday while UTC is still Sunday", () => {
  const hours = week({ 1: [["00:00", "01:00"]] });
  assert.equal(opening(hours, new Date("2026-12-06T14:59:00Z")), "closed");
  assert.equal(opening(hours, new Date("2026-12-06T15:00:00Z")), "open");
  assert.equal(opening(hours, new Date("2026-12-06T16:00:00Z")), "closed");
});

test("a split service closes for the lunch break and at the end of dinner", () => {
  const hours = week({
    1: [
      ["11:00", "14:30"],
      ["17:00", "21:00"],
    ],
  });
  for (const [time, status] of [
    ["10:59", "closed"],
    ["11:00", "open"],
    ["14:29", "open"],
    ["14:30", "closed"],
    ["16:59", "closed"],
    ["17:00", "open"],
    ["21:00", "closed"],
  ]) {
    assert.equal(
      opening(hours, new Date("2026-12-07T" + time + ":00+09:00")),
      status,
      time,
    );
  }
});

test("Saturday overnight service continues into Sunday until its stated closing time", () => {
  const hours = week({ 6: [["21:00", "02:00"]] });
  assert.equal(opening(hours, new Date("2026-12-05T21:00:00+09:00")), "open");
  assert.equal(opening(hours, new Date("2026-12-06T01:59:00+09:00")), "open");
  assert.equal(opening(hours, new Date("2026-12-06T02:00:00+09:00")), "closed");
});

test("missing hours show unknown while a documented day off shows closed", () => {
  const now = new Date("2026-12-07T12:00:00+09:00");
  assert.equal(opening(null, now), "unknown");
  assert.equal(opening({}, now), "unknown");
  assert.equal(opening(week({}), now), "closed");
});

test("directions use exact venue coordinates and walking mode without sending an origin", () => {
  const url = new URL(mapsLink(recommended));
  assert.equal(url.origin, "https://www.google.com");
  assert.equal(url.pathname, "/maps/dir/");
  assert.equal(url.searchParams.get("api"), "1");
  assert.equal(url.searchParams.get("travelmode"), "walking");
  assert.deepEqual(url.searchParams.get("destination").split(",").map(Number), [
    recommended.lat,
    recommended.lng,
  ]);
  assert.equal(url.searchParams.has("origin"), false);
});
