import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { nearby, regions } from "../src/model.ts";
import { foodStops } from "../src/stops.ts";

const restaurants = JSON.parse(
  readFileSync(new URL("../src/restaurants.json", import.meta.url), "utf8"),
);
const at = (stop, radius) =>
  nearby(restaurants, stop, radius, "全部", "距離", []);

test("every preview stop shows a local Tabelog branch within the default radius", () => {
  assert.deepEqual(
    new Set(foodStops.map((s) => s.city)),
    new Set(Object.keys(regions)),
  );
  for (const stop of foodStops) {
    const nearest = at(stop, 500)[0];
    assert.ok(nearest, stop.label + " has no nearby restaurants");
    assert.equal(nearest.city, stop.city, stop.label);
    assert.equal(new URL(nearest.reviewUrl).hostname, "tabelog.com");
  }
});

test("Takaoka Station and the Amaharashi coast have distinct walking-distance selections", () => {
  const station = foodStops.find((s) => s.label === "高岡站");
  const coast = foodStops.find((s) => s.label.includes("雨晴海岸"));
  const stationHits = at(station, 500);
  const coastHits = at(coast, 500);
  assert.ok(stationHits.some((r) => r.ja.includes("今庄")));
  assert.ok(coastHits.some((r) => r.name.includes("ISOMI")));
  assert.ok(
    coastHits.every((r) => !stationHits.some((other) => other.id === r.id)),
  );
});
