import React, { useEffect, useState } from "react";
import {
  Phone,
  Smartphone,
  RefreshCw,
  PhoneMissed,
  PhoneIncoming,
  PhoneOutgoing,
} from "lucide-react";
import { prioritize } from "../intelligence.js";
import { today } from "./core";
import "./calls.css";

export function Team({ ui }) {
  const [members, setMembers] = useState([]),
    [email, change] = useState("");
  const workspace = ui.db.w.id;
  async function send(action, value) {
    try {
      const result = await ui.api("team", { workspace, action, value });
      setMembers(result.members);
      change("");
    } catch (e) {
      ui.note(e.message);
    }
  }
  useEffect(() => {
    send("list");
  }, [workspace]);
  return (
    <section className="pad">
      <h2>Calling team</h2>
      <p>
        Add a colleague after their first Google sign-in. Callers can view
        business contacts and edit leads, tasks and lead notes. Personal notes
        stay private. They can switch businesses from the sidebar.
      </p>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          send("add", email);
        }}
      >
        <input
          required
          type="email"
          value={email}
          placeholder="Colleague’s email"
          onChange={(e) => change(e.target.value)}
        />
        <button>Add caller</button>
      </form>
      {members.map((m) => (
        <div className="between" key={m.account}>
          <span style={{ overflowWrap: "anywhere" }}>{m.email}</span>
          {m.role === "owner" ? (
            <small>Owner</small>
          ) : (
            <button onClick={() => send("remove", m.account)}>Remove</button>
          )}
        </div>
      ))}
    </section>
  );
}

function Pair({ ui, devices, refresh }) {
  const [name, change] = useState(""),
    [token, set] = useState(""),
    [busy, wait] = useState(false);
  async function manage(action, id) {
    wait(true);
    try {
      const r = await ui.api("devices", {
        action,
        id,
        name,
        workspace: ui.db.w.id,
      });
      set(r.token || "");
      change("");
      refresh();
    } catch (e) {
      ui.note(e.message);
    } finally {
      wait(false);
    }
  }
  return (
    <section className="pad">
      <h2>Link a business phone</h2>
      <p>
        Install Mango Calls on the Android phone that receives enquiries. Allow
        call history, tap Sync and choose a business line. New call numbers,
        times, directions and durations will be shared with this workspace. A linked phone can also send reviewed notes and follow-up choices for its own synced calls.
      </p>
      {token ? (
        <>
          <label>
            Private device key · shown once
            <input readOnly value={token} onClick={(e) => e.target.select()} />
          </label>
          <div className="row wrap">
            <button
              onClick={() =>
                navigator.clipboard.writeText(token).then(
                  () => ui.note("Key copied"),
                  () => ui.note("Select the key to copy it manually"),
                )
              }
            >
              Copy device key
            </button>
            <button onClick={() => set("")}>Hide key</button>
          </div>
          <small>
            Paste into Mango Calls. Keep this key private. It expires in 90
            days.
          </small>
        </>
      ) : (
        <form
          className="call-form"
          onSubmit={(e) => {
            e.preventDefault();
            manage("pair");
          }}
        >
          <input
            value={name}
            required
            maxLength={80}
            placeholder="Business phone name"
            onChange={(e) => change(e.target.value)}
          />
          <button disabled={busy}>Create device key</button>
        </form>
      )}
      {devices.map((d) => (
        <div key={d.id} className="between">
          <span>
            {d.name} · expires {d.expires.slice(0, 10)}
          </span>
          <button disabled={busy} onClick={() => manage("revoke", d.id)}>
            Revoke
          </button>
        </div>
      ))}
    </section>
  );
}

