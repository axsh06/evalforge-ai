import Papa from "papaparse";
export const root = "/evalforge-ai";
export type Row = {
  id: string;
  input: string;
  expected: string;
  output: string;
  category: string;
  lang: string;
  model?: string;
  system?: string;
  tokens?: number;
  inputTokens?: number;
  cost?: number;
  ms?: number;
  ttft?: number;
  tps?: number;
  metrics?: Record<string, any>;
  judge?: { score: number; feedback: string };
  similarity?: number;
  case_sensitive?: boolean;
  accepted_answers?: string[];
  error?: string;
  seq?: number;
  schema?: any;
};
export type Run = {
  key?: string;
  name: string;
  model: string;
  rows: Row[];
  id?: string;
};
export const pct = (x: number) =>
  Number.isFinite(x) ? (x * 100).toFixed(1) + "%" : "—";
export function avg(values: number[]) {
  return values.length
    ? values.reduce((a, b) => a + b, 0) / values.length
    : NaN;
}
export function quantile(values: number[], p: number) {
  const a = values.slice().sort((a, b) => a - b),
    n = (a.length - 1) * p,
    j = Math.floor(n);
  return a[j] + (n - j) * (a[Math.ceil(n)] - a[j]);
}
export function stats(rows: Row[]) {
  const valid = rows.filter((r) => !r.error),
    ms = valid.map((r) => r.ms!).filter(Number.isFinite);
  return {
    score: avg(rows.map((r) => Number(!!r.metrics?.passed))),
    f1: avg(rows.map((r) => r.metrics?.f1 ?? 0)),
    passed: rows.filter((r) => r.metrics?.passed).length,
    p50: quantile(ms, 0.5),
    p95: quantile(ms, 0.95),
    tokens: rows.reduce(
      (n, r) => n + (r.tokens || 0) + (r.inputTokens || 0),
      0,
    ),
    cost: rows.every((r) => r.cost != null)
      ? rows.reduce((n, r) => n + r.cost!, 0)
      : null,
  };
}
export function score(r: Row) {
  const norm = (s: string) => {
    const x = s.trim().replace(/\s+/gu, " ");
    return r.case_sensitive ? x : x.toLowerCase();
  };
  const a = norm(r.output),
    refs = [r.expected, ...(r.accepted_answers || [])].map(norm);
  const words = (s: string) =>
    s.match(/[\p{L}\p{N}_]+|[^\p{L}\p{N}_\s]/gu)?.slice(0, 512) ?? [];
  const exact = !!a && refs.includes(a);
  let best = { precision: 0, recall: 0, f1: 0 };
  for (const ref of refs) {
    const x = words(a),
      y = words(ref),
      bag = new Map<string, number>();
    for (const w of y) bag.set(w, (bag.get(w) || 0) + 1);
    let hits = 0;
    for (const w of x)
      if (bag.get(w)) {
        hits++;
        bag.set(w, bag.get(w)! - 1);
      }
    const f1 = (2 * hits) / (x.length + y.length || 1);
    if (f1 > best.f1)
      best = { f1, precision: hits / x.length, recall: hits / y.length };
  }
  let passed = exact;
  if (r.schema) {
    try {
      const o = JSON.parse(r.output);
      passed =
        !!o &&
        Object.keys(o).length === 1 &&
        o.id === r.schema.properties.id.const;
    } catch {
      passed = false;
    }
  }
  return { ...best, exact, passed: passed && !r.error };
}
export function parse(text: string): Row[] {
  const s = text.trim();
  if (!s) throw Error("No data");
  let rows: any[];
  if (s.startsWith("[")) rows = JSON.parse(s);
  else if (s.startsWith("{")) rows = s.split(/\r?\n/).map((x) => JSON.parse(x));
  else {
    const csv = Papa.parse(s, { header: true, skipEmptyLines: true });
    if (csv.errors.length) throw Error(csv.errors[0].message);
    rows = csv.data;
  }
  if (!rows.length || rows.length > 2000) throw Error("1–2000 rows");
  const seen = new Set();
  return rows.map((v, i) => {
    if (!v || !v.input || v.expected == null)
      throw Error("Missing input or expected · " + (i + 1));
    const id = String(v.id ?? i + 1);
    if (seen.has(id)) throw Error("Duplicate ID " + id);
    seen.add(id);
    const r: Row = {
      id,
      input: String(v.input),
      expected: String(v.expected),
      category: String(v.category || "Custom"),
      lang: String(v.lang || "en"),
      output: String(v.output ?? ""),
      case_sensitive: String(v.case_sensitive) === "true",
    };
    if (Array.isArray(v.accepted_answers))
      r.accepted_answers = v.accepted_answers.map(String);
    if (v.schema?.properties?.id?.const !== undefined) r.schema = v.schema;
    if (v.ms != null && Number.isFinite(Number(v.ms))) r.ms = Number(v.ms);
    r.metrics = score(r);
    return r;
  });
}
export function download(name: string, text: string) {
  let a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([text], { type: "text/plain;charset=utf-8" }),
  );
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
export function exportCSV(rows: Row[]) {
  download(
    "evalforge.csv",
    Papa.unparse(
      rows.map(({ metrics, ...r }) => ({
        id: r.id,
        input: r.input,
        expected: r.expected,
        output: r.output,
        category: r.category,
        model: r.model,
        ms: r.ms,
        passed: metrics?.passed,
        f1: metrics?.f1,
      })),
      { escapeFormulae: true },
    ),
  );
}
export async function api(path: string, body?: any, method?: string) {
  const r = await fetch(path, {
    method: method || (body ? "POST" : "GET"),
    body: body ? JSON.stringify(body) : undefined,
    headers: { "content-type": "application/json" },
  });
  if (!r.ok) throw Error(r.status + " " + (await r.text()).slice(0, 150));
  return r.json();
}
export function paired(a: Row[], b: Row[]) {
  const pairs = a
    .map((x) => [
      x,
      b.find(
        (y) =>
          x.id === y.id && x.input === y.input && x.expected === y.expected,
      )!,
    ])
    .filter((p) => p[1]);
  const d = pairs.map(
    ([x, y]) => Number(y.metrics?.passed) - Number(x.metrics?.passed),
  );
  let seed = 4821;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  const samples = Array.from({ length: 1000 }, () =>
    avg(d.map(() => d[Math.floor(rnd() * d.length)])),
  );
  return {
    pairs,
    delta: avg(d),
    lo: quantile(samples, 0.025),
    hi: quantile(samples, 0.975),
    loss: d.filter((x) => x < 0).length,
    gain: d.filter((x) => x > 0).length,
  };
}
