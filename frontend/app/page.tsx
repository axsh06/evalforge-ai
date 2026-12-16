"use client";
import { useEffect, useState, useRef, useMemo } from "react";
import {
  LayoutDashboard,
  FlaskConical,
  Database,
  GitCompare,
  Terminal,
  BookOpen,
  Workflow,
  Sun,
  Moon,
  Plus,
  Download,
  Upload,
  ArrowUpRight,
  Activity,
  Clock3,
  Layers3,
  CheckCheck,
  ChevronRight,
  Menu,
  X,
  Play,
  Check,
  Search,
  ShieldCheck,
  UserRound,
  Columns2,
  ArrowLeft,
  Trash,
  FileJson,
  BarChart3,
  Settings2,
  Globe2,
} from "lucide-react";
import {
  api,
  root,
  avg,
  stats,
  Row,
  Run,
  pct,
  parse,
  download,
  exportCSV,
  paired,
  score,
} from "./engine";
const colors = ["#43dab0", "#9396fa", "#efad63", "#58b7f4", "#f28aa6"];
const ids = [
  "dashboard",
  "experiments",
  "compare",
  "datasets",
  "playground",
  "review",
  "rag",
  "agents",
  "settings",
];
const icons = [
  LayoutDashboard,
  FlaskConical,
  GitCompare,
  Database,
  Terminal,
  UserRound,
  BookOpen,
  Workflow,
  Settings2,
];
const words = [
  [
    "Overview",
    "Experiments",
    "Compare",
    "Datasets",
    "Playground",
    "Human review",
    "Atlas RAG",
    "Nexus Agent",
    "Settings",
  ],
  [
    "Обзор",
    "Эксперименты",
    "Сравнение",
    "Датасеты",
    "Промпты",
    "Ручная оценка",
    "Atlas RAG",
    "Nexus Agent",
    "Настройки",
  ],
  [
    "Шолу",
    "Тәжірибелер",
    "Салыстыру",
    "Деректер",
    "Промпттар",
    "Қолмен бағалау",
    "Atlas RAG",
    "Nexus Agent",
    "Баптаулар",
  ],
];
const storage = "evalforge-v1";
const direct = "Return only the short answer. No explanation.";
function ms(v: number) {
  return isFinite(v) ? Math.round(v) + " ms" : "—";
}
function Brand() {
  return (
    <div className="brand">
      <svg viewBox="0 0 34 34" width="32">
        <path
          fill="currentColor"
          d="M2 3h31l-5 7H2zm0 11h23l-5 7H2zm0 11h15l-5 7H2z"
        />
      </svg>
      EvalForge
    </div>
  );
}
function Kpi({ icon: Icon, label, value, note }: any) {
  return (
    <div className="panel kpi">
      <div className="line">
        <Icon size={17} />
        {label}
      </div>
      <strong>{value}</strong>
      <small>{note}</small>
    </div>
  );
}
function Spark({ rows }: { rows: Row[] }) {
  const [tip, H] = useState(-1);
  const a = rows.filter((r) => r.ms != null && !r.error).slice(0, 200);
  if (!a.length) return <p>—</p>;
  const width = 560,
    h = 170,
    max = Math.max(...a.map((r) => r.ms!), 1);
  const x = (i: number) => 44 + (i * 500) / Math.max(1, a.length - 1),
    y = (v: number) => h - (146 * v) / max;
  const pts = a.map((r, i) => x(i) + "," + y(r.ms!)).join(" ");
  return (
    <div className="spark">
      <svg
        viewBox="0 0 560 205"
        onMouseLeave={() => H(-1)}
        onMouseMove={(e) => {
          const b = e.currentTarget.getBoundingClientRect();
          H(
            Math.max(
              0,
              Math.min(
                a.length - 1,
                Math.round(
                  ((((e.clientX - b.left) / b.width) * 560 - 44) *
                    (a.length - 1)) /
                    500,
                ),
              ),
            ),
          );
        }}
      >
        <defs>
          <linearGradient id="mint" x1="0" x2="0" y1="0" y2="1">
            <stop stopColor="var(--accent)" stopOpacity=".32" />
            <stop offset="1" stopColor="var(--accent)" stopOpacity=".01" />
          </linearGradient>
        </defs>
        {[0, 0.25, 0.5, 0.75, 1].map((n) => (
          <g key={n}>
            <text x="0" y={y(n * max) + 4}>
              {Math.round(n * max)}
            </text>
            <line x1="44" x2="544" y1={y(n * max)} y2={y(n * max)} />
          </g>
        ))}
        <polygon
          fill="url(#mint)"
          points={"44,170 " + pts + " " + x(a.length - 1) + ",170"}
        />
        <polyline
          points={pts}
          fill="none"
          stroke="var(--accent)"
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
        {a.map((r, i) => (
          <g key={i}>
            {(i % Math.ceil(a.length / 6) === 0 || i === a.length - 1) && (
              <text x={x(i)} y="197" textAnchor="middle">
                {i + 1}
              </text>
            )}
            {(tip === i || a.length === 1 || r.ms === max) && (
              <circle cx={x(i)} cy={y(r.ms!)} r="4.5" fill="var(--accent)" />
            )}
          </g>
        ))}
      </svg>
      {a[tip] && (
        <small className="tooltip">
          {a[tip].id} · {ms(a[tip].ms!)}
        </small>
      )}
    </div>
  );
}
export default function Page() {
  const [data, B] = useState<any>(),
    [runs, H] = useState<Run[]>([]),
    [idx, I] = useState(1),
    [page, V] = useState("dashboard"),
    [theme, D] = useState("dark"),
    [lang, L] = useState(0),
    [nav, N] = useState(false),
    [server, S] = useState(false),
    [user, U] = useState(""),
    [signup, G] = useState(true),
    [models, O] = useState<string[]>([]),
    [history, J] = useState<any[]>([]),
    [samples, F] = useState<Row[]>([]),
    [upload, W] = useState<Row[]>([]),
    [label, K] = useState("Custom run"),
    [prompt, P] = useState(direct),
    [model, M] = useState("qwen2.5:3b"),
    [judge, Y] = useState(false),
    [semantic, E] = useState(false),
    [limit, C] = useState(4),
    [query, Q] = useState(""),
    [error, Err] = useState(""),
    [busy, Z] = useState(""),
    [filter, A] = useState("All"),
    [other, R] = useState(2),
    [row, T] = useState<Row>(),
    [reviews, setReviews] = useState<Record<string, string>>({}),
    [threshold, setMin] = useState(70),
    [maxTime, setTime] = useState(1000),
    [rid, SetId] = useState(""),
    [versions, Versions] = useState<any[]>([]),
    [kit, Kit] = useState("Smoke"),
    [play, setPlay] = useState("What is the capital of Japan?"),
    [exact, Exact] = useState("Tokyo"),
    [custom, Custom] = useState(""),
    [pos, Pos] = useState(0);
  const worker = useRef<Worker | null>(null),
    watch = useRef<EventSource | null>(null);
  const tr = (a: string, b: string, c: string) => [a, b, c][lang];
  const fail = (e: any) => Err(e.message || String(e));
  const run = runs[idx],
    rows = run?.rows || [],
    all = useMemo(() => runs.map((r) => stats(r.rows)), [runs]),
    st = all[idx];
  const cats = useMemo(
    () => Array.from(new Set(rows.map((r) => r.category))),
    [rows],
  );
  const group = useMemo(
    () =>
      rows.filter(
        (r) =>
          (filter === "All" ||
            (filter === "Failed"
              ? !r.metrics?.passed
              : r.category === filter)) &&
          [r.input, r.output, r.id]
            .join(" ")
            .toLowerCase()
            .includes(query.toLowerCase()),
      ),
    [rows, filter, query],
  );
  const pair = useMemo(
    () => paired(rows, runs[other]?.rows || []),
    [runs, idx, other],
  );
  const source =
    kit === "Import"
      ? upload
      : kit === "Smoke"
        ? data?.runs[0].rows || []
        : samples.filter((r) => kit === "Full" || r.category === kit);
  const intro = tr("New experiment", "Новый эксперимент", "Жаңа тәжірибе");
  function go(p: string) {
    V(p);
    N(false);
    Q("");
    A("All");
    Pos(0);
    T(undefined);
    Err("");
    window.scrollTo(0, 0);
  }
  function select(i: number) {
    I(i);
    A("All");
    Pos(0);
    Q("");
    if (i === other) R(i === 0 ? 1 : 0);
  }
  async function session() {
    try {
      const u = await api("/api/v1/me");
      U(u.login);
      const m = await api("/api/v1/models");
      O(m.local);
      if (m.local.length) M(m.local[0]);
      J(await api("/api/v1/experiments"));
      Versions(await api("/api/v1/datasets"));
    } catch (e: any) {
      if (!e.message.includes("401")) fail(e);
    }
  }
  useEffect(() => {
    const hosted =
      location.hostname.endsWith(".github.io") ||
      location.search.includes("demo=1");
    S(!hosted);
    if (!hosted) session();
    L(Number(localStorage.efLang || 0));
    D(localStorage.efTheme || "dark");
    Promise.all([
      fetch(root + "/bench.json").then((r) => r.json()),
      fetch(root + "/suite.jsonl").then((r) => r.text()),
    ])
      .then(([d, txt]) => {
        const saved = JSON.parse(localStorage.getItem(storage) || "{}");
        H([...d.runs, ...(saved.runs || [])]);
        setReviews(saved.reviews || {});
        F(
          txt
            .trim()
            .split("\n")
            .map((x: string) => JSON.parse(x)),
        );
        B(d);
      })
      .catch(fail);
    return () => {
      worker.current?.terminate();
      watch.current?.close();
    };
  }, []);
  useEffect(() => {
    if (data)
      try {
        localStorage.setItem(
          storage,
          JSON.stringify({ runs: runs.slice(3).filter((x) => !x.id), reviews }),
        );
      } catch {
        Err("Browser storage full. Export results before leaving.");
      }
  }, [data, runs, reviews]);
  function save(items: Run[]) {
    H((prev) => [
      ...prev,
      ...items.map((x) => ({ ...x, key: crypto.randomUUID() })),
    ]);
    select(runs.length);
    go("experiments");
  }
  async function load(id: string) {
    const d = await api("/api/v1/runs/" + id + "/results");
    const entries = d.config.models
      .map((model: string) => ({
        id,
        model,
        name: d.config.name + " · " + model,
        rows: d.rows.filter((r: Row) => r.model === model),
      }))
      .filter((x: Run) => x.rows.length);
    if (entries.length) {
      save(entries);
      setReviews((old) => ({
        ...old,
        ...Object.fromEntries(
          d.reviews.map((x: any) => [id + ":" + x.seq, x.decision]),
        ),
      }));
    } else Err("No completed rows");
  }
  function poll(id: string) {
    SetId(id);
    Z("Queued");
    watch.current?.close();
    const es = (watch.current = new EventSource(
      "/api/v1/runs/" + id + "/events",
    ));
    es.onmessage = async (e) => {
      const d = JSON.parse(e.data);
      Z(d.completed + " · " + d.status);
      if (d.status !== "running") {
        es.close();
        Z("");
        SetId("");
        await session();
        if (d.status === "done") load(id).catch(fail);
      }
    };
    es.onerror = () => {
      es.close();
      Z("");
      Err("Connection interrupted. Reopen from experiment history.");
    };
  }
  async function launch(single = false) {
    Err("");
    const cases = single
      ? [
          {
            id: "play-1",
            input: play,
            expected: exact,
            lang: ["en", "ru", "kk"][lang],
            category: "Playground",
          },
        ]
      : source.slice(0, limit);
    if (!cases.length) return Err("Select a dataset first");
    if (server) {
      if (!user) {
        go("settings");
        return;
      }
      try {
        const res = await api("/api/v1/experiments", {
          name: label,
          cases,
          models: model === "all" ? models : [model],
          prompt,
          semantic,
          judge: judge ? "qwen2.5:3b" : null,
          max_calls: 4000,
        });
        poll(res.id);
      } catch (e) {
        fail(e);
      }
    } else {
      Z("Qwen · …");
      const w = (worker.current = new Worker(root + "/infer.js", {
        type: "module",
      }));
      const stop = () => {
        Z("");
        w.terminate();
        worker.current = null;
      };
      w.onerror = () => {
        stop();
        Err("Browser inference unavailable");
      };
      w.onmessage = (e) => {
        const d = e.data;
        if (d.progress) {
          Z(d.progress);
          return;
        }
        stop();
        if (d.error) Err(d.error);
        else
          save([
            {
              name: label,
              model: "Qwen 0.5B · WASM",
              rows: d.rows.map((x: Row) => ({ ...x, metrics: score(x) })),
            },
          ]);
      };
      w.postMessage({
        cases: cases.map((r: any) => ({
          id: r.id,
          input: r.input,
          expected: r.expected,
          lang: r.lang,
          category: r.category,
          case_sensitive: r.case_sensitive,
          schema: r.schema,
          accepted_answers: r.accepted_answers,
        })),
        prompt,
      });
    }
  }
  async function cancel() {
    if (rid) await api("/api/v1/runs/" + rid + "/cancel", {});
    else {
      worker.current?.terminate();
      Z("");
    }
  }
  async function importFile(f: File) {
    if (!f) return;
    try {
      if (f.size > 3000000) throw Error("Max 3 MB");
      const a = parse(await f.text());
      W(a);
      Kit("Import");
      K(f.name);
      C(Math.min(4, a.length));
      Err("");
    } catch (e) {
      fail(e);
    }
  }
  const pick = (val: number, on: (n: number) => void) => (
    <select
      aria-label="Experiment"
      value={val}
      onChange={(e) => on(+e.target.value)}
    >
      {runs.map((r, i) => (
        <option key={i} value={i}>
          {r.name}
        </option>
      ))}
    </select>
  );
  const [blind, Blind] = useState(false);
  const [swap, Swap] = useState(false);
  const [revealed, Reveal] = useState(false);
  const [trial, Trial] = useState(0);
  const left = data?.runs[0].rows[trial],
    right = data?.runs[1].rows[trial];
  const sides = swap ? [right, left] : [left, right];
  const trialKey = "blind:" + left?.id;
  function nextTrial() {
    Swap(Math.random() < 0.5);
    Reveal(false);
    Trial((trial + 1) % 48);
  }
  const reviewKey = (r: Row) =>
    run.id ? run.id + ":" + r.seq : (run.key || run.name) + ":" + r.id;
  async function vote(r: Row, decision: string) {
    if (run.id)
      await api("/api/v1/runs/" + run.id + "/review", { seq: r.seq, decision });
    setReviews({ ...reviews, [reviewKey(r)]: decision });
  }
  if (!data || !run)
    return (
      <div className="loading">
        <Brand />
        {error || "Loading…"}
      </div>
    );
  const p = ids.indexOf(page),
    labelPage = p >= 0 ? words[lang][p] : intro;
  const name = (r: Run, i: number) => (
    <span className="tag">
      <b style={{ background: colors[i % 5] }} />
      {r.name}
    </span>
  );
  const categories = [...new Set(samples.map((x) => x.category))];
  const board = (
    <div className="panel board">
      <div className="heading">
        <h3>{tr("Run leaderboard", "Рейтинг запусков", "Нәтижелер")}</h3>
        <button onClick={() => go("compare")}>
          {words[lang][2]} <ArrowUpRight size={15} />
        </button>
      </div>
      <div className="scroll">
        <table>
          <thead>
            <tr>
              {[
                "#",
                tr("Model / prompt", "Модель / промпт", "Модель / промпт"),
                tr("Pass rate", "Успех", "Өту үлесі"),
                "F1",
                "P50",
                "P95",
                tr("Tokens", "Токены", "Токендер"),
                "",
              ].map((k) => (
                <th key={k}>{k}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {runs
              .map((r, i) => ({ r, i, ...all[i] }))
              .sort((a, b) => b.score - a.score)
              .map(({ r, i, score, f1, p50, p95, tokens }, j) => (
                <tr
                  key={i}
                  onClick={() => {
                    select(i);
                    go("experiments");
                  }}
                >
                  <td>{String(j + 1).padStart(2, "0")}</td>
                  <td>{name(r, i)}</td>
                  <td>
                    <div className="tag">
                      <div className="track">
                        <div
                          style={{
                            width: pct(score),
                            background: colors[i % 5],
                          }}
                        />
                      </div>
                      {pct(score)}
                    </div>
                  </td>
                  <td>{f1.toFixed(3)}</td>
                  <td>{ms(p50)}</td>
                  <td>{ms(p95)}</td>
                  <td>{tokens || "—"}</td>
                  <td>
                    <ChevronRight size={15} />
                  </td>
                </tr>
              ))}
          </tbody>
        </table>
      </div>
    </div>
  );
  const grid = (
    <div className="panel">
      <div className="heading">
        <h3>
          {tr("Case results", "Результаты", "Нәтижелер")} · {group.length}
        </h3>
        <input
          placeholder={tr("Search cases", "Поиск", "Іздеу")}
          value={query}
          onChange={(e) => Q(e.target.value)}
        />
        <select value={filter} onChange={(e) => A(e.target.value)}>
          {["All", "Failed", ...cats].map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
      </div>
      <div className="scroll">
        <table>
          <thead>
            <tr>
              {[
                "ID",
                "Input",
                "Expected",
                "Output",
                "F1",
                "Status",
                "Latency",
              ].map((x) => (
                <th key={x}>{x}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {group.map((r) => (
              <tr key={r.id} onClick={() => T(r)}>
                <td>{r.id}</td>
                <td>{r.input}</td>
                <td>{r.expected}</td>
                <td>{r.error || r.output}</td>
                <td>{r.metrics?.f1?.toFixed(2)}</td>
                <td>
                  <span className={r.metrics?.passed ? "pass" : "miss"}>
                    {r.metrics?.passed ? "Pass" : "Fail"}
                  </span>
                </td>
                <td>{ms(r.ms!)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
  const inputs = (
    <>
      <label>
        {tr("Run name", "Название", "Атауы")}
        <input value={label} onChange={(e) => K(e.target.value)} />
      </label>
      <label>
        {tr("System prompt", "Системный промпт", "Жүйелік промпт")}
        <textarea rows={3} value={prompt} onChange={(e) => P(e.target.value)} />
      </label>
      {server ? (
        <>
          <label>
            Ollama
            <select value={model} onChange={(e) => M(e.target.value)}>
              {[...models, "all"].map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </label>
          <label>
            <input
              type="checkbox"
              checked={judge}
              onChange={(e) => Y(e.target.checked)}
            />{" "}
            LLM judge · Qwen 3B
          </label>
          <label>
            <input
              type="checkbox"
              checked={semantic}
              onChange={(e) => E(e.target.checked)}
            />{" "}
            Cosine similarity · Qwen3 Embedding
          </label>
        </>
      ) : (
        <p>
          Qwen2.5 0.5B · WASM ·{" "}
          {tr(
            "First download ≈ 500 MB. Runs on your device.",
            "Первая загрузка ≈ 500 МБ. Запуск в браузере.",
            "Алғашқы жүктеу ≈ 500 МБ. Браузерде орындалады.",
          )}
        </p>
      )}
      <button
        className="primary"
        onClick={() => (busy ? cancel() : launch(page === "playground"))}
      >
        {busy ? (
          <>
            <X size={16} />
            {busy} · Stop
          </>
        ) : (
          <>
            <Play size={16} />
            {server && !user
              ? tr("Sign in", "Войти", "Кіру")
              : tr("Run evaluation", "Запустить", "Іске қосу")}
          </>
        )}
      </button>
    </>
  );
  const importer = (
    <>
      <label className="button">
        <Upload size={16} />
        {tr("Import responses", "Загрузить ответы", "Жауаптарды жүктеу")}
        <input
          hidden
          type="file"
          accept=".csv,.json,.jsonl"
          onChange={(e) => {
            importFile(e.target.files![0]);
            e.target.value = "";
          }}
        />
      </label>
      {upload.length > 0 && (
        <button
          onClick={() => save([{ name: label, model: "Import", rows: upload }])}
        >
          {tr("Score", "Оценить", "Бағалау")} · {upload.length}
        </button>
      )}
    </>
  );
  return (
    <div className={"shell " + theme + (nav ? " open" : "")}>
      <aside>
        <Brand />
        <div className="workspace">
          <span>EF</span>
          <div>
            Evaluation Lab
            <small>
              {user || (server ? "Local server" : "Browser workspace")}
            </small>
          </div>
        </div>
        {ids.map((id, i) => {
          const Icon = icons[i];
          return (
            <div key={id}>
              {[0, 3, 6].includes(i) && (
                <div className="section">
                  {
                    [
                      tr("Workspace", "Рабочая область", "Жұмыс аймағы"),
                      tr("Tools", "Инструменты", "Құралдар"),
                      tr("Integrations", "Интеграции", "Интеграциялар"),
                    ][i / 3]
                  }
                </div>
              )}
              <button
                onClick={() => go(id)}
                className={id === page ? "active" : ""}
              >
                <Icon size={17} />
                {words[lang][i]}
                {i === 1 && <small>{runs.length}</small>}
              </button>
            </div>
          );
        })}
        <div className="foot">
          <a
            href="https://github.com/axsh06/evalforge-ai"
            target="_blank"
            rel="noreferrer"
          >
            GitHub <ArrowUpRight size={15} />
          </a>
          <small>EvalForge · v1.0</small>
        </div>
      </aside>
      {nav && <button className="overlay" onClick={() => N(false)} />}
      <main>
        <header>
          <button className="mobile" onClick={() => N(true)}>
            <Menu size={18} />
          </button>
          <span className="crumb">Evaluation Lab</span>
          <ChevronRight className="crumb" size={14} />
          {labelPage}
          <div className="spacer" />
          <select
            aria-label="Language"
            value={lang}
            onChange={(e) => {
              L(+e.target.value);
              localStorage.efLang = e.target.value;
            }}
          >
            {["EN", "RU", "ҚАЗ"].map((x, i) => (
              <option key={x} value={i}>
                {x}
              </option>
            ))}
          </select>
          <button
            aria-label="Theme"
            onClick={() => {
              const x = theme === "dark" ? "light" : "dark";
              D(x);
              localStorage.efTheme = x;
            }}
          >
            {theme === "dark" ? <Sun size={17} /> : <Moon size={17} />}
          </button>
        </header>
        <div className="wrap">
          <div className="line title">
            <div>
              <h1>{labelPage}</h1>
              <small>
                {page === "dashboard"
                  ? tr(
                      "Model quality, latency and token usage",
                      "Качество, скорость и расход токенов",
                      "Сапа, кідіріс және токендер",
                    )
                  : page === "experiments"
                    ? run.model
                    : ""}
              </small>
            </div>
            <div className="spacer" />
            {!(blind && page === "review") &&
              ["dashboard", "experiments", "review", "compare"].includes(
                page,
              ) &&
              pick(idx, select)}
            {page !== "new" && (
              <button className="primary" onClick={() => go("new")}>
                <Plus size={17} />
                {intro}
              </button>
            )}
          </div>
          {error && (
            <div role="alert" className="panel error">
              {error}
              <button onClick={() => Err("")}>×</button>
            </div>
          )}
          {page === "dashboard" && (
            <>
              <div className="kpis">
                <Kpi
                  icon={CheckCheck}
                  label={tr("Pass rate", "Успешность", "Өту үлесі")}
                  value={pct(st.score)}
                  note={
                    st.passed +
                    " / " +
                    rows.length +
                    " " +
                    tr("cases passed", "тестов пройдено", "тест өтті")
                  }
                />
                <Kpi
                  icon={Activity}
                  label="Token F1"
                  value={st.f1.toFixed(3)}
                  note={tr(
                    "Mean overlap",
                    "Среднее перекрытие",
                    "Орташа сәйкестік",
                  )}
                />
                <Kpi
                  icon={Clock3}
                  label={tr(
                    "Median latency",
                    "Медиана задержки",
                    "Медианалық кідіріс",
                  )}
                  value={ms(st.p50)}
                  note={"P95 · " + ms(st.p95)}
                />
                <Kpi
                  icon={Layers3}
                  label={tr("Total tokens", "Всего токенов", "Барлық токендер")}
                  value={st.tokens ? st.tokens.toLocaleString("en-US") : "—"}
                  note={
                    st.cost == null
                      ? "Cost unavailable"
                      : "$" + st.cost.toFixed(4) + " API"
                  }
                />
              </div>
              <div className="charts">
                <div className="panel chart">
                  <div className="heading">
                    <h3>
                      {tr(
                        "Response latency",
                        "Задержка ответа",
                        "Жауап кідірісі",
                      )}
                    </h3>
                    <small>ms / {tr("case", "тест", "тест")}</small>
                  </div>
                  <Spark rows={rows} />
                  <small>
                    {name(run, idx)} · {Math.min(rows.length, 200)}{" "}
                    {tr("cases", "тестов", "сынақ")}
                  </small>
                </div>
                <div className="panel chart">
                  <div className="heading">
                    <h3>
                      {tr("Passes by category", "По категориям", "Санаттар")}
                    </h3>
                    <small>{cats.length}</small>
                  </div>
                  <div className="heat">
                    {cats.map((c) => {
                      const a = rows.filter((x) => x.category === c);
                      return (
                        <button
                          key={c}
                          onClick={() => {
                            go("experiments");
                            A(c);
                          }}
                        >
                          <span>{c}</span>
                          <span className="blocks">
                            {a.slice(0, 8).map((r, i) => (
                              <i
                                key={i}
                                className={r.metrics?.passed ? "good" : "bad"}
                              />
                            ))}
                          </span>
                          <strong>{pct(stats(a).score)}</strong>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
              {board}
              <small>
                {tr(
                  "Recorded Ollama runs · 48 shared cases · Exact answer or JSON schema. Local compute excluded.",
                  "Замеры Ollama · 48 общих заданий · Совпадение ответа или JSON-схемы. Без стоимости локальных вычислений.",
                  "Ollama · 48 ортақ тапсырма · Нақты жауап немесе JSON схемасы.",
                )}
              </small>
            </>
          )}
          {page === "experiments" && (
            <>
              <div className="line">
                {importer}
                <button onClick={() => exportCSV(rows)}>CSV</button>
                <button
                  onClick={() =>
                    download("results.json", JSON.stringify(rows, null, 2))
                  }
                >
                  JSON
                </button>
                <button onClick={() => window.print()}>PDF</button>
                {idx >= 3 && !run.id && (
                  <button
                    onClick={() => {
                      if (confirm("Remove this run?")) {
                        H(runs.filter((_, i) => i !== idx));
                        I(1);
                        R(2);
                      }
                    }}
                  >
                    <Trash size={15} />
                  </button>
                )}
              </div>
              {rows[0]?.system && (
                <details>
                  <summary>System prompt</summary>
                  {rows[0].system}
                </details>
              )}
              {history.length > 0 && (
                <details>
                  <summary>Server runs · {history.length}</summary>
                  {history.map((r) => (
                    <div key={r.id} className="line">
                      {r.name} · {r.status}
                      <button onClick={() => load(r.id).catch(fail)}>
                        Open
                      </button>
                      {r.status === "paused" && (
                        <button
                          onClick={async () => {
                            await api("/api/v1/runs/" + r.id + "/resume", {});
                            poll(r.id);
                          }}
                        >
                          Resume
                        </button>
                      )}
                      {r.status === "running" && (
                        <button onClick={() => poll(r.id)}>Watch</button>
                      )}
                    </div>
                  ))}
                </details>
              )}
              {grid}
            </>
          )}
          {page === "compare" && (
            <>
              <div className="line">
                {name(run, idx)} vs {pick(other, R)}
              </div>
              {pair.pairs.length ? (
                <>
                  <div className="kpis">
                    <Kpi
                      icon={GitCompare}
                      label="Δ pass rate"
                      value={(pair.delta * 100).toFixed(1) + " pp"}
                      note={pair.pairs.length + " paired cases"}
                    />
                    <Kpi
                      icon={BarChart3}
                      label="95% bootstrap"
                      value={
                        Math.round(pair.lo * 100) +
                        " … " +
                        Math.round(pair.hi * 100)
                      }
                      note="Percentage points"
                    />
                    <Kpi
                      icon={Activity}
                      label="Regressions"
                      value={pair.loss}
                      note={pair.gain + " improvements"}
                    />
                    <Kpi
                      icon={ShieldCheck}
                      label="Quality gate"
                      value={
                        all[other].score * 100 >= threshold &&
                        all[other].p95 <= maxTime
                          ? "PASS"
                          : "FAIL"
                      }
                      note={runs[other].name}
                    />
                  </div>
                  <div className="line panel">
                    <label>
                      Min pass %{" "}
                      <input
                        type="number"
                        min={0}
                        max={100}
                        value={threshold}
                        onChange={(e) => setMin(+e.target.value)}
                      />
                    </label>
                    <label>
                      Max P95 ms{" "}
                      <input
                        type="number"
                        min={0}
                        value={maxTime}
                        onChange={(e) => setTime(+e.target.value)}
                      />
                    </label>
                  </div>
                  <div className="panel scroll">
                    <table>
                      <thead>
                        <tr>
                          <th>Case</th>
                          <th>{run.name}</th>
                          <th>{runs[other].name}</th>
                          <th>Δ</th>
                        </tr>
                      </thead>
                      <tbody>
                        {pair.pairs.map(([a, b]) => (
                          <tr key={a.id} onClick={() => T(b)}>
                            <td>{a.id}</td>
                            <td>{a.output}</td>
                            <td>{b.output}</td>
                            <td>
                              {a.metrics?.passed === b.metrics?.passed
                                ? "—"
                                : b.metrics?.passed
                                  ? "↑"
                                  : "↓"}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              ) : (
                <p>No matching case IDs, inputs and references.</p>
              )}
            </>
          )}
          {page === "datasets" && (
            <>
              <div className="line">
                {importer}
                <a className="button" download href={root + "/suite.jsonl"}>
                  JSONL <Download size={16} />
                </a>
                {user && upload.length > 0 && (
                  <button
                    onClick={async () => {
                      try {
                        await api("/api/v1/datasets", {
                          name: label,
                          cases: upload,
                        });
                        await session();
                      } catch (e) {
                        fail(e);
                      }
                    }}
                  >
                    Save version
                  </button>
                )}
              </div>
              <p>CSV · JSON · JSONL — input, expected, output, id, category</p>
              <div className="cards">
                {[
                  "Smoke",
                  "Full",
                  ...categories,
                  ...(upload.length ? ["Import"] : []),
                ].map((x) => (
                  <button
                    className="panel dataset"
                    key={x}
                    onClick={() => {
                      Kit(x);
                      go("new");
                    }}
                  >
                    <Database size={18} />
                    <strong>{x}</strong>
                    <small>
                      {x === "Smoke"
                        ? 48
                        : x === "Full"
                          ? samples.length
                          : x === "Import"
                            ? upload.length
                            : samples.filter((r) => r.category === x).length}
                    </small>
                    <ChevronRight size={14} />
                  </button>
                ))}
              </div>
              {versions.map((x) => (
                <button
                  key={x.id}
                  onClick={() => {
                    W(x.records);
                    Kit("Import");
                    go("new");
                  }}
                >
                  {x.name} · v{x.version}
                </button>
              ))}
            </>
          )}
          {["new", "playground"].includes(page) && (
            <div className="forms">
              <div className="panel form">
                {page === "new" ? (
                  <>
                    <label>
                      {words[lang][3]}
                      <select value={kit} onChange={(e) => Kit(e.target.value)}>
                        {[
                          "Smoke",
                          "Full",
                          ...categories,
                          ...(upload.length ? ["Import"] : []),
                        ].map((x) => (
                          <option key={x}>{x}</option>
                        ))}
                      </select>
                    </label>
                    <label>
                      Cases · max {Math.min(source.length, server ? 1100 : 48)}
                      <input
                        type="number"
                        min={1}
                        max={source.length}
                        value={limit}
                        onChange={(e) =>
                          C(
                            Math.max(
                              1,
                              Math.min(
                                +e.target.value,
                                server ? 1100 : 48,
                                source.length,
                              ),
                            ),
                          )
                        }
                      />
                    </label>
                    {importer}
                  </>
                ) : (
                  <>
                    <label>
                      Input
                      <textarea
                        value={play}
                        onChange={(e) => setPlay(e.target.value)}
                      />
                    </label>
                    <label>
                      Reference
                      <input
                        value={exact}
                        onChange={(e) => Exact(e.target.value)}
                      />
                    </label>
                    <label>
                      Candidate response
                      <textarea
                        value={custom}
                        onChange={(e) => Custom(e.target.value)}
                      />
                    </label>
                    <button
                      onClick={() => {
                        const r = {
                          id: "play-1",
                          input: play,
                          expected: exact,
                          output: custom,
                          lang: "en",
                          category: "Playground",
                        };
                        save([
                          {
                            name: label,
                            model: "Manual",
                            rows: [{ ...r, metrics: score(r) }],
                          },
                        ]);
                      }}
                    >
                      Score response
                    </button>
                  </>
                )}
              </div>
              <div className="panel form">{inputs}</div>
            </div>
          )}
          {page === "review" && (
            <div className="line">
              <button
                onClick={() => {
                  Blind(!blind);
                  Swap(Math.random() < 0.5);
                  Reveal(false);
                }}
              >
                {blind ? "Single review" : "Blind A/B · 48"}
              </button>
              <small>
                {tr(
                  "Qwen judge agreed after swapping answers in 3 of 4 trials",
                  "После перестановки ответов судья сохранил выбор в 3 случаях из 4",
                  "4 жұптың 3-інде нәтиже өзгермеді",
                )}
              </small>
            </div>
          )}
          {page === "review" && blind && (
            <div className="panel form">
              <small>{trial + 1} / 48</small>
              <h3>{left.input}</h3>
              <details>
                <summary>Reference</summary>
                {left.expected}
              </details>
              <div className="forms">
                {sides.map((x, i) => (
                  <div className="panel form" key={i}>
                    <strong>{revealed ? x.model : i ? "B" : "A"}</strong>
                    <pre>{x.output}</pre>
                    <button
                      disabled={revealed}
                      onClick={() => {
                        setReviews({ ...reviews, [trialKey]: x.model });
                        Reveal(true);
                      }}
                    >
                      {i ? "B" : "A"} ✓
                    </button>
                  </div>
                ))}
              </div>
              <div className="line">
                <button
                  disabled={revealed}
                  onClick={() => {
                    setReviews({ ...reviews, [trialKey]: "tie" });
                    Reveal(true);
                  }}
                >
                  Tie
                </button>
                <button onClick={nextTrial}>Next →</button>
                {revealed && <small>{reviews[trialKey]}</small>}
                <button
                  onClick={() =>
                    download("reviews.json", JSON.stringify(reviews, null, 2))
                  }
                >
                  Export reviews
                </button>
              </div>
            </div>
          )}
          {page === "review" && !blind && (
            <div className="panel form">
              <small>
                {pos + 1} / {rows.length}
              </small>
              <h3>{rows[pos].input}</h3>
              <pre>{rows[pos].output}</pre>
              <details>
                <summary>Reference</summary>
                {rows[pos].expected}
              </details>
              <div className="line">
                {["accept", "tie", "reject"].map((x) => (
                  <button
                    className={
                      reviews[reviewKey(rows[pos])] === x ? "primary" : ""
                    }
                    key={x}
                    onClick={() =>
                      vote(rows[pos], x)
                        .then(() => Pos((pos + 1) % rows.length))
                        .catch(fail)
                    }
                  >
                    {x}
                  </button>
                ))}
              </div>
              <button
                onClick={() =>
                  download("reviews.json", JSON.stringify(reviews, null, 2))
                }
              >
                Export reviews
              </button>
            </div>
          )}
          {page === "rag" && (
            <>
              <p>Atlas AI · 5 multilingual queries · k = 3</p>
              <div className="kpis">
                {["hitK", "mrrK", "ndcgK", "matched"].map((k) => (
                  <Kpi
                    key={k}
                    icon={BookOpen}
                    label={k}
                    value={pct(avg(data.atlas.map((x: any) => +x[k])))}
                    note="Atlas AI"
                  />
                ))}
              </div>
              {data.atlas.map((x: any) => (
                <article className="panel form" key={x.question}>
                  <h3>{x.question}</h3>
                  {x.answer}
                  <small>
                    Expected: {x.expected} · Rank{" "}
                    {x.retrieved.indexOf(x.target) + 1} · {ms(x.ms)}
                  </small>
                </article>
              ))}
            </>
          )}
          {page === "agents" && (
            <>
              <h2>{data.nexus.topic}</h2>
              <div className="kpis">
                {["sources", "citations", "calls", "tokens"].map((k) => (
                  <Kpi
                    key={k}
                    icon={Workflow}
                    label={k}
                    value={data.nexus[k]}
                    note="Nexus AI"
                  />
                ))}
              </div>
              <div className="panel form">
                <div className="line">
                  {data.nexus.events.map((v: string) => (
                    <span key={v} className="pass">
                      ✓ {v}
                    </span>
                  ))}
                </div>
                <p>
                  {ms(data.nexus.ms)} · {pct(data.nexus.toolSuccess)} tool
                  success
                </p>
                {data.nexus.tools.map((x: any, i: number) => (
                  <div className="line" key={i}>
                    <strong>{x.tool}</strong>
                    {x.query}
                    <small>{x.found} results</small>
                  </div>
                ))}
              </div>
            </>
          )}
          {page === "settings" && (
            <div className="panel form">
              <h3>{server ? "Local server" : "Browser workspace"}</h3>
              {server && !user ? (
                <form
                  className="form"
                  onSubmit={async (e) => {
                    e.preventDefault();
                    try {
                      await api(
                        "/auth/" + (signup ? "register" : "login"),
                        Object.fromEntries(new FormData(e.currentTarget)),
                      );
                      await session();
                      go("new");
                    } catch (e) {
                      fail(e);
                    }
                  }}
                >
                  <input name="login" placeholder="Login · 3–40" required />
                  <input
                    name="password"
                    type="password"
                    placeholder="Password · 10+"
                    minLength={10}
                    required
                  />
                  <button className="primary">
                    {signup ? "Register" : "Sign in"}
                  </button>
                  <button type="button" onClick={() => G(!signup)}>
                    {signup ? "Sign in" : "Register"}
                  </button>
                </form>
              ) : server ? (
                <>
                  <p>
                    {user} · {models.join(", ")}
                  </p>
                  <button
                    onClick={async () => {
                      await api("/session", undefined, "DELETE");
                      location.reload();
                    }}
                  >
                    Sign out
                  </button>
                  <button
                    onClick={async () => {
                      if (confirm("Delete account and runs?")) {
                        await api("/api/v1/me", undefined, "DELETE");
                        location.reload();
                      }
                    }}
                  >
                    Delete account
                  </button>
                </>
              ) : (
                <p>
                  {tr(
                    "Imports, reviews and new runs are saved in this browser.",
                    "Импорт, оценки и новые запуски сохраняются в браузере.",
                    "Деректер браузерде сақталады.",
                  )}
                </p>
              )}
              <button
                onClick={() => {
                  if (confirm("Clear this browser workspace?")) {
                    localStorage.removeItem(storage);
                    location.reload();
                  }
                }}
              >
                Clear browser data
              </button>
            </div>
          )}
        </div>
      </main>
      {row && (
        <div className="modal" onClick={() => T(undefined)}>
          <div
            role="dialog"
            className="panel form"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="heading">
              <h3>{row.id}</h3>
              <button onClick={() => T(undefined)}>
                <X size={18} />
              </button>
            </div>
            <p>{row.input}</p>
            <small>Expected</small>
            <pre>{row.expected}</pre>
            <small>Output</small>
            <pre>{row.error || row.output}</pre>
            {row.judge && (
              <div className="form panel">
                <h3>Judge · {row.judge.score}/5</h3>
                {row.judge.feedback}
                <small>
                  {tr(
                    "AI feedback can be wrong. Verify the reference.",
                    "Оценка модели может быть ошибочной. Проверьте эталон.",
                    "Бағаны тексеріңіз.",
                  )}
                </small>
              </div>
            )}
            <pre>
              {JSON.stringify(
                {
                  metrics: row.metrics,
                  judge: row.judge,
                  cosine: row.similarity,
                  ttft: row.ttft,
                  tps: row.tps,
                },
                null,
                2,
              )}
            </pre>
          </div>
        </div>
      )}
    </div>
  );
}
