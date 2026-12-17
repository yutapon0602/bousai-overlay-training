/* Newly authored, synthetic-only lifecycle. No inputs from outside this page. */
const ids = Object.freeze(["A", "B", "C"]);
const validTime = n => Number.isSafeInteger(n) && n >= 0;
const row = (status, endsAt = null) => Object.freeze({status, endsAt});
const state = (seq, now, rows) => Object.freeze({seq, now, rows: Object.freeze(rows)});
const statuses = ["idle", "active", "cancelled", "expired"];

function init(now = 0) {
  if (!validTime(now)) throw RangeError("Invalid clock");
  return state(0, now, ids.map(() => row("idle")));
}

function advance(s, now) {
  if (!validTime(now) || now <= s.now) return s;
  return state(s.seq, now, s.rows.map(r =>
    r.status === "active" && now >= r.endsAt ? row("expired") : r
  ));
}

function reduce(s, e, now) {
  if (!validTime(now) || !e || Object.getPrototypeOf(e) !== Object.prototype) return s;
  const {id, seq, type, durationMs} = e;
  const i = ids.indexOf(id);
  if (i < 0 || !Number.isSafeInteger(seq) || seq <= s.seq || !["issue", "update", "cancel"].includes(type)) return s;
  const keys = type === "cancel" ? ["id", "seq", "type"] : ["id", "seq", "type", "durationMs"];
  if (Reflect.ownKeys(e).length !== keys.length || !keys.every(k => Object.hasOwn(e, k))) return s;

  const n = advance(s, now);
  const status = n.rows[i].status;
  let next;
  if (type === "cancel") {
    if (status === "cancelled") return s;
    next = row("cancelled");
  } else {
    const correctPhase = status === (type === "issue" ? "idle" : "active");
    const validDuration = Number.isSafeInteger(durationMs) && durationMs >= 1000 && durationMs <= 300000;
    if (!correctPhase || !validDuration || !validTime(n.now + durationMs)) return s;
    next = row("active", n.now + durationMs);
  }
  return state(seq, n.now, n.rows.map((old, j) => i === j ? next : old));
}

const copy = {
  ja: ["訓練映像・実際の警報ではありません", "架空シーン", "開始前", "表示中", "取消済み", "期限終了"],
  en: ["DRILL FOOTAGE • NOT A REAL WARNING", "Fictional scene", "Not started", "On screen", "Cancelled", "Expired"]
};

function view(s, now, lang = "ja") {
  const t = lang === "en" ? copy.en : copy.ja;
  const current = advance(s, now);
  return {
    banner: t[0],
    rows: current.rows.map((r, i) => ({
      id: ids[i],
      label: t[1] + " " + ids[i],
      status: r.status,
      statusLabel: t[2 + statuses.indexOf(r.status)],
      remainingSeconds: r.status === "active" ? Math.ceil((r.endsAt - current.now) / 1000) : null
    }))
  };
}

const Demo = Object.freeze({init, advance, reduce, view});
export { Demo };
