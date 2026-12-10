// IQOS SCP protocol over WebHID. Mirrors the Go package; see README for the frame layout.

export const VENDOR_ID = 0x2759;
export const PRODUCT_ID = 0x0003;
export const REPORT_ID = 0x3f;
export const REPORT_SIZE = 63;

export const ADDR_DEVICE = 0xc0;
const FLAG_WRITE = 0x40;
const FLAG_ERROR = 0x20;
const FLAG_LONG = 0x10;

const REG_SERIAL = 0x03;
const REG_LOCK = 0x04;
const LOCKED = [0x02, 0xff, 0x00, 0x00];
const UNLOCKED = [0x00, 0x00, 0x00, 0x00];

export function crc8(data) {
  let c = 0;
  for (const b of data) {
    c ^= b;
    for (let i = 0; i < 8; i++) c = c & 0x80 ? ((c << 1) ^ 0x07) & 0xff : (c << 1) & 0xff;
  }
  return c;
}

export function crc16(data) {
  let c = 0;
  for (const b of data) {
    c ^= b << 8;
    for (let i = 0; i < 8; i++) c = c & 0x8000 ? ((c << 1) ^ 0x755b) & 0xffff : (c << 1) & 0xffff;
  }
  return c;
}

export function encode(addr, body) {
  if (body[0] & FLAG_LONG) {
    const c = crc16(body);
    return [addr, ...body, c & 0xff, c >> 8];
  }
  return [addr, ...body, crc8(body)];
}

export function decode(raw) {
  if (raw.length < 4) throw new Error("frame too short");
  const flags = raw[1];
  if (flags & FLAG_LONG) {
    const body = raw.slice(1, -2);
    const want = raw[raw.length - 2] | (raw[raw.length - 1] << 8);
    if (crc16(body) !== want) throw new Error("bad checksum");
    const n = raw[2];
    return { addr: raw[0], flags, cmd: 0, data: raw.slice(3, 3 + n), isError: !!(flags & FLAG_ERROR) };
  }
  if (crc8(raw.slice(1, -1)) !== raw[raw.length - 1]) throw new Error("bad checksum");
  return { addr: raw[0], flags, cmd: raw[2], data: raw.slice(3, -1), isError: !!(flags & FLAG_ERROR) };
}

export const requests = {
  serial: () => encode(ADDR_DEVICE, [0x00, REG_SERIAL]),
  lockState: () => encode(ADDR_DEVICE, [0x00, REG_LOCK]),
  setLock: (locked) => {
    const v = locked ? LOCKED : UNLOCKED;
    return encode(ADDR_DEVICE, [FLAG_WRITE | v.length, REG_LOCK, ...v]);
  },
  counters: () => encode(ADDR_DEVICE, [FLAG_LONG, 0x02, 0x01, 0x01]),
};

export function parseLock(r) {
  if (r.isError || r.cmd !== REG_LOCK || r.data.length !== 4) throw new Error(`unexpected lock reply ${hex(r.data)}`);
  return { locked: !r.data.every((b) => b === 0), raw: hex(r.data) };
}

export function parseCounters(r) {
  const d = r.data;
  if (r.isError || d.length < 2 || d[0] !== 1 || d[1] !== 1) throw new Error(`unexpected counters reply ${hex(d)}`);
  const raw = {};
  for (let i = 2; i + 8 <= d.length; i += 8) raw[d[i]] = d[i + 4] | (d[i + 5] << 8);
  return { sticks: raw[0], attempts: raw[1], events: raw[2], raw };
}

export function isWriteAck(r) {
  return !r.isError && (r.flags & FLAG_WRITE) !== 0 && r.cmd === REG_LOCK;
}

export const hex = (bytes) => Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join(" ");

// Client wraps an opened HIDDevice and serialises request/response pairs.
export class Client {
  constructor(device, { timeoutMs = 1500, log = () => {} } = {}) {
    this.device = device;
    this.timeoutMs = timeoutMs;
    this.log = log;
    this.queue = Promise.resolve();
    this.pending = null;
    this.onInput = (e) => {
      if (e.reportId !== REPORT_ID || !this.pending) return;
      const buf = new Uint8Array(e.data.buffer, e.data.byteOffset, e.data.byteLength);
      const frame = Array.from(buf.slice(1, 1 + buf[0]));
      this.log(`<- ${hex(frame)}`);
      const p = this.pending;
      this.pending = null;
      p.resolve(frame);
    };
    device.addEventListener("inputreport", this.onInput);
  }

  close() {
    this.device.removeEventListener("inputreport", this.onInput);
  }

  exchange(frame) {
    const run = async () => {
      const report = new Uint8Array(REPORT_SIZE);
      report[0] = frame.length;
      report.set(frame, 1);
      const reply = new Promise((resolve, reject) => {
        this.pending = { resolve };
        setTimeout(() => {
          if (this.pending) {
            this.pending = null;
            reject(new Error("device did not answer"));
          }
        }, this.timeoutMs);
      });
      this.log(`-> ${hex(frame)}`);
      await this.device.sendReport(REPORT_ID, report);
      return decode(await reply);
    };
    const p = this.queue.then(run, run);
    this.queue = p.catch(() => {});
    return p;
  }

  async serial() {
    const r = await this.exchange(requests.serial());
    return String.fromCharCode(...r.data);
  }

  async lockState() {
    return parseLock(await this.exchange(requests.lockState()));
  }

  async counters() {
    return parseCounters(await this.exchange(requests.counters()));
  }

  async setLock(locked) {
    const ack = await this.exchange(requests.setLock(locked));
    if (!isWriteAck(ack)) throw new Error(`lock write rejected: ${hex(ack.data)}`);
    const st = await this.lockState();
    if (st.locked !== locked) throw new Error(`lock register is ${st.raw} after write`);
    return st;
  }
}
