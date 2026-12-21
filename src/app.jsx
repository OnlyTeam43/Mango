import { Tools } from "./Followups";
import {Calls,Team} from "./Calls";
import {PhoneCall} from "lucide-react";
import { lines } from "../chat-stream.js";
import React, { useEffect, useState, useRef } from "react";
import { createRoot } from "react-dom/client";
import {
  LayoutDashboard,
  UsersRound,
  ContactRound,
  Columns3,
  CheckSquare,
  NotebookPen,
  MessageCircle,
  Settings,
  LogOut,
  ChevronDown,
  ChevronsUpDown,
  Plus,
  Search,
  PanelLeft,
  ArrowUpRight,
  ArrowDownRight,
  CalendarDays,
  IndianRupee,
  Target,
  ChartNoAxesCombined,
  ArrowRight,
  ChevronRight,
  Clock3,
  Check,
  X,
  Upload,
  Copy,
  Download,
  Building2,
  UserPlus,
  CheckCircle2,
  Link,
  Inbox,
  Menu,
  ChevronLeft,
  ClipboardList,
  Send,
  BriefcaseBusiness,
  CalendarCheck,
  FilePlus,
  Phone,
  ExternalLink,
} from "lucide-react";
import Papa from "papaparse";
import QRCode from "qrcode";
import "@fontsource-variable/inter";
import "./styles.css";
import "./work.css";
import { Wrench, Sparkles } from "lucide-react";
import {
  Personal,
  Tasks,
  Notes,
  NoteEditor,
  TaskEditor,
  Brain,
  ApiKeySettings,
  Monga,
  Hub,
} from "./work";
import { LandingPageClient } from "./landing/LandingPageClient";
import { PolicyPage } from "./landing/PolicyPages";
import { navigate, useRoute } from "./landing/RouterLink";
import { phone as normalizePhone, contactTypes, stages, sources, closed, batch, matches, today, vcards } from "./core";
const menus = [
  "Overview",
  "Leads",
  "Pipeline",
  "Contacts",
  "Tasks",
  "Notes",
  "WhatsApp",
  "Tools",
  "Settings",
  "Calls",
];
const icons = [
  LayoutDashboard,
  UsersRound,
  Columns3,
  ContactRound,
  CheckSquare,
  NotebookPen,
  MessageCircle,
  Wrench,
  Settings,
  PhoneCall,
];
const palette = [
  "#fa862c",
  "#6556d9",
  "#319c80",
  "#e5b143",
  "#5996df",
  "#919197",
  "#186c89", "#b04f64", "#8b662d", "#654c91", "#465665",
];
const fmt = (n) => n.toLocaleString("en-IN"),
  cash = (n) => "₹" + fmt(n);
const date = (d, opts = { day: "numeric", month: "short" }) =>
  new Date(d).toLocaleDateString("en-GB", {
    timeZone: "Asia/Kolkata",
    ...opts,
  });
const time = (d) =>
  new Date(d).toLocaleTimeString("en-US", {
    timeZone: "Asia/Kolkata",
    hour: "numeric",
    minute: "2-digit",
  });
const dayOf = (d) =>
  new Date(+new Date(d) + 19800000).toISOString().slice(0, 10);
