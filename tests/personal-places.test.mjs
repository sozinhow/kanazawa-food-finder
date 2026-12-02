import assert from "node:assert/strict";
import test from "node:test";
import {
  applyPersonalChanges,
  canonicalTabelogUrl,
  findKnownPlaces,
  makePersonalPlace,
  readPersonalPlaces,
  tabelogBranchId,
} from "../src/personalPlaces.ts";

const canonical = "https://tabelog.com/toyama/A1601/A160101/16000030/";
const localized =
  "https://s.tabelog.com/tw/toyama/A1601/A160101/16000030/dtlrvwlst/?ref=mobile#reviews";
const input = { name: " 西町大喜 ", url: localized, rating: "3.60" };

test("canonicalization shares a branch identity across languages and Tabelog's branch tabs", () => {
  assert.equal(canonicalTabelogUrl(localized), canonical);
  assert.equal(tabelogBranchId(canonical + "dtlphotolst/"), "16000030");
  assert.equal(
    tabelogBranchId("https://tabelog.com/hokkaido/A0101/A010105/1058675/"),
    "1058675",
  );
  for (const bad of [
    canonical.replace("https:", "http:"),
    canonical.replace("tabelog.com", "tabelog.com.example"),
    canonical.replace("tabelog.com", "other@tabelog.com"),
    canonical.replace("tabelog.com", "tabelog.com:8080"),
    canonical.replace("16000030", "ranking"),
    canonical.replace("A160101", "A170101"),
    canonical.replace("toyama", "unknown"),
    canonical.replace("toyama", "ishikawa"),
    canonical + "other/",
    "https://tabelog.com/toyama/",
  ])
    assert.equal(canonicalTabelogUrl(bad), undefined, bad);
});

test("catalog searches recognize Japanese, display names and localized branch URLs", () => {
  const p = {
    id: "catalog",
    name: "黑拉麵",
    ja: "西町大喜 西町本店",
    reviewUrl: canonical + "dtlrvwlst/",
  };
  assert.deepEqual(findKnownPlaces([p], "西町大喜　西町"), [p]);
  assert.deepEqual(findKnownPlaces([p], "黑拉麵"), [p]);
  assert.deepEqual(findKnownPlaces([p], localized), [p]);
  assert.deepEqual(findKnownPlaces([p], ""), []);
  assert.deepEqual(findKnownPlaces([p], "咖喱"), []);
});

test("manual ratings must strictly exceed 3.30 with no more than two decimals", () => {
  for (const invalid of [
    "3.30",
    "3.3",
    "3.301",
    "3.310",
    "3.3001",
    "5.01",
    "",
    "NaN",
    "3,51",
    "3e1",
  ]) {
    assert.ok(makePersonalPlace({ ...input, rating: invalid }).error, invalid);
  }
  for (const rating of ["3.31", "4", "5.00"]) {
    assert.equal(
      makePersonalPlace({ ...input, rating }).place.tabelogRating,
      Number(rating),
    );
  }
  assert.ok(makePersonalPlace({ ...input, name: " " }).error);
  assert.ok(makePersonalPlace({ ...input, name: "a".repeat(121) }).error);
  const p = makePersonalPlace(input).place;
  assert.equal(p.name, "西町大喜");
  assert.equal(p.id, "personal-16000030");
  assert.equal(p.reviewUrl, canonical);
  assert.equal(p.category, "其他");
  assert.equal(p.point, undefined);
});

test("optional coordinates accept valid zero and negative values only as a pair", () => {
  for (const [lat, lng] of [
    ["90", ""],
    ["", "0"],
    ["91", "1"],
    ["20", "-181"],
    ["Infinity", "1"],
    ["0x10", "0"],
  ]) {
    assert.ok(makePersonalPlace({ ...input, lat, lng }).error);
  }
  const p = makePersonalPlace({
    ...input,
    lat: "0",
    lng: "-180",
    category: "拉麵",
  }).place;
  assert.deepEqual(p.point, { lat: 0, lng: -180 });
  assert.equal(p.category, "拉麵");
});

test("versioned storage recovers valid items from broken rows without admitting unqualified entries", () => {
  const p = makePersonalPlace(input).place;
  assert.deepEqual(readPersonalPlaces(null), { places: [], damaged: false });
  assert.deepEqual(readPersonalPlaces("{"), { places: [], damaged: true });
  assert.deepEqual(readPersonalPlaces('{"version":2,"places":[]}'), {
    places: [],
    damaged: true,
  });
  const saved = JSON.stringify({
    version: 1,
    places: [
      null,
      p,
      { ...p, reviewUrl: localized },
      { ...p, tabelogRating: 3.3 },
      { ...p, point: { lat: "36", lng: 137 } },
    ],
  });
  assert.deepEqual(readPersonalPlaces(saved), { places: [p], damaged: true });
  assert.deepEqual(
    readPersonalPlaces(JSON.stringify({ version: 1, places: [p] })),
    { places: [p], damaged: false },
  );
});

test("retries and duplicate adds are idempotent and removal is stable", () => {
  const p = makePersonalPlace(input).place;
  const q = makePersonalPlace({
    ...input,
    url: canonical.replace("16000030", "16000038"),
    name: "白えび亭",
  }).place;
  const actions = [{ add: p }, { add: p }, { remove: q.id }];
  assert.deepEqual(applyPersonalChanges([q], actions), [p]);
  assert.deepEqual(applyPersonalChanges([p], actions), [p]);
  assert.deepEqual(applyPersonalChanges([q, p], [{ remove: p.id }]), [q]);
});