const filters = ["All", "Missed", "Connected", "Not connected"];
const clock = new Intl.DateTimeFormat("en-IN", {
  timeZone: "Asia/Kolkata",
  hour: "numeric",
  minute: "2-digit",
});
export function Calls({ ui }) {
  const [day, setDay] = useState(today()),
    [filter, select] = useState("All"),
    [q, search] = useState(""),
    [open, toggle] = useState(false),
    [result, set] = useState({ calls: [], devices: [] }),
    [error, report] = useState(""),
    [version, bump] = useState(0);
  const refresh = () => bump((n) => n + 1);
  useEffect(() => {
    let valid = true;
    if (!day) return;
    const at = Date.parse(day + "T00:00:00+05:30");
    if (!Number.isFinite(at)) return;
    ui.api(
      "calls?after=" +
        new Date(at).toISOString() +
        "&before=" +
        new Date(at + 86400000).toISOString(),
    ).then(
      (r) => {
        if (valid) {
          set(r);
          report("");
        }
      },
      (e) => {
        if (valid) report(e.message);
      },
    );
    return () => {
      valid = false;
    };
  }, [day, version, ui.db]);
  const { calls, devices } = result;
  const rows = calls.filter((r) => {
    const c = ui.map.get(r.c);
    return (
      (filter === "All" || filter === r.status) &&
      [c?.name, c?.phone]
        .join(" ")
        .toLowerCase()
        .includes(q.trim().toLowerCase())
    );
  });
  const ready = prioritize(ui.db.contacts, ui.db.tasks)
    .filter((t) => !t.waiting && t.due)
    .slice(0, 3);
  return (
    <div className="stack">
      <section className="pad">
        <div className="row wrap">
          <input
            type="date"
            aria-label="Call date"
            style={{ width: "auto" }}
            value={day}
            onChange={(e) => setDay(e.target.value)}
          />
          <button
            onClick={async () => {
              try {
                await ui.load();
                refresh();
              } catch (e) {
                report(e.message);
              }
            }}
          >
            <RefreshCw />
            Refresh
          </button>
          {ui.db.role !== "caller" && (
            <button onClick={() => toggle(!open)}>
              <Smartphone />
              {open ? "Close setup" : "Link phone"}
            </button>
          )}
        </div>
        <div className="call-filters">
          {filters.map((f) => (
            <button
              key={f}
              aria-pressed={filter === f}
              onClick={() => select(f)}
            >
              <span>{f}</span>
              <b>
                {f === "All"
                  ? calls.length
                  : calls.filter((c) => c.status === f).length}
              </b>
            </button>
          ))}
        </div>
        <input
          placeholder="Search name or phone"
          value={q}
          onChange={(e) => search(e.target.value)}
        />
        {error && <p role="alert">{error}</p>}
      </section>
      {open && <Pair ui={ui} devices={devices} refresh={refresh} />}
      {ready.length > 0 && ui.db.brain.enabled && (
        <section className="pad">
          <h2>Monga · Due now</h2>
          {ready.map((r) => (
            <div className="call-row" key={r.id}>
              <button
                className="text"
                onClick={() => ui.inspect(ui.map.get(r.id))}
              >
                {r.name}
              </button>
              <span>{r.title}</span>
              <small>
                {r.reason}
                {r.history
                  ? " · Source wins " + r.history.won + "/" + r.history.n
                  : ""}
              </small>
            </div>
          ))}
        </section>
      )}
      <section className="pad">
        <h2>Call history</h2>
        {!rows.length && (
          <p>
            {calls.length
              ? "No calls match these filters."
              : "No calls for this day. Only new calls from linked phones appear here."}
          </p>
        )}
        {rows.map((r) => {
          const c = ui.map.get(r.c);
          const Icon =
            r.status === "Missed"
              ? PhoneMissed
              : r.direction === "out"
                ? PhoneOutgoing
                : PhoneIncoming;
          return (
            <div className="call-row" key={r.id}>
              <button
                className="text"
                disabled={!c}
                onClick={() => ui.inspect(c)}
              >
                <span>{c?.name || "Refresh contacts"}{c?.phone && c.name!=="+"+c.phone && <small style={{display:"block"}}>+{c.phone}</small>}{c?.draft && <small style={{display:"block",color:"#177354"}}>Follow-up ready</small>}</span>
              </button>
              <span className="row">
                <Icon />
                {r.status}
              </span>
              <small>
                {clock.format(new Date(r.at))} · {r.seconds}s
              </small>
              {c?.phone && (
                <a className="button" href={"tel:+" + c.phone}>
                  <Phone />
                  Call back
                </a>
              )}
            </div>
          );
        })}
        <small>
          {calls.length === 500 ? "Latest 500 calls shown. " : ""}IST ·
          Connected means the phone recorded a positive duration. Voicemail may
          count.
        </small>
      </section>
    </div>
  );
}
