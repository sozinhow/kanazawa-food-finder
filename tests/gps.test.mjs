import assert from "node:assert/strict";
import test from "node:test";
import { startGPSTracking } from "../src/gpsTracking.ts";
import { nearby } from "../src/model.ts";

class Page extends EventTarget {
  hidden = false;
  setHidden(hidden) {
    this.hidden = hidden;
    this.dispatchEvent(new Event("visibilitychange"));
  }
}

class BrowserGPS {
  subscriptions = [];
  cleared = [];
  watchPosition(success, error, options) {
    this.subscriptions.push({ success, error, options });
    return this.subscriptions.length - 1;
  }
  clearWatch(id) {
    this.cleared.push(id);
  }
  move(id, latitude, longitude, timestamp = 1) {
    this.subscriptions[id].success({
      coords: { latitude, longitude, accuracy: 7 },
      timestamp,
    });
  }
  error(id, code) {
    this.subscriptions[id].error({ code });
  }
}

function setup(t, gps = new BrowserGPS()) {
  const page = new Page();
  const states = [];
  const tracker = startGPSTracking(gps, page, (state) => states.push(state));
  t.after(() => tracker.dispose());
  return { gps, page, states, tracker, current: () => states.at(-1) };
}

test("one browser watch supplies successive walking fixes and changes the nearby list", (t) => {
  const { gps, current } = setup(t);
  assert.equal(current().pending, true);
  assert.equal(gps.subscriptions.length, 1);
  assert.equal(gps.subscriptions[0].options.enableHighAccuracy, true);
  const places = [
    { id: "north", lat: 36.147, lng: 137.25, category: "拉麵" },
    { id: "south", lat: 36.14, lng: 137.25, category: "拉麵" },
  ];
  const rows = () =>
    nearby(places, current().fix, 300, "全部", "距離", []).map((row) => row.id);
  gps.move(0, 36.14, 137.25, 1000);
  assert.deepEqual(current(), {
    fix: { lat: 36.14, lng: 137.25, accuracy: 7, timestamp: 1000 },
    pending: false,
    message: "",
  });
  assert.deepEqual(rows(), ["south"]);
  gps.move(0, 36.147, 137.25, 2000);
  assert.equal(current().fix.timestamp, 2000);
  assert.deepEqual(rows(), ["north"]);
  assert.equal(gps.subscriptions.length, 1);
});

test("choosing a demo cancels watch ID zero and ignores queued fixes/errors until live is requested", (t) => {
  const { gps, page, tracker, current, states } = setup(t);
  gps.move(0, 36.14, 137.25);
  tracker.useDemo();
  assert.deepEqual(gps.cleared, [0]);
  assert.deepEqual(current(), { fix: null, pending: false, message: "" });
  const count = states.length;
  gps.move(0, 36.15, 137.25);
  gps.error(0, 1);
  page.setHidden(true);
  page.setHidden(false);
  assert.equal(states.length, count);
  assert.equal(gps.subscriptions.length, 1);
  tracker.useLive();
  assert.equal(gps.subscriptions.length, 2);
  gps.move(1, 36.16, 137.25);
  gps.error(0, 3);
  assert.equal(current().fix.lat, 36.16);
  assert.equal(current().message, "");
});

test("permission denial clears the fix, stops the watch and permits explicit retry", (t) => {
  const { gps, tracker, current, states } = setup(t);
  gps.move(0, 36.14, 137.25);
  gps.error(0, 1);
  assert.deepEqual(gps.cleared, [0]);
  assert.equal(current().fix, null);
  assert.equal(current().pending, false);
  assert.match(current().message, /權限/);
  const count = states.length;
  gps.move(0, 36.15, 137.25);
  assert.equal(states.length, count);
  tracker.useLive();
  gps.move(1, 36.15, 137.25);
  assert.equal(current().fix.lat, 36.15);
  assert.equal(current().message, "");
});

test("backgrounding clears the current watch; foregrounding installs exactly one fresh watch", (t) => {
  const { gps, page, tracker, current, states } = setup(t);
  gps.move(0, 36.14, 137.25);
  page.setHidden(true);
  assert.deepEqual(gps.cleared, [0]);
  gps.move(0, 36.19, 137.25);
  assert.equal(current().fix.lat, 36.14);
  page.setHidden(false);
  assert.equal(gps.subscriptions.length, 2);
  gps.move(1, 36.145, 137.25);
  assert.equal(current().fix.lat, 36.145);
  tracker.dispose();
  const count = states.length;
  page.setHidden(true);
  page.setHidden(false);
  gps.move(1, 36.15, 137.25);
  assert.equal(states.length, count);
  assert.equal(gps.subscriptions.length, 2);
  assert.deepEqual(gps.cleared, [0, 1]);
});

test("temporary GPS errors retain the last good fix and recover on the same watch", (t) => {
  const { gps, current } = setup(t);
  gps.move(0, 36.14, 137.25);
  gps.error(0, 3);
  assert.equal(current().fix.lat, 36.14);
  assert.equal(current().pending, false);
  assert.match(current().message, /GPS/);
  gps.move(0, 36.145, 137.25);
  assert.equal(current().fix.lat, 36.145);
  assert.equal(current().message, "");
  assert.deepEqual(gps.cleared, []);
});

test("an initially hidden page waits for foreground, and an unavailable API keeps demo usable", () => {
  const gps = new BrowserGPS();
  const page = new Page();
  page.hidden = true;
  const first = startGPSTracking(gps, page, () => {});
  assert.equal(gps.subscriptions.length, 0);
  page.setHidden(false);
  assert.equal(gps.subscriptions.length, 1);
  first.dispose();
  let latest;
  const second = startGPSTracking(undefined, page, (state) => {
    latest = state;
  });
  assert.equal(latest.pending, false);
  assert.match(latest.message, /HTTPS/);
  second.useDemo();
  assert.deepEqual(latest, { fix: null, pending: false, message: "" });
  second.dispose();
});