const money = (list) => list.reduce((s, c) => s + c.amount, 0);
async function api(path, data, onText) {
  const response = await fetch(
    "/api/" + path,
    data
      ? {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(data),
          keepalive: data.status === "Opened",
        }
      : {},
  );
  if (
    onText &&
    response.headers.get("content-type")?.includes("application/x-ndjson")
  ) {
    let result;
    for await (const row of lines(response.body)) {
      const event = JSON.parse(row);
      if (event.error) throw Error(event.error);
      if (event.delta) onText(event.delta);
      if (event.result) result = event.result;
    }
    if (!result) throw Error("Reply interrupted. Please retry.");
    return result;
  }
  const json = await response.json();
  if (!response.ok) throw Error(json.error || "Request failed");
  return json;
}
function Logo() {
  return (
    <div className="logo">
      <svg width="36" height="38" viewBox="0 0 40 42">
        <defs>
          <linearGradient id="fruit" x2="1" y2="1">
            <stop stopColor="#ffbf29" />
            <stop offset="1" stopColor="#ff6a14" />
          </linearGradient>
        </defs>
        <path d="M22 9Q24 0 37 3Q34 13 22 9Z" fill="#37735b" />
        <path
          d="M21 12Q17 2 11 6"
          stroke="#43352a"
          strokeWidth="2.8"
          fill="none"
          strokeLinecap="round"
        />
        <path
          d="M29 11C44 17 30 40 15 39C4 39-1 31 5 24C12 16 11 6 29 11"
          fill="url(#fruit)"
        />
      </svg>
      Mango
    </div>
  );
}
function Field({ label, children, ...props }) {
  return (
    <label>
      {label}
      {children || <input {...props} />}
    </label>
  );
}
function Select({ values, value, set, label = "Filter" }) {
  return (
    <span className="select">
      <select
        aria-label={label}
        value={value}
        onChange={(e) => set(e.target.value)}
      >
        {values.map((v) => (
          <option key={v}>{v}</option>
        ))}
      </select>
      <ChevronDown />
    </span>
  );
}
function Dialog({ title, close, children }) {
  return (
    <div
      className="veil"
      onMouseDown={(e) => e.target === e.currentTarget && close()}
    >
      <section
        role="dialog"
        className={
          "dialog " +
          (title === "Personal workspace"
            ? "wide"
            : title === "Monga"
              ? "ai-dialog"
              : "")
        }
      >
        <div className="between">
          <h2>{title}</h2>
          <button aria-label="Close" className="plain" onClick={close}>
            <X />
          </button>
        </div>
        {children}
      </section>
    </div>
  );
}
function Person({ c }) {
  return (
    <span className="row">
      <span className={"avatar color" + (c.name.charCodeAt(0) % 5)}>
        {c.name
          .split(" ")
          .map((s) => s[0])
          .join("")
          .slice(0, 2)
          .toUpperCase()}
      </span>
      <b>{c.name}</b>
    </span>
  );
}
const form = (e) => Object.fromEntries(new FormData(e.currentTarget));
function Access({ reload, enquiry, problem }) {
  const [config, setup] = useState(null);
  useEffect(() => {
    if (!enquiry)
      api("config")
        .then(setup)
        .catch(() =>
          setup({
            error: "Cannot reach the sign-in service. Refresh to retry.",
          }),
        );
  }, []);
  if (enquiry || config?.provider === "local")
    return <EmailAccess reload={reload} enquiry={enquiry} />;
  return (
    <div className="center">
      <section className="dialog" style={{ maxWidth: 410, padding: 32 }}>
        <Logo />
        <h1>Sign in to Mango</h1>
        <p>
          Manage enquiries, customers, vendors and follow-ups in one workspace. Sign in with your business Google account.
        </p>
        {!config ? (
          <p>Checking sign-in…</p>
        ) : (
          <>
            {config.error && (
              <p role="alert" className="error">
                {config.error}
              </p>
            )}
            {(problem || location.search.includes("login=failed")) && (
              <p className="error">
                {problem ||
                  "Google sign-in did not finish. Try again in this browser."}
              </p>
            )}
            {config.google && (
              <button
                style={{ width: "100%", marginTop: 18 }}
                className="primary"
                onClick={() => location.assign("/api/google")}
              >
                Continue with Google
              </button>
            )}
            {(config.error || problem) && (
              <button onClick={() => location.reload()}>Try again</button>
            )}
            <button
              type="button"
              style={{ width: "100%", marginTop: 10 }}
              onClick={() => navigate("/")}
            >
              Back to Mango People
            </button>
          </>
        )}
      </section>
    </div>
  );
}
function EmailAccess({ reload, enquiry }) {
  const [mode, change] = useState("register"),
    [err, error] = useState(""),
    [done, finish] = useState(false),
    [ref] = useState(() => crypto.randomUUID());
  return (
    <div className="center">
      <section className="dialog">
        <Logo />
        <h1>
          {enquiry
            ? "Send an enquiry"
            : mode === "register"
              ? "Create your workspace"
              : "Welcome back"}
        </h1>
        {done ? (
          <p>Enquiry received. Thank you!</p>
        ) : (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const p = form(e);
              try {
                if (enquiry) {
                  const shareRef = new URLSearchParams(location.search).get(
                    "ref",
                  );
                  await api(
                    "enquiry/" +
                      encodeURIComponent(enquiry) +
                      (shareRef ? "?ref=" + encodeURIComponent(shareRef) : ""),
                    {
                      ...p,
                      ref,
                      consent: p.consent === "on",
                    },
                  );
                  finish(true);
                } else {
                  await api("access", { ...p, action: mode });
                  await reload();
                }
              } catch (e) {
                error(e.message);
              }
            }}
          >
            {enquiry ? (
              <>
                <Field label="Your name" name="name" required />
                <Field
                  label="Mobile (+country code)"
                  name="phone"
                  type="tel"
                  required
                />
                <Field label="City" name="city" />
                <Field label="What do you need?">
                  <textarea name="note" required />
                </Field>
                <label className="check">
                  <input name="consent" type="checkbox" />I agree to receive
                  WhatsApp group invitations. Members may see my number if I
                  join.
                </label>
              </>
            ) : (
              <>
                {mode === "register" && (
                  <Field label="Business name" name="name" required />
                )}
                <Field label="Email" name="email" type="email" required />
                <Field
                  label="Password · 10 characters minimum"
                  name="password"
                  minLength="10"
                  type="password"
                  required
                />
              </>
            )}
            {err && <p className="error">{err}</p>}
            <button className="primary">
              {enquiry
                ? "Send enquiry"
                : mode === "register"
                  ? "Create account"
                  : "Sign in"}
            </button>
            {!enquiry && (
              <>
                <button
                  type="button"
                  onClick={() =>
                    change(mode === "register" ? "login" : "register")
                  }
                >
                  {mode === "register"
                    ? "Sign in to an existing account"
                    : "Create an account"}
                </button>
              </>
            )}
          </form>
        )}
      </section>
    </div>
  );
}
function curve(arr, y, width) {
  let pts = arr.map((v, i) => [(i * width) / (arr.length - 1), y(v)]);
  return (
    "M" +
    pts[0] +
    pts
      .slice(1)
      .map(([x, b], i) => {
        let [x0, a] = pts[i],
          m = (x - x0) * 0.39;
        return (
          " C" +
          (x0 + m) +
          " " +
          a +
          " " +
          (x - m) +
          " " +
          b +
          " " +
          x +
          " " +
          b
        );
      })
      .join("")
  );
}
function Stats({ leads, days }) {
  const [hover, point] = useState(null);
  const series = Array.from({ length: days * 2 }, (_, i) => ({
    d: today(i - days * 2 + 1),
    list: [],
  }));
  const byDay = new Map(series.map((t) => [t.d, t]));
  for (const c of leads) byDay.get(dayOf(c.created))?.list.push(c);
  const current = series.slice(days),
    prior = series.slice(0, days);
  const rows = current.flatMap((t) => t.list);
  function stats(a) {
    let open = a.filter((c) => !closed(c.stage)),
      won = a.filter((c) => c.stage === "Won");
    return [
      a.length,
      open.length,
      money(won),
      a.length ? Math.round((won.length / a.length) * 1000) / 10 : 0,
    ];
  }
  const totals = stats(rows),
    last = stats(prior.flatMap((t) => t.list));
  const max = Math.max(
      4,
      Math.ceil(Math.max(...series.map((t) => t.list.length)) / 4) * 4,
    ),
    y = (v) => 185 - (v / max) * 174;
  const line = (a) =>
    curve(
      a.map((t) => t.list.length),
      y,
      540,
    );
  const share = sources.map((s) => rows.filter((c) => c.source === s).length);
  let turn = 0;
  const colors = share
    .map((n, i) => {
      let from = turn;
      turn += (360 * n) / (rows.length || 1);
      return n
        ? palette[i] +
            " " +
            from +
            "deg " +
            (turn - 2) +
            "deg, white " +
            (turn - 2) +
            "deg " +
            turn +
            "deg"
        : "";
    })
    .filter(Boolean);
  return (
    <>
      <div className="stats">
        {["Total leads", "Open leads", "Won value", "Conversion rate"].map(
          (label, i) => {
            let Icon = [UsersRound, BriefcaseBusiness, IndianRupee, Target][i],
              t = totals[i],
              change = last[i]
                ? Math.round(((t - last[i]) / last[i]) * 100)
                : null;
            let values = current.map((a) => stats(a.list)[i]),
              high = Math.max(...values, 1);
            return (
              <section key={label} className={"stat color" + i}>
                <div className="row">
                  <span className="tile">
                    <Icon />
                  </span>
                  {label}
                </div>
                <strong>
                  {i === 2 ? cash(t) : fmt(t) + (i === 3 ? "%" : "")}
                </strong>
                <div className="tiny">
                  <em className={change < 0 ? "down" : ""}>
                    {change !== null ? (
                      change < 0 ? (
                        <ArrowDownRight />
                      ) : (
                        <ArrowUpRight />
                      )
                    ) : null}
                    {change === null ? "—" : Math.abs(change) + "%"}
                  </em>
                  vs prior {days}d
                </div>
                <svg
                  className="spark"
                  viewBox="0 0 90 34"
                  preserveAspectRatio="none"
                >
                  <path
                    d={curve(
                      values.slice(-11),
                      (v) => 32 - (30 * v) / high,
                      90,
                    )}
                    stroke="currentColor"
                    strokeWidth="2.2"
                    fill="none"
                  />
                </svg>
              </section>
            );
          },
        )}
      </div>
      <div className="charts">
        <section>
          <h2>Lead activity</h2>
          <div className="row legend">
            <i />
            Last {days} days
            <i />
            Previous {days} days
          </div>
          <div
            className="plot"
            onPointerLeave={() => point(null)}
            onPointerMove={(e) => {
              let r = e.currentTarget.getBoundingClientRect();
              point(Math.round(((days - 1) * (e.clientX - r.left)) / r.width));
            }}
          >
            {[0, 1, 2, 3, 4].map((n) => (
              <div
                className="axis"
                key={n}
                style={{ top: (y((n * max) / 4) / 190) * 100 + "%" }}
              >
                <small>{(n * max) / 4}</small>
              </div>
            ))}
            <svg viewBox="0 0 540 190" preserveAspectRatio="none">
              <defs>
                <linearGradient id="fill" x2="0" y2="1">
                  <stop stopColor="#ff932f" stopOpacity=".28" />
                  <stop offset="1" stopColor="#ff932f" stopOpacity=".015" />
                </linearGradient>
              </defs>
              <path d={line(current) + " L540 185H0Z"} fill="url(#fill)" />
              <path
                d={line(prior)}
                fill="none"
                stroke="#b8bdc6"
                strokeDasharray="5 5"
                strokeWidth="2"
              />
              <path
                d={line(current)}
                fill="none"
                stroke="#f78021"
                strokeWidth="3"
              />
            </svg>
            {hover != null && current[hover] && (
              <b
                className="tip"
                style={{ left: Math.min(78, (hover / (days - 1)) * 100) + "%" }}
              >
                {date(current[hover].d)} · {current[hover].list.length}
              </b>
            )}
            <div className="xaxis">
              {[0, 1, 2, 3, 4].map((n) => (
                <small key={n}>
                  {date(current[Math.round(((days - 1) * n) / 4)].d)}
                </small>
              ))}
            </div>
          </div>
        </section>
        <section>
          <h2>Lead sources</h2>
          <div className="source">
            <div
              className="donut"
              style={{
                background: colors.length
                  ? "conic-gradient(" + colors.join(",") + ")"
                  : "#eee",
              }}
            >
              <div>
                <strong>{fmt(rows.length)}</strong>
                <small>Total leads</small>
              </div>
            </div>
            <div>
              {sources.map((s, i) =>
                share[i] || (!rows.length && i < 5) ? (
                  <div key={s} className="between">
                    <span className="row">
                      <i style={{ background: palette[i] }} />
                      {s}
                    </span>
                    <b>{Math.round((share[i] / (rows.length || 1)) * 100)}%</b>
                  </div>
                ) : null,
              )}
            </div>
          </div>
        </section>
      </div>
    </>
  );
}
function Importer({ contacts, act }) {
  const [rows, set] = useState([]),
    [audience, role] = useState("Customer"),
    [err, error] = useState(""),
    [busy, wait] = useState(false);
  const out = batch(
    rows,
    contacts.map((c) => c.phone),
  );
  async function load(f) {
    if (!f) return;
    set([]);
    error("");
    wait(true);
    try {
      if (f.size > 5000000) throw Error("File limit is 5 MB.");
      const table = f.name.toLowerCase().endsWith(".xlsx")
        ? await (await import("read-excel-file/browser")).readSheet(f)
        : Papa.parse(await f.text(), { skipEmptyLines: "greedy" }).data;
      const [headers, ...data] = table;
      const keys = headers.map((s) =>
        String(s)
          .toLowerCase()
          .trim()
          .replace(/^mobile( number)?$|^phone number$/, "phone"),
      );
      if (!keys.includes("phone")) throw Error("Include a Phone column.");
      if (data.length > 10000) throw Error("Maximum 10,000 rows per import.");
      set(
        data.map((r) =>
          Object.fromEntries(keys.map((k, i) => [k, r[i] ?? ""])),
        ),
      );
    } catch (e) {
      error(e.message);
    } finally {
      wait(false);
    }
  }
  return (
    <div className="stack">
      <p>
        CSV or Excel (.xlsx) · up to 10,000 mobile numbers. Each new number
        creates a lead and follow-up. Enter Yes only with documented permission.
        Consent covers group invites and Marketing covers campaigns.
      </p>
      <a
        download="Mango-contacts.csv"
        href="data:text/csv;charset=utf-8,Name%2CPhone%2CCity%2CConsent%2CMarketing%2CNote%0A"
      >
        Download CSV template ↓
      </a>
      <a download href="/Mango-Contacts.xlsx">
        Download Excel template ↓
      </a>
      <Field label="Contact type">
        <Select
          values={contactTypes}
          value={audience}
          set={role}
        />
      </Field>
      <input
        type="file"
        aria-label="Import file"
        accept=".csv,.xlsx"
        onChange={(e) => load(e.target.files[0])}
      />
      {err && <p className="error">{err}</p>}
      {busy && "Reading contacts…"}
      {rows.length > 0 && (
        <>
          <b>
            {out.added.length} new · {out.duplicates} duplicates · {out.invalid}{" "}
            invalid
          </b>
          <p>
            {out.added.filter((c) => c.consent).length} with invite permission ·{" "}
            {out.added.filter((c) => c.marketing).length} with campaign
            permission. Each new contact starts a lead and a follow-up. No
            messages will be sent.
          </p>
          <button
            disabled={!out.added.length}
            className="primary"
            onClick={() =>
              act({
                action: "import",
                rows: out.added.map((r) => ({ ...r, phone: "+" + r.phone })),
                audience,
              })
            }
          >
            Import {out.added.length} contacts
          </button>
        </>
      )}
    </div>
  );
}
function Share({ url, copy }) {
  const [qr, show] = useState("");
  useEffect(() => {
    QRCode.toDataURL(url, { width: 230, margin: 2 }).then(show);
  }, [url]);
  return (
    <div className="stack">
      <p className="url">{url}</p>
      {qr && <img width="202" src={qr} alt="Scan this invitation" />}
      <button onClick={() => copy(url)}>
        <Copy />
        Copy link
      </button>
      {navigator.share && (
        <button onClick={() => navigator.share({ url }).catch(() => {})}>
          Share link
        </button>
      )}
    </div>
  );
}
function App() {
  const [db, set] = useState(),
    [page, view] = useState(0),
    [modal, show] = useState(""),
    [err, error] = useState(""),
    [busy, wait] = useState(false),
    [toast, tell] = useState(""),
    [q, find] = useState(""),
    [filter, choose] = useState("All stages"),
    [start, move] = useState(0),
    [period, range] = useState("Last 14 days"),
    [side, menu] = useState(false),
    [selected, pick] = useState(""),
    [history, logs] = useState([]),
    [stage, shift] = useState(""),
    [groupId, group] = useState(""),
    [consent, permission] = useState(false);
  const [editing, edit] = useState(null);
  const [limits, setLimits] = useState({});
  const [wa, setWa] = useState("Personal messaging"),
    [initial, prepare] = useState({}),
    [marketing, setMarketing] = useState(false);
  const historyToken = useRef(0);
  function reloadHistory(x) {
    const seq = ++historyToken.current;
    api("history/" + x.id)
      .then((a) => {
        if (seq === historyToken.current) logs(a);
      })
      .catch((e) => error(e.message));
  }
  const enquiry = new URLSearchParams(location.search).get("enquiry");
  const timer = useRef(),
    boot = useRef(false);
  const note = (s) => {
    tell(s);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => tell(""), 3500);
  };
  function open(m) {
    error("");
    show(m);
  }
  function close() {
    open("");
  }
  function go(i) {
    view(i);
    if (i === 6) setWa("Personal messaging");
    find("");
    choose("All stages");
    move(0);
    menu(false);
    close();
    window.scrollTo(0, 0);
  }
  const [problem, reportProblem] = useState("");
  async function load() {
    const state = await api("state");
    reportProblem("");
    set(state);
    return state;
  }
  useEffect(() => {
    if (enquiry || boot.current) return;
    if (new URLSearchParams(location.search).get("chat") === "1") {
      prepare({});
      open("Monga");
    }
    if (new URLSearchParams(location.search).get("screen") === "1") {
      prepare({ screen: true });
      open("Monga");
    }
    if (new URLSearchParams(location.search).get("settings") === "ai") view(8);
    if (location.search.includes("tasks=1")) view(4);
    if (location.search.includes("calls=1")) view(9);
    if (new URLSearchParams(location.search).get("followups") === "1") view(7);
    const sec = new URLSearchParams(location.search).get("section");
    if (sec === "notes") view(5);
    if (sec === "directory" || sec === "leads") view(1);
    boot.current = true;
    const code = new URLSearchParams(location.search).get("code");
    if (code) {
      location.replace("/auth/callback?code=" + encodeURIComponent(code));
      return;
    }
    load().catch((e) => {
      reportProblem(e.message);
      set(null);
      note(e.message);
    });
    const key = (e) => {
      if (e.key === "Escape") {
        close();
        menu(false);
      }
    };
    document.addEventListener("keydown", key);
    return () => document.removeEventListener("keydown", key);
  }, []);
  useEffect(() => {
    if (!db) return;
    const tick = () => {
      if (!document.hidden && !modal) load().catch(() => {});
    };
    const t = setInterval(tick, 30000);
    window.addEventListener("focus", tick);
    return () => {
      clearInterval(t);
      window.removeEventListener("focus", tick);
    };
  }, [!!db, modal]);
  // Mango Calls hands off only the caller chosen by the phone owner.
  // Use the URL fragment so the number stays out of server request logs.
  useEffect(() => {
    if (enquiry) return;
    function openCallback() {
      const key = "mango.pendingCallback";
      let number = "";
      if (location.hash.startsWith("#callback=")) {
        number = new URLSearchParams(location.hash.slice(1)).get("callback")?.trim() || "";
        window.history.replaceState(null, "", location.pathname + location.search);
        if (!/^[+]?\d{6,15}$/.test(number)) return;
        if (!db) {
          try {
            sessionStorage.setItem(key, JSON.stringify({number, at: Date.now()}));
          } catch {}
          return;
        }
      }
      if (!db) return;
      try {
        const saved = JSON.parse(sessionStorage.getItem(key) || "null");
        sessionStorage.removeItem(key);
        if (!number && saved && Date.now() - saved.at < 600000) number = saved.number;
      } catch {}
      if (!number || !/^[+]?\d{6,15}$/.test(number)) return;
      const normalized = normalizePhone(number);
      const existing = normalized && db.contacts.find(person => person.phone === normalized);
      go(1);
      if (existing) {
        inspect(existing);
      } else {
        add();
        prepare({lead: {phone: number, source: "Phone", note: "Missed call · Call back"}});
      }
    }
    openCallback();
    window.addEventListener("hashchange", openCallback);
    return () => window.removeEventListener("hashchange", openCallback);
  }, [db, enquiry]);
  if (enquiry) return <Access enquiry={enquiry} />;
  if (db === undefined)
    return (
      <div className="center">
        <Logo />
      </div>
    );
  if (!db)
    return (
      <>
        <Access
          problem={problem}
          reload={async () => {
            go(0);
            await load();
          }}
        />
        {toast && <div className="toast">{toast}</div>}
      </>
    );
  const { contacts, w, spaces, events, groups, invites, tasks } = db;
  const map = new Map(contacts.map((c) => [c.id, c])),
    c = map.get(selected),
    g = groups.find((x) => x.id === groupId) || groups[0];
  const leads = contacts.filter((x) => x.stage);
  const matchesSearch = (x) =>
    x &&
    [x.name, x.city, x.phone, x.source, x.audience]
      .join(" ")
      .toLowerCase()
      .includes(q.toLowerCase());
  const list = (page === 3 ? contacts : leads).filter(
    (x) => matchesSearch(x) && (filter === "All stages" || x.stage === filter),
  );
  const due = tasks.filter((t) => dayOf(t.due) <= today());
  const periodDays = parseInt(period.split(" ")[1]);
  const signup =
    location.origin +
    "/?enquiry=" +
    w.id +
    (db.enquiryRef ? "&ref=" + encodeURIComponent(db.enquiryRef) : "");
  const queue = invites.filter((i) => i.g === g?.id);
  const pending = queue.filter(
    (i) => i.status === "Queued" || i.status === "Invited",
  );
  const known = new Set(queue.map((i) => i.c));
  const eligible = g
    ? contacts.filter((x) => matches(x, g) && !known.has(x.id))
    : [];
  const exportList = pending
    .filter((i) => i.status === "Queued")
    .map((i) => map.get(i.c))
    .filter((x) => matches(x, g));
  function exportVcard() {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(
      new Blob([vcards(exportList)], { type: "text/vcard" }),
    );
    a.download = "Mango-contacts.vcf";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }
  const shownInvites = queue.filter(
    (i) =>
      matchesSearch(map.get(i.c)) &&
      (filter === "All stages"
        ? ["Queued", "Invited"].includes(i.status)
        : i.status === filter),
  );
  async function copy(s) {
    try {
      await navigator.clipboard.writeText(s);
      note("Link copied");
    } catch {
      prompt("Copy link", s);
    }
  }
  function inspect(x) {
    if (!x) return;
    pick(x.id);
    logs([]);
    open("Personal workspace");
    reloadHistory(x);
  }
  function editContact(x) {
    pick(x.id);
    shift(x.stage);
    permission(!!x.consent);
    setMarketing(!!x.marketing);
    open("Contact details");
  }
  const ui = {
    db,
    load,
    api,
    map,
    inspect,
    editContact,
    reloadHistory,
    note,
    act,
    busy,
    go,
    ask: (p, onText) =>
      api("monga", { ...p, workspace: w.id, stream: !!onText }, onText),
    newNote: (x) => {
      edit(null);
      pick(x?.id || "");
      open("Add note");
    },
    editNote: (e) => {
      edit(e);
      pick(e.c || "");
      open("Edit note");
    },
    newTask: (x) => {
      pick(x?.id || "");
      open("Add task");
    },
    monga: (c, prompt = "", file) => {
      prepare({ c, prompt, file });
      open("Monga");
    },
    screenNote: (id, body, file) =>
      act(
        { action: "note", id, body, file, folder: "Screens" },
        id ? "lead" : "close",
      ),
    screenLead: (data) => {
      add();
      prepare({ lead: data });
    },
    manual: (c) => {
      prepare({ c, manual: true });
      open("Monga");
    },
  };
  async function act(p, after = "close") {
    if (busy) return;
    wait(true);
    error("");
    try {
      let out = await api("action", { ...p, workspace: w.id });
      const updated = await load();
      close();
      if (after === "lead") {
        const target = updated.contacts.find(
          (x) => x.id === (p.contactId || p.changes?.[0]?.id || p.id),
        );
        if (target) inspect(target);
        note("Changes saved");
      } else if (p.action === "import") {
        go(1);
        note(out.added + " leads created");
      } else if (p.action === "queue")
        note(out.added + " invitations queued. Nothing sent.");
      else if (p.action === "group") {
        group(out.id);
        move(0);
        note("Group saved");
      } else if (p.action === "workspace" || p.action === "switch") {
        group("");
        go(0);
      } else if (p.action === "lead") {
        go(1);
        note("Lead created and follow-up scheduled");
      } else if (p.action === "note" || p.action === "task") {
        if (p.id) inspect(updated.contacts.find((x) => x.id === p.id));
        note("Saved");
      } else note("Changes saved");
      return true;
    } catch (e) {
      error(e.message);
    } finally {
      wait(false);
    }
  }
  function add() {
    prepare({});
    pick("");
    shift("New");
    setMarketing(false);
    permission(false);
    open("New lead");
  }
  const createTask = (x, m = "Add task") => {
    pick(x?.id || "");
    open(m);
  };
  const submit = (fn) => (e) => {
    e.preventDefault();
    fn(form(e));
  };
  const pager = (n) =>
    n > 12 && (
      <div className="between pager">
        <button disabled={!start} onClick={() => move(start - 12)}>
          <ChevronLeft />
          Back
        </button>
        <small>
          {start + 1}–{Math.min(n, start + 12)} of {fmt(n)}
        </small>
        <button disabled={start + 12 >= n} onClick={() => move(start + 12)}>
          Next
          <ChevronRight />
        </button>
      </div>
    );
  const search = (
    <div className="search">
      <Search />
      <input
        aria-label="Search"
        placeholder="Search by name, city or phone"
        value={q}
        onChange={(e) => {
          find(e.target.value);
          move(0);
        }}
      />
    </div>
  );
  const table = (arr) => (
    <div className="scroll">
      <table>
        <thead>
          <tr>
            <th>Name</th>
            <th>Source</th>
            <th>Stage</th>
            {page !== 0 && (
              <>
                <th>City</th>
                <th>Mobile</th>
              </>
            )}
            <th>Value</th>
          </tr>
        </thead>
        <tbody>
          {arr.map((x) => (
            <tr key={x.id} onClick={() => inspect(x)}>
              <td>
                <Person c={x} />
              </td>
              <td>{x.source}</td>
              <td>
                <span className={"badge s" + stages.indexOf(x.stage)}>
                  {x.stage || "Contact"}
                </span>
              </td>
              {page !== 0 && (
                <>
                  <td>{x.city || "—"}</td>
                  <td>{x.phone || "—"}</td>
                </>
              )}
              <td>{cash(x.amount)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {!arr.length && <p className="empty">No matching contacts</p>}
    </div>
  );
  const taskList = (arr) =>
    arr.length ? (
      arr.map((t) => (
        <div className="task row" key={t.id}>
          <button
            disabled={busy}
            className="box"
            aria-label={"Complete " + t.title}
            onClick={() => act({ action: "done", id: t.id })}
          />
          <button
            className="clear"
            onClick={() => (t.c ? inspect(map.get(t.c)) : go(4))}
          >
            <b>{t.title}</b>
            <small>{map.get(t.c)?.name}</small>
          </button>
          <small className={new Date(t.due) < new Date() ? "late" : ""}>
            {dayOf(t.due) !== today() ? date(t.due) + " · " : ""}
            {time(t.due)}
          </small>
        </div>
      ))
    ) : (
      <p className="empty">You're all caught up.</p>
    );
  const isEdit = modal === "Contact details";
  return (
    <div className={"shell " + (side ? "toggled" : "")}>
      {side && <div className="mask" onClick={() => menu(false)} />}
      <aside>
        <Logo />
        <button className="switch" onClick={() => open("Businesses")}>
          <span className="business">
            <Building2 />
          </span>
          <b>{w.name}</b>
          <ChevronsUpDown />
        </button>
        {[0,1,2,3,9,4,5,6,7,8].map((i) => {const s=menus[i];return (
          <React.Fragment key={s}>
            {(i === 0 || i === 4) && <h5>{i ? "WORKSPACE" : "SALES"}</h5>}
            <button
              className={
                "nav " + (i === page ? "active " : "") + (i === 8 ? "push" : "")
              }
              onClick={() => go(i)}
            >
              {React.createElement(icons[i])}
              {s}
              {i === 4 && !!due.length && <em>{due.length}</em>}
            </button>
          </React.Fragment>
        )})}
        <button className="user" onClick={() => open("Account")}>
          <span className="avatar color0">{w.name[0]}</span>
          <div>
            <b>My account</b>
            <small>{db.role==="caller"?"Team caller":"Workspace owner"}</small>
          </div>
          <ChevronRight />
        </button>
      </aside>
      <main>
        <header className="between">
          <div className="row">
            <button
              className="plain"
              aria-label="Menu"
              onClick={() => menu(!side)}
            >
              <PanelLeft />
            </button>
            <span className="sep" />
            <b>{menus[page]}</b>
          </div>
          <div className="row">
            <button
              className="plain"
              aria-label="Search contacts"
              onClick={() => {
                go(3);
                setTimeout(
                  () => document.querySelector(".search input")?.focus(),
                  60,
                );
              }}
            >
              <Search />
            </button>
            <button className="avatar color0" onClick={() => open("Account")}>
              {w.name.slice(0, 1)}
            </button>
          </div>
        </header>
        <article>
          <div className="heading between">
            <div>
              <h1>{page ? menus[page] : "Sales overview"}</h1>
              <p>
                {
                  [
                    date(today(), {
                      weekday: "long",
                      day: "numeric",
                      month: "long",
                      year: "numeric",
                    }),
                    "Manage enquiries from first contact to closing.",
                    "Move deals through your sales process.",
                    "Manage contacts across your business.",
                    "Your upcoming work in India time.",
                    "Workspace notes and contact history.",
                    "Manage conversations, reusable pitches and group invitations.",
                    "Connect WhatsApp and work with Monga on your screen.",
                    "Manage your business and automation defaults.",
                    "Review business calls and follow up with customers.",
                  ][page]
                }
              </p>
            </div>
            <div className="row">
              {!page && (
                <div className="calendar">
                  <CalendarDays />
                  <Select
                    values={["Last 7 days", "Last 14 days", "Last 30 days"]}
                    value={period}
                    set={range}
                  />
                </div>
              )}
              {[1, 3, 6].includes(page) && (
                <button onClick={() => open("Import contacts")}>
                  <Upload />
                  Import
                </button>
              )}
              {page === 1 && (
                <button onClick={() => open("Enquiry form")}>
                  <Link />
                  Enquiry form
                </button>
              )}
              {page < 7 && (page !== 6 || wa === "Groups") && (
                <button
                  className="primary"
                  onClick={() =>
                    page === 6
                      ? open("Add group")
                      : page === 4
                        ? createTask()
                        : page === 5
                          ? ui.newNote()
                          : add()
                  }
                >
                  <Plus />
                  {page === 6
                    ? "Add group"
                    : page === 4
                      ? "Add task"
                      : page === 5
                        ? "Add note"
                        : "New lead"}
                </button>
              )}
            </div>
          </div>
          {err && !modal && <p className="error">{err}</p>}
          {!page && (
            <>
              <Stats leads={leads} days={periodDays} />
              <div className="lower">
                <section className="listing">
                  <div className="between">
                    <h2>Recent leads</h2>
                    <button className="text" onClick={() => go(1)}>
                      View all <ArrowRight />
                    </button>
                  </div>
                  {table(leads.slice(0, 6))}
                </section>
                <section className="listing">
                  <div className="between">
                    <h2>Upcoming tasks</h2>
                    <button className="text" onClick={() => go(4)}>
                      View all <ArrowRight />
                    </button>
                  </div>
                  {taskList(tasks.slice(0, 5))}
                </section>
              </div>
            </>
          )}
          {[1, 3].includes(page) && (
            <section className="listing">
              <div className="between">
                {search}
                <Select
                  values={["All stages", ...stages]}
                  value={filter}
                  set={(s) => {
                    choose(s);
                    move(0);
                  }}
                />
                <b>{fmt(list.length)} records</b>
              </div>
              {table(list.slice(start, start + 12))}
              {pager(list.length)}
            </section>
          )}
          {page === 2 && (
            <>
              <div>{search}</div>
              <div className="board">
                {stages.map((s, i) => {
                  let items = list.filter((x) => x.stage === s);
                  return (
                    <div key={s}>
                      <div className="between">
                        <span className={"badge s" + i}>
                          {s} · {items.length}
                        </span>
                        <b>{cash(money(items))}</b>
                      </div>
                      {items.slice(0, limits[s] || 40).map((x) => (
                        <section key={x.id}>
                          <button className="clear" onClick={() => inspect(x)}>
                            <Person c={x} />
                            {x.draft && <p style={{color:"#177354",margin:"8px 0"}}>Follow-up ready · {x.draft.slice(0,90)}{x.draft.length>90?"…":""}</p>}
                            {tasks.filter(t=>t.c===x.id).slice(0,1).map(t=>(
                              <p key={t.id}><b>{t.title}</b><br/>{date(t.due)} · {time(t.due)}</p>
                            ))}
                            <p>
                              {x.source} · {cash(x.amount)}
                            </p>
                          </button>
                          <Select
                            label={"Move " + x.name}
                            values={stages}
                            value={s}
                            set={(stage) => {
                              if (stage === "Lost") {
                                editContact(x);
                                shift(stage);
                              } else
                                act({
                                  ...x,
                                  phone: x.phone ? "+" + x.phone : "",
                                  action: "edit",
                                  stage,
                                });
                            }}
                          />
                        </section>
                      ))}
                      {items.length > (limits[s] || 40) && (
                        <button
                          onClick={() =>
                            setLimits({
                              ...limits,
                              [s]: (limits[s] || 40) + 40,
                            })
                          }
                        >
                          Show more
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </>
          )}
          {page === 4 && <Tasks ui={ui} />}
          {page === 5 && <Notes ui={ui} />}
          {page === 6 && <Hub ui={ui} tab={wa} set={setWa} />}
          {page === 6 && wa === "Groups" && (
            <>
              <section className="pad">
                <h2>WhatsApp invitations</h2>
                <p>
                  Create a group in WhatsApp and paste its invite link here.
                  Share a QR code or prepare chats for opted-in contacts. You
                  tap Send in WhatsApp and verify joins yourself. Group counts
                  include admins.
                </p>
                {groups.length > 0 && (
                  <div className="row wrap">
                    {groups.map((x) => (
                      <button
                        className={x.id === g.id ? "selected" : ""}
                        key={x.id}
                        onClick={() => {
                          group(x.id);
                          find("");
                          choose("All stages");
                          move(0);
                        }}
                      >
                        {x.name} · {x.count}/1,024
                      </button>
                    ))}
                  </div>
                )}
              </section>
              {g && (
                <>
                  <section className="pad">
                    <div className="between">
                      <h2>{g.name}</h2>
                      <div className="row">
                        <button onClick={() => open("Edit group")}>Edit</button>
                        <button onClick={() => open("Group invitation")}>
                          Link & QR
                        </button>
                      </div>
                    </div>
                    <p>
                      {g.city || "All cities"} · {g.audience || "All types"} ·{" "}
                      {g.count} confirmed members · {pending.length} pending
                      invitations
                    </p>
                    <p>
                      {eligible.length} additional contacts with invite
                      permission. Each pending invitation reserves one place in
                      Mango. Check the group in WhatsApp before sending.
                    </p>
                    <button
                      className="primary"
                      disabled={
                        busy ||
                        !eligible.length ||
                        g.count + pending.length >= 1024
                      }
                      onClick={() => act({ action: "queue", g: g.id })}
                    >
                      Prepare{" "}
                      {Math.max(
                        0,
                        Math.min(
                          eligible.length,
                          1024 - g.count - pending.length,
                        ),
                      )}{" "}
                      invitations
                    </button>
                    {exportList.length > 0 && (
                      <>
                        <button onClick={exportVcard}>
                          <Download />
                          Export {exportList.length} queued contacts (.vcf)
                        </button>
                        <p>
                          Optional · Import the file into your device’s Contacts
                          app to save numbers together. This does not add
                          members to WhatsApp. Protect the file and delete it
                          after use.
                        </p>
                      </>
                    )}
                  </section>
                  <section className="listing">
                    <div className="between">
                      <h2>Invitations</h2>
                      {search}
                      <Select
                        values={[
                          "Pending",
                          "Queued",
                          "Invited",
                          "Joined",
                          "Skipped",
                        ]}
                        value={filter === "All stages" ? "Pending" : filter}
                        set={(v) => {
                          move(0);
                          choose(v === "Pending" ? "All stages" : v);
                        }}
                      />
                    </div>
                    {shownInvites.slice(start, start + 12).map((i) => {
                      let x = map.get(i.c),
                        mark = (status) =>
                          act({ action: "invite", status, g: g.id, id: i.c });
                      return (
                        <div className="between invite" key={x.id}>
                          <button className="clear" onClick={() => inspect(x)}>
                            <Person c={x} />
                            <small>
                              {x.phone} · {i.status}
                            </small>
                          </button>
                          <div className="row wrap">
                            {i.status === "Queued" &&
                              g.count < 1024 &&
                              matches(x, g) && (
                                <>
                                  <a
                                    className="button"
                                    target="_blank"
                                    rel="noreferrer"
                                    href={
                                      "https://wa.me/" +
                                      x.phone +
                                      "?text=" +
                                      encodeURIComponent(
                                        "Namaste " +
                                          x.name +
                                          "! " +
                                          w.name +
                                          " invites you to join " +
                                          g.name +
                                          ". Group members may see your phone number. Join if interested: " +
                                          g.url,
                                      )
                                    }
                                  >
                                    Open chat <ExternalLink />
                                  </a>
                                  <button onClick={() => mark("Invited")}>
                                    Mark sent
                                  </button>
                                </>
                              )}
                            {i.status === "Invited" && (
                              <button onClick={() => mark("Joined")}>
                                Confirm joined
                              </button>
                            )}
                            {["Queued", "Invited"].includes(i.status) && (
                              <button onClick={() => mark("Skipped")}>
                                Skip
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                    {!shownInvites.length && (
                      <p className="empty">No invitations in this view.</p>
                    )}
                    {pager(shownInvites.length)}
                  </section>
                </>
              )}
            </>
          )}
          {page===9 && <Calls key={w.id} ui={ui}/>}
          {page === 7 && (
            <Tools key={w.id} ui={ui}
              screen={() => {prepare({screen:true});open("Monga");}}
              copyAddress={() => copy(location.origin + "/?screen=1")} />
          )}
          {page===8 && db.role==="caller" && <section className="pad"><h2>Team caller</h2><p>Workspace settings and device keys are managed by the owner.</p><button onClick={()=>open("Businesses")}>Switch business</button></section>}
          {page === 8 && db.role!=="caller" && (
            <div className="cards">
              {db.relational && db.role==="owner"&&<Team key={"team"+w.id} ui={ui}/>}
              <ApiKeySettings key={"key" + w.id} ui={ui} />
              <Brain key={w.id} ui={ui} />
              <section className="pad">
                <h2>Sales automation</h2>
                <p>
                  Each new lead and stage change schedules a follow-up. Won and
                  lost deals close their open tasks.
                </p>
                <form
                  onSubmit={submit((p) => act({ ...p, action: "settings" }))}
                >
                  <Field
                    label="Business name"
                    name="name"
                    defaultValue={w.name}
                    required
                  />
                  <Field label="Follow-up after">
                    <select name="delay" defaultValue={w.delay}>
                      {[1, 12, 24, 48, 72].map((h) => (
                        <option key={h} value={h}>
                          {h} hours
                        </option>
                      ))}
                    </select>
                  </Field>
                  <button className="primary">Save settings</button>
                </form>
              </section>
              <section className="pad">
                <h2>Enquiry form</h2>
                <p>
                  Each submission creates or updates a lead. This private
                  preview only opens for its owner. Use a public deployment
                  before sharing.
                </p>
                <button onClick={() => open("Enquiry form")}>
                  Open form details
                </button>
                <button onClick={() => open("Businesses")}>
                  Manage businesses
                </button>
                <button onClick={() => open("Account")}>Account</button>
              </section>
            </div>
          )}
        </article>
      </main>
      <button
        className="monga-fab"
        aria-label="Open Monga"
        onClick={() => ui.monga()}
      >
        <Sparkles />
        Monga
      </button>
      {modal && (
        <Dialog key={modal + selected} title={modal} close={close}>
          {modal === "Personal workspace" && c && (
            <Personal key={c.version} ui={ui} c={c} history={history} />
          )}
          {modal === "Monga" && <Monga ui={ui} initial={initial} />}
          {modal === "Add task" && <TaskEditor ui={ui} selected={selected} />}
          {["Add note", "Edit note"].includes(modal) && (
            <NoteEditor ui={ui} selected={selected} item={editing} />
          )}
          {modal === "Account" && (
            <div className="stack">
              <p>
                Signed in as {db.email}. Your account opens your saved
                businesses.
              </p>
              <button
                className="primary"
                onClick={async () => {
                  await api("access", { action: "logout" });
                  for (const k of Object.keys(sessionStorage))
                    if (k.startsWith("note/") || k.startsWith("monga/"))
                      sessionStorage.removeItem(k);

                  go(0);
                  set(null);
                }}
              >
                <LogOut />
                Sign out
              </button>
              <button
                type="button"
                onClick={() => {
                  close();
                  navigate("/");
                }}
              >
                Back to landing page
              </button>
            </div>
          )}
          {modal === "Businesses" && (
            <div className="stack">
              {spaces.map((s) => (
                <button
                  key={s.id}
                  onClick={() => act({ action: "switch", id: s.id })}
                >
                  {s.name}
                  {w.id === s.id && <Check />}
                </button>
              ))}
              <form
                onSubmit={submit((p) => act({ ...p, action: "workspace" }))}
              >
                <Field label="New business" name="name" required />
                <button>Create workspace</button>
              </form>
            </div>
          )}
          {modal === "Enquiry form" && (
            <>
              <p>This link requires preview access until deployed publicly.</p>
              <Share url={signup} copy={copy} />
              <a href={signup} target="_blank" rel="noreferrer">
                Preview enquiry form ↗
              </a>
            </>
          )}
          {modal === "Group invitation" && <Share url={g.url} copy={copy} />}
          {modal === "Import contacts" && (
            <Importer contacts={contacts} act={act} />
          )}
          {["Add group", "Edit group"].includes(modal) && (
            <form
              onSubmit={submit((p) =>
                act({
                  ...p,
                  action: "group",
                  id: modal === "Edit group" ? g.id : undefined,
                }),
              )}
            >
              <Field
                label="Group name"
                name="name"
                defaultValue={modal === "Edit group" ? g.name : ""}
                required
              />
              <Field
                label="WhatsApp group invite link"
                name="url"
                defaultValue={modal === "Edit group" ? g.url : ""}
                required
                type="url"
              />
              <div className="pair">
                <Field
                  label="City (optional)"
                  name="city"
                  defaultValue={modal === "Edit group" ? g.city : ""}
                />
                <Field label="Contact type">
                  <select
                    name="audience"
                    defaultValue={modal === "Edit group" ? g.audience : ""}
                  >
                    <option value="">All types</option>
                    {contactTypes.map(type => <option key={type}>{type}</option>)}
                  </select>
                </Field>
              </div>
              <Field
                label="Members including admins"
                type="number"
                min={1}
                max={1024}
                required
                name="count"
                defaultValue={modal === "Edit group" ? g.count : 1}
              />
              <p>
                Use WhatsApp to check the link and current count. Invitations
                stay pending until you update them.
              </p>
              <button className="primary">Save group</button>
            </form>
          )}
          {(modal === "New lead" || isEdit) && (
            <>
              <form
                onSubmit={submit((p) =>
                  act({
                    ...p,
                    stage,
                    consent,
                    marketing,
                    action: isEdit ? "edit" : "lead",
                    id: c?.id,
                    version: c?.version,
                  }),
                )}
              >
                <Field
                  label="Full name"
                  required
                  name="name"
                  defaultValue={c?.name ?? initial.lead?.name}
                />
                <div className="pair">
                  <Field
                    label="Mobile (+country code)"
                    type="tel"
                    name="phone"
                    defaultValue={
                      c?.phone ? "+" + c.phone : initial.lead?.phone || ""
                    }
                    onChange={() => {
                      permission(false);
                      setMarketing(false);
                    }}
                  />
                  <Field
                    label="City"
                    name="city"
                    defaultValue={c?.city ?? initial.lead?.city}
                  />
                </div>
                <div className="pair">
                  <Field label="Contact type">
                    <select name="audience" defaultValue={c?.audience}>
                      {contactTypes.map(type => <option key={type}>{type}</option>)}
                    </select>
                  </Field>
                  <Field
                    label="Deal value (₹)"
                    type="number"
                    min={0}
                    name="amount"
                    defaultValue={c?.amount || 0}
                  />
                </div>
                {isEdit ? (
                  <Field label="Deal stage">
                    <select
                      value={stage}
                      onChange={(e) => shift(e.target.value)}
                    >
                      {!c?.stage && <option value="">Contact only</option>}
                      {stages.map((s) => (
                        <option key={s}>{s}</option>
                      ))}
                    </select>
                  </Field>
                ) : (
                  <>
                    <Field label="Source">
                      <select name="source" defaultValue={initial.lead?.source}>
                        {sources.map((s) => (
                          <option key={s}>{s}</option>
                        ))}
                      </select>
                    </Field>
                    <Field label="First note">
                      <textarea name="note" defaultValue={initial.lead?.note} />
                    </Field>
                  </>
                )}
                {stage === "Lost" && c?.stage !== "Lost" && (
                  <Field label="Reason lost" name="reason" required />
                )}
                <label className="check">
                  <input
                    type="checkbox"
                    checked={consent}
                    onChange={(e) => permission(e.target.checked)}
                  />
                  Permission recorded for WhatsApp group invitations
                </label>
                <label className="check">
                  <input
                    type="checkbox"
                    checked={marketing}
                    onChange={(e) => setMarketing(e.target.checked)}
                  />
                  Separate permission for WhatsApp campaigns
                </label>
                <Field
                  label="Tags (comma separated)"
                  name="tags"
                  defaultValue={c?.tags}
                />
                <button disabled={busy} className="primary">
                  {isEdit ? "Save changes" : "Create lead"}
                </button>
              </form>
            </>
          )}
          {err && <p className="error">{err}</p>}
        </Dialog>
      )}
      {toast && <div className="toast">{toast}</div>}
    </div>
  );
}

const POLICY_PATHS = new Set([
  "/privacy",
  "/terms",
  "/refund",
  "/shipping",
  "/contact",
]);

function isWorkspaceRoute(pathname, search) {
  if (pathname === "/workspace" || pathname.startsWith("/workspace/")) {
    return true;
  }
  const params = new URLSearchParams(search);
  return (
    params.has("enquiry") ||
    params.has("chat") ||
    params.has("screen") ||
    params.has("settings") ||
    params.has("tasks") ||
    params.has("calls") ||
    params.has("followups") ||
    params.has("code") ||
    params.has("login")
  );
}

function Root() {
  const route = useRoute();
  const [pathname, rawSearch = ""] = route.split("?");
  const search = rawSearch ? `?${rawSearch}` : "";
  const showPolicy = POLICY_PATHS.has(pathname);
  const showWorkspace = !showPolicy && isWorkspaceRoute(pathname, search);

  useEffect(() => {
    if (showPolicy) {
      document.title = "Policies · Mango People";
    } else if (showWorkspace) {
      document.title = "Mango · Business workspace";
    } else {
      document.title = "Mango People — Great ideas. Better together.";
    }
  }, [showPolicy, showWorkspace]);

  if (showPolicy) {
    return <PolicyPage pathname={pathname} />;
  }
  if (showWorkspace) {
    return (
      <div className="mango-workspace">
        <App />
      </div>
    );
  }
  return <LandingPageClient />;
}

createRoot(document.getElementById("root")).render(<Root />);
