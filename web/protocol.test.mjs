// Run: node --test web/  — vectors captured from a real ILUMA i ONE, same as iqos_test.go.
import { test } from "node:test";
import assert from "node:assert/strict";
import { decode, encode, hex, isWriteAck, parseCounters, parseLock, requests } from "./protocol.js";

const h = (s) => s.split(" ").map((x) => parseInt(x, 16));

test("requests match captured frames", () => {
  assert.equal(hex(requests.lockState()), "c0 00 04 1c");
  assert.equal(hex(requests.serial()), "c0 00 03 09");
  assert.equal(hex(requests.setLock(true)), "c0 44 04 02 ff 00 00 5a");
  assert.equal(hex(requests.setLock(false)), "c0 44 04 00 00 00 00 5d");
  assert.equal(hex(requests.counters()), "c0 10 02 01 01 75 d6");
  assert.equal(hex(encode(0xc0, [0x10, 0x02, 0x00, 0x04])), "c0 10 02 00 04 38 ef");
});

test("lock register replies", () => {
  assert.deepEqual(parseLock(decode(h("c0 84 04 00 00 00 00 c7"))), { locked: false, raw: "00 00 00 00" });
  assert.deepEqual(parseLock(decode(h("c0 84 04 02 ff 00 00 c0"))), { locked: true, raw: "02 ff 00 00" });
  assert.ok(isWriteAck(decode(h("c0 c0 04 f1"))));
});

test("counters reply", () => {
  const c = parseCounters(
    decode(h("c0 90 22 01 01 00 00 00 00 80 00 00 8f 01 00 00 00 2c 00 00 1e 02 00 00 00 8a 00 00 18 03 00 00 00 04 00 00 19 15 6f")),
  );
  assert.equal(c.sticks, 128);
  assert.equal(c.attempts, 44);
  assert.equal(c.events, 138);
});

test("corrupted frame is rejected", () => {
  const raw = h("c0 84 04 00 00 00 00 c7");
  raw[4] ^= 1;
  assert.throws(() => decode(raw), /checksum/);
});

test("error reply is flagged", () => {
  assert.equal(decode(h("08 a4 04 02 00 00 00 d0")).isError, true);
});
