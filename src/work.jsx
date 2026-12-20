import { greeting } from "./greeting";
import { Screen } from "./Screen";
import React, { useState, useEffect, useRef } from "react";
import {
  Copy,
  RotateCcw,
  SquarePen,
  ArrowUp,
  Lightbulb,
  ChartColumn,
  Phone,
  MessageCircle,
  MessageSquare,
  Mic,
  Paperclip,
  Sparkles,
  Pin,
  ArrowRight,
  CalendarDays,
  Check,
  Clock3,
  Bell,
  FileText,
  Square,
  Send,
  Settings,
  Plus,
  UsersRound,
  NotebookPen,
  Pencil,
  ChevronRight,
  CalendarCheck,
  ContactRound,
  MessagesSquare,
  LayoutTemplate,
  Megaphone,
  Users,
  ClipboardCheck,
  FileUp,
  ArrowLeft,
  ArrowUpRight,
} from "lucide-react";
import { stages, closed, today } from "./core";
import { channels, localTime, iso, draftFor, personalize } from "./recipes";
const local = (d) =>
  new Date(d).toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
    timeZone: "Asia/Kolkata",
  });
const fields = (e) => Object.fromEntries(new FormData(e.currentTarget));
const submit = (fn) => (e) => {
  e.preventDefault();
  fn(fields(e));
};
function Tabs({ items, value, set }) {
  return (
    <div className="pills">
      {items.map((k) => (
        <button
          type="button"
          key={k}
          className={value === k ? "on" : ""}
          onClick={() => set(k)}
        >
          {k}
        </button>
      ))}
    </div>
  );
}
function ContactSelect({ ui, value, set, empty = "Choose contact" }) {
  const [query, find] = useState("");
  const filtered = ui.db.contacts
    .filter((c) =>
      [c.name, c.phone, c.city]
        .join(" ")
        .toLowerCase()
        .includes(query.toLowerCase()),
    )
    .slice(0, 100);
  if (value && !filtered.find((x) => x.id === value) && ui.map.has(value))
    filtered.unshift(ui.map.get(value));
  return (
    <div className="picker">
      {ui.db.contacts.length > 100 && (
        <input
          placeholder="Find a contact"
          value={query}
          onChange={(e) => find(e.target.value)}
        />
      )}
      <select
        aria-label="Choose contact"
        value={value}
        onChange={(e) => set(e.target.value)}
      >
        <option value="">{empty}</option>
        {filtered.map((c) => (
          <option key={c.id} value={c.id}>
            {c.name} · {c.phone || c.city}
          </option>
        ))}
      </select>
    </div>
  );
}
export function FileLink({ item }) {
  if (!item?.filename) return null;
  const path = "/api/file/" + item.id;
  return item.mime.startsWith("audio/") ? (
    <audio controls src={path} />
  ) : (
    <a href={path} download>
      <Paperclip />
      {item.filename}
    </a>
  );
}
function Capture({ ui, file, set, onText, voiceOnly = false }) {
  const [rec, start] = useState(null),
    [loading, wait] = useState(false),
    [err, fail] = useState(""),
    input = useRef(),
    stream = useRef();
  useEffect(
    () => () => stream.current?.getTracks().forEach((t) => t.stop()),
    [],
  );
  async function load(f) {
    if (!f) return;
    fail("");
    if (f.size > 8388608) return fail("Choose a file smaller than 8 MB.");
    const reader = new FileReader();
    reader.onload = () =>
      set({
        mime: f.type.split(";")[0],
        name: f.name,
        data: reader.result.split(",")[1],
      });
    reader.readAsDataURL(f);
  }
  async function mic() {
    if (rec) {
      rec.stop();
      return;
    }
    try {
      stream.current = await navigator.mediaDevices.getUserMedia({
        audio: true,
      });
      const recorder = new MediaRecorder(stream.current),
        parts = [];
      recorder.ondataavailable = (e) => parts.push(e.data);
      recorder.onstop = () => {
        stream.current.getTracks().forEach((t) => t.stop());
        start(null);
        load(
          new File(
            parts,
            [recorder.mimeType.includes("mp4") ? "voice.mp4" : "voice.webm"],
            { type: recorder.mimeType },
          ),
        );
      };
      recorder.start();
      start(recorder);
      fail("");
    } catch {
      fail("Allow microphone access or attach a recording.");
    }
  }
  async function extract() {
    wait(true);
    fail("");
    try {
      const out = await ui.ask({
        mode: "Transcription",
        file,
        prompt:
          "Transcribe the attached voice note or extract the visible text without inventing missing content.",
      });
      onText(out.transcript || out.answer);
    } catch (e) {
      fail(e.message);
    } finally {
      wait(false);
    }
  }
  return (
    <div className="media">
      <input
        hidden
        type="file"
        ref={input}
        accept={
          voiceOnly
            ? "audio/*"
            : "image/jpeg,image/png,image/webp,.pdf,.doc,.docx,.txt,audio/*"
        }
        onChange={(e) => {
          load(e.target.files[0]);
          e.target.value = "";
        }}
      />
      <div className="row wrap">
        <button type="button" onClick={mic}>
          {rec ? <Square /> : <Mic />}
          {rec ? "Stop recording" : "Voice"}
        </button>
        <button type="button" onClick={() => input.current.click()}>
          <Paperclip />
          {voiceOnly ? "Audio" : "Attach file"}
        </button>
        {file && (
          <>
            <button type="button" onClick={() => set(null)}>
              Remove
            </button>
            <button type="button" disabled={loading} onClick={extract}>
              <Sparkles />
              {loading ? "Reading…" : "Read with Gemini"}
            </button>
          </>
        )}
      </div>
      {file && (
        <small>
          {file.name} · AI actions send this file to Gemini when connected.
        </small>
      )}
      {err && <p className="error">{err}</p>}
    </div>
  );
}
function Actions({ ui, c, message, short = false, onOpen }) {
  const text = message ?? draftFor(c, ui.db.w);
  const track = (channel) => {
    ui.api("action", {
      workspace: ui.db.w.id,
      action: "interaction",
      id: c.id,
      channel,
      status: "Opened",
    })
      .then(() => {
        if (onOpen) onOpen(channel);
      })
      .catch(() =>
        ui.note("Could not record the shortcut. Log the result manually."),
      );
  };
  return (
    <div className="row wrap actions">
      {Object.keys(channels).map((ch, i) => {
        const Icon = [Phone, MessageCircle, MessageSquare][i];
        const label = ch + " · " + c.name;
        const href = [
          "tel:+" + c.phone,
          "https://wa.me/" + c.phone + "?text=" + encodeURIComponent(text),
          "sms:+" +
            c.phone +
            (/iPad|iPhone|Macintosh/.test(navigator.userAgent) ? "&" : "?") +
            "body=" +
            encodeURIComponent(text),
        ][i];
        return c.phone ? (
          <a
            key={ch}
            aria-label={label}
            title={label}
            className={"button " + ch}
            href={href}
            target={i === 1 ? "_blank" : undefined}
            rel="noreferrer"
            onClick={() => track(ch)}
          >
            <Icon />
            {!short && ch}
          </a>
        ) : null;
      })}
      {!c.phone && (
        <button onClick={() => ui.editContact(c)}>Add mobile number</button>
      )}
    </div>
  );
}
function Pitch({ ui, c, template = "", suggest }) {
  const [text, set] = useState(
    template ? personalize(template, c, ui.db.w) : draftFor(c, ui.db.w),
  );
  return (
    <div className="stack compact">
      <div className="between">
        <b>Next message</b>
        <button
          className="text"
          onClick={() =>
            ui.monga(
              c,
              "Prepare my next pitch based on the latest customer reply and commitments.",
            )
          }
        >
          {" "}
          <Sparkles />
          Ask Monga
        </button>
      </div>
      <textarea
        aria-label="Next message"
        value={text}
        onChange={(e) => set(e.target.value)}
      />
      <Actions
        ui={ui}
        c={c}
        message={text}
        onOpen={(ch) => suggest?.(ch, text)}
      />
      <small>
        Review and send in your app. Confirm the outcome here afterwards.
      </small>
    </div>
  );
}
function Entry({ ui, c, channel, setChannel, initial }) {
  const [status, setStatus] = useState(channels[channel][0]),
    [body, setBody] = useState(initial || ""),
    [file, attach] = useState(null);
  async function save(p, analyse) {
    const ok = await ui.act(
      {
        action: "interaction",
        id: c.id,
        status,
        channel,
        body,
        file,
        due: iso(p.due),
        title: p.title,
      },
      "lead",
    );
    if (ok && analyse)
      ui.monga(
        c,
        "Review the conversation I just saved. Update memory and draft the next pitch. Propose the next task and stage only if justified.",
        file,
      );
  }
  return (
    <form
      className="compact"
      onSubmit={(e) => {
        e.preventDefault();
        save(fields(e), e.nativeEvent.submitter.value === "analyse");
      }}
    >
      <h3>Log conversation</h3>
      <div className="pair">
        <label>
          Channel
          <select value={channel} onChange={(e) => setChannel(e.target.value)}>
            {Object.keys(channels).map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        </label>
        <label>
          Outcome
          <select
            value={status}
            onChange={(e) => {
              if (e.target.value === "Replied" && body === initial) setBody("");
              setStatus(e.target.value);
            }}
          >
            {channels[channel].map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        </label>
      </div>
      <label>
        Conversation or reply
        <textarea
          placeholder="Paste the chat or describe what happened…"
          value={body}
          onChange={(e) => setBody(e.target.value)}
        />
      </label>
      <Capture
        ui={ui}
        file={file}
        set={attach}
        onText={(s) => setBody((b) => (b + "\n" + s).trim())}
      />
      <label>
        Next follow-up · IST (optional)
        <input type="datetime-local" name="due" />
      </label>
      <div className="row wrap">
        <button disabled={ui.busy}>Save update</button>
        <button className="primary" value="analyse" disabled={ui.busy}>
          <Sparkles />
          Save & analyse
        </button>
      </div>
    </form>
  );
}
export function Personal({ ui, c, history }) {
  const [tab, set] = useState("Timeline"),
    [channel, change] = useState("Call"),
    [initial, prefill] = useState("");
  const tasks = ui.db.tasks.filter((t) => t.c === c.id);
  const notes = ui.db.events.filter((e) => e.c === c.id);
  const [thread, filter] = useState("All");
  return (
    <div className="personal">
      <div className="between profile">
        <div>
          <h1>{c.name}</h1>
          <p>
            {[c.phone && "+" + c.phone, c.city, c.audience, c.source]
              .filter(Boolean)
              .join(" · ")}
          </p>
        </div>
        <button onClick={() => ui.editContact(c)}>
          <Pencil />
          Edit details
        </button>
      </div>
      <div className="row wrap">
        <span className={"badge s" + stages.indexOf(c.stage)}>{c.stage}</span>
        <b>₹{c.amount.toLocaleString("en-IN")}</b>
        <small>
          {c.lastStatus || "No outcome yet"}
          {c.lastAt ? " · " + local(c.lastAt) : ""}
        </small>
      </div>
      <div className="split">
        <div className="stack">
          <section className="pad compact">
            <Pitch
              ui={ui}
              c={c}
              suggest={(ch, msg) => {
                change(ch);
                prefill(ch === "Call" ? "" : msg);
                ui.reloadHistory(c);
              }}
            />
          </section>
          <section className="pad compact">
            <div className="between">
              <h3>Lead memory</h3>
              <button
                className="text"
                onClick={() =>
                  ui.monga(
                    c,
                    "Summarise this lead and propose memory updates from the notes and recent interactions.",
                  )
                }
              >
                <Sparkles />
                Review
              </button>
            </div>
            <p>
              {c.memory ||
                notes[0]?.body ||
                "Save a conversation or lead note to start building context."}
            </p>
            {c.requirement && <p>Requirement · {c.requirement}</p>}
            <button onClick={() => ui.manual(c)}>
              Edit memory & next step
            </button>
            {tasks[0] && (
              <small>
                Next · {local(tasks[0].due)} · {tasks[0].title}
              </small>
            )}
          </section>
        </div>
        <section className="pad">
          <Entry
            key={channel + initial}
            ui={ui}
            c={c}
            channel={channel}
            initial={initial}
            setChannel={(x) => {
              prefill("");
              change(x);
            }}
          />
        </section>
      </div>
      <div className="between">
        <Tabs items={["Timeline", "Notes", "Tasks"]} value={tab} set={set} />
        <div className="row">
          <button onClick={() => ui.newNote(c)}>Add note</button>
          <button onClick={() => ui.newTask(c)}>Add task</button>
        </div>
      </div>
      {tab === "Timeline" && (
        <>
          <Tabs
            items={["All", "Call", "WhatsApp", "SMS"]}
            value={thread}
            set={filter}
          />
          {history
            .filter(
              (x) => x.c === c.id && (thread === "All" || thread === x.kind),
            )
            .map((e) => (
              <div className="event" key={e.id}>
                <small>
                  {e.kind} · {local(e.at)}
                </small>
                {e.kind==="Note"?<FormattedNote text={e.body}/>:<p>{e.body}</p>}
                <FileLink item={e} />
              </div>
            ))}
        </>
      )}
      {tab === "Notes" && <NoteList ui={ui} notes={notes} />}
      {tab === "Tasks" && (
        <TaskRows
          ui={ui}
          rows={[...tasks, ...ui.db.completed.filter((t) => t.c === c.id)]}
        />
      )}
    </div>
  );
}
function Scheduling() {
  return (
    <div className="pair">
      <label>
        Priority
        <select name="priority" defaultValue="Medium">
          <option>Low</option>
          <option>Medium</option>
          <option>High</option>
        </select>
      </label>
      <label>
        Repeat
        <select name="repeat">
          {["Never", "Daily", "Weekly", "Monthly"].map((x) => (
            <option key={x}>{x}</option>
          ))}
        </select>
      </label>
    </div>
  );
}
export function TaskEditor({ ui, selected }) {
  const [cid, pick] = useState(selected || "");
  return (
    <form
      onSubmit={submit((p) =>
        ui.act(
          { ...p, action: "task", id: cid, due: iso(p.due) },
          cid ? "lead" : "close",
        ),
      )}
    >
      <ContactSelect value={cid} set={pick} ui={ui} empty="Personal task" />
      <label>
        Task
        <textarea name="body" required />
      </label>
      <label>
        Due time · IST
        <input name="due" type="datetime-local" required />
      </label>
      <Scheduling />
      <button className="primary" disabled={ui.busy}>
        Save
      </button>
    </form>
  );
}
function TaskRows({ ui, rows }) {
  const [editing, edit] = useState(""),
    [size, more] = useState(25);
  return (
    <div>
      {!rows.length && <p className="empty">No matching tasks.</p>}
      {rows.slice(0, size).map((t) => {
        const c = ui.map.get(t.c),
          done = t.status === "Done";
        return (
          <div className="workrow" key={t.id}>
            <div className="between">
              <div className="row">
                {done ? (
                  <Check />
                ) : (
                  <button
                    className="box"
                    aria-label={"Complete " + t.title}
                    disabled={ui.busy}
                    onClick={() => ui.act({ action: "done", id: t.id })}
                  />
                )}
                <div>
                  <b>{t.title}</b>
                  <div className="row wrap">
                    {c && (
                      <button className="text" onClick={() => ui.inspect(c)}>
                        {c.name} <ArrowRight />
                      </button>
                    )}
                    <small className={t.priority === "High" ? "late" : ""}>
                      {t.priority} · {t.repeat}
                    </small>
                  </div>
                </div>
              </div>
              <small
                className={!done && new Date(t.due) < new Date() ? "late" : ""}
              >
                {done ? "Completed " : ""}
                {local(done ? t.completed : t.due)}
              </small>
            </div>
            {!done && (
              <div className="between">
                {c && <Actions short ui={ui} c={c} />}
                <div className="row wrap">
                  <button
                    onClick={() =>
                      ui.act({
                        action: "reschedule",
                        id: t.id,
                        due: new Date(
                          Math.max(Date.now(), Date.parse(t.due)) + 3600000,
                        ).toISOString(),
                      })
                    }
                  >
                    Snooze 1h
                  </button>
                  <button onClick={() => edit(editing ? "" : t.id)}>
                    Reschedule
                  </button>
                </div>
              </div>
            )}
            {editing === t.id && (
              <form
                onSubmit={submit(async (p) => {
                  if (
                    await ui.act({
                      action: "reschedule",
                      id: t.id,
                      due: iso(p.due),
                    })
                  )
                    edit("");
                })}
              >
                <input
                  type="datetime-local"
                  name="due"
                  defaultValue={localTime(t.due)}
                  required
                />
                <button>Save time</button>
              </form>
            )}
          </div>
        );
      })}
      {rows.length > size && (
        <button onClick={() => more(size + 25)}>Show more</button>
      )}
    </div>
  );
}
function Reminders({ ui }) {
  const [active, change] = useState(false);
  useEffect(() => {
    navigator.serviceWorker
      ?.getRegistration()
      .then((r) => r?.pushManager?.getSubscription())
      .then(
        (s) =>
          s &&
          ui
            .api("push", {
              workspace: ui.db.w.id,
              subscription: s,
              check: true,
            })
            .then((x) => change(x.active)),
      )
      .catch(() => {});
  }, []);
  async function toggle() {
    try {
      if (!window.PushManager || !navigator.serviceWorker)
        throw Error(
          "Push unavailable. Use a supported browser or install the site on your home screen.",
        );
      if ((await Notification.requestPermission()) !== "granted")
        throw Error("Allow notifications in browser settings.");
      await navigator.serviceWorker.register("/reminders.js");
      const reg = await navigator.serviceWorker.ready;
      const subscription =
        (await reg.pushManager.getSubscription()) ||
        (await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: ui.db.pushKey,
        }));
      await ui.api("push", {
        workspace: ui.db.w.id,
        subscription,
        disable: active,
      });
      if (active) await subscription.unsubscribe();
      change(!active);
      ui.note(active ? "Reminders off" : "Reminders on for this business");
    } catch (e) {
      ui.note(e.message);
    }
  }
  return (
    <button onClick={toggle}>
      <Bell />
      {active ? "Disable reminders" : "Enable reminders"}
    </button>
  );
}
export function Tasks({ ui }) {
  const [tab, set] = useState("Today"),
    [q, find] = useState("");
  const tests = {
    Today: (t) => localTime(t.due).slice(0, 10) === today(),
    Tomorrow: (t) => localTime(t.due).slice(0, 10) === today(1),
    Upcoming: (t) => localTime(t.due).slice(0, 10) > today(1),
    Overdue: (t) => Date.parse(t.due) < Date.now(),
    Completed: () => true,
    All: () => true,
  };
  let rows = (tab === "Completed" ? ui.db.completed : ui.db.tasks).filter(
    (t) =>
      tests[tab](t) &&
      (t.title + " " + ui.map.get(t.c)?.name)
        .toLowerCase()
        .includes(q.toLowerCase()),
  );
  return (
    <section className="pad">
      <div className="between">
        <h2>
          {tab} · {rows.length}
        </h2>
        <Reminders ui={ui} />
      </div>
      <Tabs items={Object.keys(tests)} value={tab} set={set} />
      <input
        placeholder="Search tasks or contacts"
        value={q}
        onChange={(e) => find(e.target.value)}
      />
      <TaskRows key={tab} ui={ui} rows={rows} />
    </section>
  );
}
const NoteDocument = React.lazy(() => import("./NoteDocument"));
function FormattedNote({text}){
  return <React.Suspense fallback={<small>Formatting note…</small>}><NoteDocument text={text}/></React.Suspense>
}
const formats = {
  Heading:["# ","Heading"],
  Subheading:["## ","Subheading"],
  Bold:["**","Text","**"],
  Table:["","| Item | Value |\n| --- | ---: |\n| First | 10 |\n| Second | 20 |"],
  Chart:["[chart]\n\n","| Month | Sales |\n| --- | ---: |\n| Jan | 120 |\n| Feb | 180 |\n| Mar | 150 |"],
  LaTeX:["$$\n","\\frac{a}{b} = c","\n$$"]
};
function NoteWriter({body,write}){
  const [preview,setPreview]=useState(false);
  const editor=useRef(null);
  function insert(name){
    const field=editor.current;
    const start=field.selectionStart,end=field.selectionEnd;
    const [open,sample,close=""]=formats[name];
    const inline=name==="Bold";
    const prefix=body.slice(0,start), suffix=body.slice(end);
    const before=prefix+(!inline && prefix && !prefix.endsWith("\n")?"\n\n":"")+open;
    const content=body.slice(start,end)||sample;
    write(before+content+close+(!inline?"\n\n":"")+suffix);
    requestAnimationFrame(()=>{
      field.focus();
      field.setSelectionRange(before.length,before.length+content.length);
    });
  }
  return <div className="note-writer">
    <div className="between"><strong>Note</strong><div className="note-controls">
      {["Write","Preview"].map((name,i)=><button type="button" key={name} aria-pressed={preview===!!i} onClick={()=>setPreview(!!i)}>{name}</button>)}
    </div></div>
    {preview?<div className="note-preview">{body?<FormattedNote text={body}/>:<small>Write a note to preview it here.</small>}</div>:<>
      <div className="note-controls">{Object.keys(formats).map(name=><button type="button" key={name} onClick={()=>insert(name)}>{name}</button>)}</div>
      <textarea ref={editor} aria-label="Note" value={body} onChange={e=>write(e.target.value)} placeholder="Write, paste or record a note…"/>
      <small>Use $…$ for inline math. Select a table and tap Chart to plot it.</small>
    </>}
    {body.length>20000 && <small role="alert">Shorten your note to 20,000 characters before saving.</small>}
  </div>
}

export function NoteEditor({ ui, item, selected }) {
  const key = [
    "note",
    ui.db.w.id,
    item?.id || selected || "personal",
    item?.at || "",
  ].join("/");

  const [cid, pick] = useState(item?.c || selected || ""),
    [file, attach] = useState(null),
    [body, write] = useState(
      () => sessionStorage.getItem(key) ?? item?.body ?? "",
    ),
    [summary, result] = useState(""),
    [busy, wait] = useState(false);
  useEffect(() => {
    if (body === (item?.body || "")) sessionStorage.removeItem(key);
    else sessionStorage.setItem(key, body);
  }, [body]);
  async function summaryOf() {
    wait(true);
    try {
      const r = await ui.ask({
        mode: "Summary",
        prompt: "Summarise this note in two lines. " + body,
        file,
      });
      result(r.provider + " · " + r.answer);
    } catch (e) {
      result(e.message);
    } finally {
      wait(false);
    }
  }
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if(body.length>20000)return;
        const p = fields(e),
          analyse = e.nativeEvent.submitter.value === "analyse";
        ui.act(
          {
            ...p,
            body,
            pinned: p.pinned === "on",
            file,
            contactId: cid,
            previous: item?.body,
            id: item?.id || cid,
            action: item ? "revise" : "note",
            due: iso(p.due),
          },
          cid ? "lead" : "close",
        ).then((ok) => {
          if (ok) sessionStorage.removeItem(key);
          if (ok && analyse)
            ui.monga(
              ui.map.get(cid),
              "Review the latest saved lead note. Propose memory, follow-up and next message.",
              file,
            );
        });
      }}
    >
      <ContactSelect
        ui={ui}
        value={cid}
        set={pick}
        empty="Personal note · no lead"
      />
      <NoteWriter body={body} write={write}/>
      {body !== (item?.body || "") && (
        <small>Text draft saved in this tab</small>
      )}
      <Capture
        ui={ui}
        file={file}
        set={attach}
        onText={(s) => write((t) => (t + "\n" + s).trim())}
      />
      <FileLink item={item} />
      <div className="pair">
        <label>
          Folder / subfolder
          <input
            name="folder"
            defaultValue={item?.folder}
            placeholder="Sales/Proposals"
          />
        </label>
        <label>
          Tags
          <input
            name="tags"
            defaultValue={item?.tags}
            placeholder="pricing, priority"
          />
        </label>
      </div>
      <label className="check">
        <input type="checkbox" name="pinned" defaultChecked={!!item?.pinned} />
        Pin this note
      </label>
      <label>
        Turn into task · optional IST
        <input name="due" type="datetime-local" />
      </label>
      <button
        type="button"
        onClick={summaryOf}
        disabled={busy || (!body && !file)}
      >
        <Sparkles />
        {busy ? "Working…" : "Summarise"}
      </button>
      {summary && <p>{summary}</p>}
      <div className="row wrap">
        <button disabled={ui.busy} className="primary">
          Save
        </button>
        {cid && (
          <button value="analyse" disabled={ui.busy}>
            Save & update memory
          </button>
        )}
      </div>
    </form>
  );
}
function NoteList({ ui, notes }) {
  const [size, more] = useState(30);
  return (
    <>
      <div className="cards note-list">
        {notes.slice(0, size).map((e) => (
          <section key={e.id} className="note-card">
            <div className="between">
              <button
                className="text"
                onClick={() =>
                  e.c ? ui.inspect(ui.map.get(e.c)) : ui.editNote(e)
                }
              >
                {e.pinned ? <Pin /> : <NotebookPen />}
                {ui.map.get(e.c)?.name || "Personal"}
              </button>
              <button
                aria-label="Edit note"
                className="plain"
                onClick={() => ui.editNote(e)}
              >
                <Pencil />
              </button>
            </div>
            <FormattedNote text={e.body}/>
            <FileLink item={e} />
            <small>
              {[e.folder, e.tags, local(e.at)].filter(Boolean).join(" · ")}
            </small>
          </section>
        ))}
      </div>
      {notes.length > size && (
        <button onClick={() => more(size + 30)}>Show more</button>
      )}
      {!notes.length && <p>No notes in this view.</p>}
    </>
  );
}
export function Notes({ ui }) {
  const [tab, set] = useState("All"),
    [q, search] = useState(""),
    [folder, filter] = useState("");
  const folders = new Set();
  for (const e of ui.db.events)
    if (e.folder) {
      const parts = e.folder.split("/");
      parts.forEach((x, i) => folders.add(parts.slice(0, i + 1).join("/")));
    }
  const notes = ui.db.events.filter(
    (e) =>
      (tab === "All" || (tab === "Personal" ? !e.c : !!e.c)) &&
      (!folder || e.folder === folder || e.folder.startsWith(folder + "/")) &&
      [e.body, e.tags, e.folder, ui.map.get(e.c)?.name]
        .join(" ")
        .toLowerCase()
        .includes(q.toLowerCase()),
  );
  return (
    <>
      <section className="pad">
        <Tabs items={["All", "Personal", "Lead notes"]} value={tab} set={set} />
        <div className="pair">
          <input
            placeholder="Search notes, tags or leads"
            value={q}
            onChange={(e) => search(e.target.value)}
          />
          <select value={folder} onChange={(e) => filter(e.target.value)}>
            <option value="">All folders</option>
            {[...folders].map((f) => (
              <option key={f}>{f}</option>
            ))}
          </select>
        </div>
      </section>
      <NoteList ui={ui} notes={notes} />
    </>
  );
}
export function ApiKeySettings({ ui }) {
  const { w, hasWorkspaceKey, aiReady } = ui.db;
  const [value, setValue] = useState(""),
    [checking, setChecking] = useState(false),
    [message, setMessage] = useState(""),
    [remove, confirmRemove] = useState(false);
  const key = value.trim();
  const busy = ui.busy || checking;
  async function save(disconnect = false) {
    if (
      await ui.act({
        action: "brain",
        apiKey: disconnect ? "" : key,
        disconnect,
      })
    ) {
      setValue("");
      confirmRemove(false);
      setMessage(
        disconnect ? "Workspace key removed." : "API key saved securely.",
      );
    }
  }
  async function test() {
    setChecking(true);
    setMessage("");
    try {
      const verified = await ui.api("gemini-check", {
        workspace: w.id,
        apiKey: key,
      });
      setMessage(
        key
          ? modelLabel(verified.model) + " replied. Save the key to use it."
          : modelLabel(verified.model) + " replied.",
      );
    } catch (e) {
      setMessage(e.message);
    } finally {
      setChecking(false);
    }
  }
  return (
    <section className="pad" style={{ gridColumn: "1 / -1" }}>
      <div className="between wrap">
        <h2>
          <Sparkles /> AI API key
        </h2>
        <span className="badge s2">
          {hasWorkspaceKey
            ? "Workspace key saved"
            : aiReady
              ? "Server key configured"
              : "No key saved"}
        </span>
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (key && !busy) save();
        }}
      >
        <label>
          Gemini API key
          <input
            type="password"
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            maxLength={300}
            value={value}
            disabled={busy}
            onChange={(e) => {
              setValue(e.target.value);
              setMessage("");
              confirmRemove(false);
            }}
            placeholder={
              hasWorkspaceKey
                ? "Paste a replacement key"
                : "Paste your Google Gemini API key"
            }
          />
        </label>
        <small>
          Encrypted for {w.name}. The saved key stays hidden.{" "}
          <a
            href="https://aistudio.google.com/apikey"
            target="_blank"
            rel="noreferrer"
          >
            Get a key in Google AI Studio ↗
          </a>
        </small>
        <div className="row wrap">
          <button className="primary" disabled={busy || !key}>
            {hasWorkspaceKey ? "Replace API key" : "Save API key"}
          </button>
          <button
            type="button"
            disabled={busy || (!key && !aiReady)}
            onClick={test}
          >
            {checking ? "Checking…" : "Test connection"}
          </button>
          {hasWorkspaceKey && !key && (
            <button
              type="button"
              disabled={busy}
              onClick={() => confirmRemove(!remove)}
            >
              {remove ? "Cancel" : "Remove key"}
            </button>
          )}
          {remove && (
            <button type="button" disabled={busy} onClick={() => save(true)}>
              Confirm removal
            </button>
          )}
        </div>
        <small>
          Test connection requests a short reply from Gemini. It uses API quota
          and sends no lead data.
        </small>
        {message && <div role="status">{message}</div>}
      </form>
    </section>
  );
}
export function Brain({ ui }) {
  const { brain: s, aiReady, model, decisions, tokens, w } = ui.db;
  return (
    <section className="pad">
      <div className="between">
        <h2>
          <Sparkles /> Monga Brain
        </h2>
        <span className="badge s2">
          {aiReady ? "Gemini configured" : "Local preview"}
        </span>
      </div>
      <p>
        {model} · {tokens.toLocaleString()} tokens used
        {s.rate > 0
          ? " · estimated ₹" + ((tokens * s.rate) / 1e6).toFixed(2)
          : ""}
      </p>
      <form
        onSubmit={submit((p) =>
          ui.act({
            ...p,
            action: "brain",
            allowNotes: !!p.allowNotes,
            enabled: !!p.enabled,
            disconnect: !!p.disconnect,
          }),
        )}
      >
        <small>
          When connected, asking Monga sends relevant CRM context and any file
          you select for analysis to Google. Only use data you have permission
          to share.
        </small>
        <label className="check">
          <input name="enabled" type="checkbox" defaultChecked={s.enabled} />
          Enable Monga
        </label>
        <label className="check">
          <input
            name="allowNotes"
            type="checkbox"
            defaultChecked={s.allowNotes}
          />
          Include matching personal notes for workspace questions
        </label>
        {Object.entries({
          identity: "Identity",
          knowledge: "Business knowledge & services",
          style: "Communication style",
          rules: "Business rules for AI suggestions",
          learned: "Approved preferences",
        }).map(([k, v]) => (
          <label key={k}>
            {v}
            <textarea name={k} defaultValue={s[k]} />
          </label>
        ))}
        <h3>After a confirmed sent message</h3>
        <p>
          Schedule tasks until a reply is recorded. Set 0 to disable. A specific
          follow-up date takes priority.
        </p>
        <div className="pair">
          {[
            ["waitDays", "Follow up in days"],
            ["escalateDays", "Escalate in days"],
          ].map(([k, v]) => (
            <label key={k}>
              {v}
              <input
                type="number"
                name={k}
                min="0"
                max="3650"
                defaultValue={s[k]}
              />
            </label>
          ))}
        </div>
        <label>
          Estimated ₹ per million tokens (optional)
          <input
            type="number"
            name="rate"
            min="0"
            step="any"
            defaultValue={s.rate}
          />
        </label>
        <small>
          Permissions · Read this workspace, draft replies and propose actions.
          External messages and lead changes require your approval.
        </small>
        <button className="primary" disabled={ui.busy}>
          Save Monga settings
        </button>
      </form>
      <details>
        <summary>Decision & usage history</summary>
        {decisions.map((d) => (
          <div key={d.id} className="event">
            <small>
              {local(d.at)} · {d.kind} · {d.tokens} tokens
            </small>
            <p>{d.detail}</p>
          </div>
        ))}
      </details>
    </section>
  );
}
function readThread(key) {
  try {
    return JSON.parse(sessionStorage.getItem(key) || "[]");
  } catch {
    return [];
  }
}
function modelLabel(id) {
  return (id || "Gemini")
    .replace(/^gemini-/, "Gemini ")
    .replaceAll("-", " ")
    .replace(/\b[a-z]/g, (l) => l.toUpperCase());
}
export function Monga({ ui, initial }) {
  const workspace = ui.db.w.id;
  const modelKey = "monga/model/" + workspace;
  const threadKey = (id) => "monga/chat/" + workspace + "/" + (id || "all");
  const [models, options] = useState([]),
    [model, choose] = useState(
      () => sessionStorage.getItem(modelKey) || "auto",
    ),
    [modelError, warn] = useState(""),
    [partial, setPartial] = useState(""),
    [pending, showPending] = useState(""),
    [retry, failed] = useState(null);
  const feed = useRef(null);
  const launchMode = initial.screen
    ? "Screen"
    : initial.prompt || initial.manual
      ? "Action"
      : "Chat";
  useEffect(() => {
    if (!ui.db.aiReady) return;
    let active = true;
    ui.api("models")
      .then((r) => {
        if (!active) return;
        options(r.models);
        if (!r.models.includes(model)) {
          choose("auto");
          sessionStorage.removeItem(modelKey);
        }
      })
      .catch((e) => {
        if (active) warn(e.message);
      });
    return () => {
      active = false;
    };
  }, [workspace, ui.db.aiReady]);

  const [cid, pick] = useState(initial.c?.id || ""),
    [prompt, write] = useState(initial.prompt || ""),
    [chat, append] = useState(() =>
      launchMode === "Chat" ? readThread(threadKey(initial.c?.id)) : [],
    ),
    [changes, update] = useState([]),
    [file, set] = useState(initial.file),
    [loading, wait] = useState(false),
    [err, error] = useState(""),
    [pref, learn] = useState(""),
    [mode, switchMode] = useState(launchMode),
    [candidate, propose] = useState(null),
    boot = useRef(false);
  const c = ui.map.get(cid);
  const chatting = mode === "Chat";
  const actions = c
    ? [
        [
          NotebookPen,
          "Summarise lead",
          "Summarise this lead’s memory, recent conversations and open tasks.",
        ],
        [
          MessageCircle,
          "Draft a reply",
          "Draft a WhatsApp message based on the last conversation.",
        ],
        [
          CalendarCheck,
          "Plan follow-up",
          "Plan the next follow-up based on this lead’s commitments.",
        ],
        [
          Lightbulb,
          "Prepare a call",
          "Suggest three questions for my next call with this lead.",
        ],
      ]
    : [
        [
          CalendarCheck,
          "Plan my day",
          "What are my tasks today? Prioritise overdue follow-ups and suggest a plan.",
        ],
        [
          ChartColumn,
          "Review pipeline",
          "Summarise lead sources and conversions. Which leads need attention?",
        ],
        [
          MessageCircle,
          "Write a pitch",
          "Help me draft a WhatsApp introduction for my business. Ask about any missing details.",
        ],
        [
          Lightbulb,
          "Brainstorm ideas",
          "Suggest three practical growth ideas for my business.",
        ],
      ];
  useEffect(() => {
    if (feed.current) feed.current.scrollTop = feed.current.scrollHeight;
  }, [chat, pending, partial, err, mode, cid]);
  function reset(next, id, clear = false) {
    if (loading) return;
    if (clear) sessionStorage.removeItem(threadKey(id));
    switchMode(next);
    pick(id);
    append(next === "Chat" ? readThread(threadKey(id)) : []);
    update([]);
    learn("");
    propose(null);
    error("");
    failed(null);
    set(null);
    write("");
  }
  function edit(i, p) {
    update((arr) => arr.map((x, j) => (i === j ? { ...x, ...p } : x)));
  }
  async function ask(text, attachment = file) {
    if (loading || (!text.trim() && !attachment)) return;
    const question = text.trim() || "Review this attachment.";
    propose(null);
    wait(true);
    error("");
    failed(null);
    update([]);
    learn("");
    showPending(question);
    write("");
    set(null);
    try {
      const instant =
        chatting && ui.db.brain.enabled && !attachment && greeting(question);
      const r = instant
        ? { answer: instant, provider: "On device" }
        : await ui.ask(
            {
              id: cid,
              mode,
              model,
              prompt: question,
              file: attachment,
              previous:
                mode === "Screen"
                  ? []
                  : chat
                      .slice(-12)
                      .map(({ question, answer }) => ({ question, answer })),
            },
            chatting ? (delta) => setPartial((s) => s + delta) : undefined,
          );
      const next = [
        ...chat,
        {
          question,
          provider: r.model ? modelLabel(r.model) : r.provider,
          answer: r.answer,
          filename: attachment?.name,
        },
      ].slice(-50);
      if (chatting)
        try {
          sessionStorage.setItem(threadKey(cid), JSON.stringify(next));
        } catch {}
      append(next);
      propose(r.lead);
      update(r.changes || []);
      learn(r.preference || "");
    } catch (e) {
      error(e.message);
      failed({ question, attachment });
    } finally {
      wait(false);
      setPartial("");
      showPending("");
    }
  }
  useEffect(() => {
    if (boot.current) return;
    boot.current = true;
    if (initial.manual && c)
      update([
        {
          id: c.id,
          version: c.version,
          requirement: c.requirement,
          memory: c.memory,
          draft: c.draft || draftFor(c, ui.db.w),
        },
      ]);
    else if (initial.prompt) ask(initial.prompt);
  }, []);
  return (
    <div className={"stack monga" + (chatting ? " conversation" : "")}>
      <div className="between monga-nav">
        <Tabs
          items={["Chat", "Action", "Screen", "Automation"]}
          value={mode}
          set={(m) => {
            if (m !== mode) reset(m, cid);
          }}
        />
        <button
          className="text"
          aria-label="Monga Brain"
          title="Monga Brain"
          onClick={() => ui.go(8)}
        >
          <Settings />
          <span>Monga Brain</span>
        </button>
      </div>
      {mode === "Automation" ? (
        <Brain ui={ui} />
      ) : (
        <>
          <div className="monga-tools">
            <select
              aria-label="Choose model"
              disabled={loading || !ui.db.aiReady}
              value={model}
              onChange={(e) => {
                choose(e.target.value);
                sessionStorage.setItem(modelKey, e.target.value);
              }}
            >
              <option value="auto">
                {ui.db.aiReady ? "Auto · Gemini" : "Local preview"}
              </option>
              {models.map((id) => (
                <option key={id} value={id}>
                  {modelLabel(id)}
                </option>
              ))}
            </select>
            <ContactSelect
              ui={ui}
              value={cid}
              set={(id) => reset(mode, id)}
              empty={
                mode === "Screen"
                  ? "New lead or personal note"
                  : "Whole business"
              }
            />
            {chatting && (
              <button
                title="Clear this conversation and start a new chat"
                aria-label="New chat"
                disabled={loading}
                onClick={() => reset("Chat", cid, true)}
              >
                <SquarePen />
                <span>New chat</span>
              </button>
            )}
          </div>
          {modelError && <small className="error">{modelError}</small>}
          {!ui.db.aiReady && (
            <button className="key-hint" onClick={() => ui.go(8)}>
              Connect Gemini in Settings for open-ended chat <ArrowRight />
            </button>
          )}
          <div
            className="monga-feed stack"
            ref={feed}
            role="log"
            aria-label="Conversation"
            aria-live="polite"
          >
            {chatting && chat.length === 0 && !loading && !err && (
              <div className="chat-welcome">
                <div className="chat-spark">
                  <Sparkles />
                </div>
                <h1>
                  {c
                    ? "How can I help with " + c.name + "?"
                    : "What’s on your mind?"}
                </h1>
                <p>Ask in Hindi, English or Hinglish.</p>
                <div
                  className="suggestions"
                  aria-label="Quick actions"
                  role="group"
                >
                  {actions.map(([Icon, title, text]) => (
                    <button key={title} onClick={() => ask(text, null)}>
                      <Icon />
                      {title}
                    </button>
                  ))}
                </div>
              </div>
            )}
            {mode === "Screen" ? (
              <Screen
                ui={ui}
                cid={cid}
                busy={loading}
                review={(text, file) =>
                  ask(
                    (cid
                      ? "Summarise this conversation, propose a reply, memory and follow-up for this lead."
                      : "Extract one new lead from visible details. Draft a reply in answer.") +
                      " " +
                      text,
                    file,
                  )
                }
              />
            ) : (
              <>
                {!chatting && (
                  <>
                    <small>Review proposed changes before saving.</small>
                    <div className="row wrap">
                      {(c
                        ? [
                            "Review lead memory",
                            "Draft next pitch",
                            "Plan next task",
                          ]
                        : ["Today’s tasks", "Lead sources and conversions"]
                      ).map((t) => (
                        <button
                          disabled={loading}
                          key={t}
                          onClick={() => ask(t)}
                        >
                          {t}
                        </button>
                      ))}
                    </div>
                  </>
                )}
              </>
            )}
            {candidate && (
              <button
                className="primary"
                onClick={() => ui.screenLead(candidate)}
              >
                Review new lead · {candidate.name || "Add details"}
              </button>
            )}
            {chat.map((m, i) => (
              <div className="turn" key={i}>
                <div className="question">
                  {m.filename && <small>{m.filename}</small>}
                  {m.question}
                </div>
                <div className="reply">
                  <Sparkles />
                  <div>
                    <b>Monga</b>
                    <small> · {m.provider}</small>
                    <p>{m.answer}</p>
                    <button
                      className="text"
                      aria-label="Copy answer"
                      onClick={() =>
                        navigator.clipboard.writeText(m.answer).then(
                          () => ui.note("Copied"),
                          () => ui.note("Select and copy the text manually"),
                        )
                      }
                    >
                      <Copy />
                      Copy
                    </button>
                  </div>
                </div>
              </div>
            ))}
            {(pending || retry) && (
              <div className="question">{pending || retry.question}</div>
            )}
            {loading && partial && (
              <div className="reply">
                <Sparkles />
                <div>
                  <b>Monga</b>
                  <p>{partial}</p>
                </div>
              </div>
            )}
            {loading && !partial && (
              <div className="waiting" role="status">
                <Sparkles /> Monga is thinking…
              </div>
            )}
            {err && (
              <div className="chat-error">
                <p role="alert">{err}</p>
                {retry && (
                  <button onClick={() => ask(retry.question, retry.attachment)}>
                    <RotateCcw />
                    Retry
                  </button>
                )}
              </div>
            )}
            {pref && (
              <>
                <label>
                  Proposed preference
                  <textarea
                    value={pref}
                    onChange={(e) => learn(e.target.value)}
                  />
                </label>
                <button
                  onClick={() => ui.act({ action: "feedback", body: pref })}
                >
                  Remember this preference
                </button>
              </>
            )}
            {changes.map((x, i) => {
              const lead = ui.map.get(x.id);
              if (!lead) return null;
              return (
                <section className="pad compact" key={x.id}>
                  <div className="between">
                    <h3>{lead.name}</h3>
                    <button
                      className="text"
                      onClick={() =>
                        update((a) => a.filter((z) => z.id !== x.id))
                      }
                    >
                      Dismiss
                    </button>
                  </div>
                  <label>
                    Lead memory
                    <textarea
                      defaultValue={x.memory ?? lead.memory}
                      onChange={(e) => edit(i, { memory: e.target.value })}
                    />
                  </label>
                  <label>
                    Requirement
                    <input
                      defaultValue={x.requirement ?? lead.requirement}
                      onChange={(e) => edit(i, { requirement: e.target.value })}
                    />
                  </label>
                  <div className="pair">
                    <label>
                      Stage
                      <select
                        value={x.stage || lead.stage}
                        onChange={(e) => edit(i, { stage: e.target.value })}
                      >
                        {stages.map((s) => (
                          <option key={s}>{s}</option>
                        ))}
                      </select>
                    </label>
                    <label>
                      Deal value in ₹
                      <input
                        type="number"
                        min="0"
                        defaultValue={x.amount ?? lead.amount}
                        onChange={(e) => edit(i, { amount: e.target.value })}
                      />
                    </label>
                  </div>
                  <label>
                    Note / loss reason
                    <textarea
                      defaultValue={x.note}
                      onChange={(e) => edit(i, { note: e.target.value })}
                    />
                  </label>
                  <label>
                    Suggested next pitch
                    <textarea
                      defaultValue={x.draft ?? lead.draft}
                      onChange={(e) => edit(i, { draft: e.target.value })}
                    />
                  </label>
                  {!closed(x.stage || lead.stage) && (
                    <>
                      <label>
                        Follow-up task
                        <input
                          placeholder="Follow up"
                          defaultValue={x.title}
                          onChange={(e) => edit(i, { title: e.target.value })}
                        />
                      </label>
                      <label>
                        Schedule · IST (replaces automated follow-up)
                        <input
                          type="datetime-local"
                          defaultValue={x.due}
                          onChange={(e) => edit(i, { due: e.target.value })}
                        />
                      </label>
                    </>
                  )}
                </section>
              );
            })}
            {changes.length > 0 && (
              <button
                className="primary"
                disabled={ui.busy}
                onClick={() =>
                  ui.act(
                    {
                      action: "apply",
                      changes: changes.map((x) => ({
                        ...x,
                        due: closed(x.stage || ui.map.get(x.id)?.stage)
                          ? ""
                          : iso(x.due),
                      })),
                    },
                    changes.length === 1 ? "lead" : "close",
                  )
                }
              >
                Confirm {changes.length} lead update
                {changes.length > 1 ? "s" : ""}
              </button>
            )}
            {!chatting && (
              <details>
                <summary>Teach Monga a correction</summary>
                <form
                  onSubmit={submit((p) => ui.act({ ...p, action: "feedback" }))}
                >
                  <textarea
                    required
                    name="body"
                    placeholder="Use short Hindi greetings and ask about requirements first."
                  />
                  <button>Remember preference</button>
                </form>
              </details>
            )}
          </div>
          {mode !== "Screen" && (
            <>
              {chatting && chat.length > 0 && (
                <div className="rapid" aria-label="Quick actions" role="group">
                  {actions.map(([Icon, title, text]) => (
                    <button
                      key={title}
                      disabled={loading}
                      onClick={() => ask(text, null)}
                    >
                      <Icon />
                      {title}
                    </button>
                  ))}
                </div>
              )}
              <form
                className="composer"
                onSubmit={(e) => {
                  e.preventDefault();
                  ask(prompt);
                }}
              >
                <textarea
                  aria-label="Ask Monga"
                  value={prompt}
                  maxLength={6000}
                  onChange={(e) => write(e.target.value)}
                  onKeyDown={(e) => {
                    if (
                      e.key === "Enter" &&
                      !e.shiftKey &&
                      !e.nativeEvent.isComposing
                    ) {
                      e.preventDefault();
                      if (!loading) e.currentTarget.form.requestSubmit();
                    }
                  }}
                  placeholder={
                    chatting
                      ? "Message Monga…"
                      : "Describe the changes to prepare…"
                  }
                />
                <div className="compose-actions">
                  <Capture
                    ui={ui}
                    file={file}
                    set={set}
                    onText={(s) => write((t) => t + " " + s)}
                  />
                  <button
                    className="primary"
                    aria-label={chatting ? "Send message" : "Prepare changes"}
                    disabled={loading || (!prompt.trim() && !file)}
                  >
                    <ArrowUp />
                    {!chatting && "Prepare changes"}
                  </button>
                </div>
              </form>
              {chatting && (
                <small className="chat-caption">
                  History stays in this tab. Gemini receives your message and
                  relevant context.
                </small>
              )}
            </>
          )}
        </>
      )}
    </div>
  );
}
const hub = ["Personal messaging", "Templates", "Campaigns", "Groups"];
export function Hub({ ui, tab, set }) {
  return (
    <>
      <div className="wa-grid">
        {hub.map((t, i) => {
          const Icon = [MessagesSquare, LayoutTemplate, Megaphone, Users][i];
          return (
            <button
              key={t}
              className={"color" + i + (tab === t ? " selected" : "")}
              onClick={() => set(t)}
            >
              <span className="tile">
                <Icon />
              </span>
              <b>{t}</b>
              <small>
                {
                  [
                    "Draft and track replies",
                    "Reusable pitches",
                    "Permission-based lists",
                    "Invite links and QR",
                  ][i]
                }
              </small>
            </button>
          );
        })}
      </div>
      {tab === hub[0] ? (
        <Messaging ui={ui} />
      ) : tab === hub[1] ? (
        <Templates ui={ui} />
      ) : tab === hub[2] ? (
        <Campaigns ui={ui} />
      ) : null}
    </>
  );
}
function Messaging({ ui }) {
  const [tab, set] = useState("All"),
    [q, query] = useState(""),
    [cid, pick] = useState(""),
    [size, more] = useState(20);
  const contacts = ui.db.contacts.filter(
    (c) =>
      !closed(c.stage) &&
      (tab === "All" ||
        (tab === "Awaiting reply"
          ? ["Sent", "Seen"].includes(c.lastStatus)
          : tab === "Replied"
            ? c.lastStatus === "Replied"
            : !["Sent", "Seen", "Replied"].includes(c.lastStatus))) &&
      [c.name, c.phone, c.city]
        .join(" ")
        .toLowerCase()
        .includes(q.toLowerCase()),
  );
  const c = ui.map.get(cid);
  return (
    <section className="pad">
      <h2>Personal messaging</h2>
      <Tabs
        items={["All", "Pending", "Awaiting reply", "Replied"]}
        set={set}
        value={tab}
      />
      <input
        value={q}
        onChange={(e) => query(e.target.value)}
        placeholder="Search contacts"
      />
      {c && (
        <div className="answer">
          <div className="between">
            <h3>{c.name}</h3>
            <button onClick={() => ui.inspect(c)}>
              Conversation history <ArrowRight />
            </button>
          </div>
          <Pitch key={cid} ui={ui} c={c} />
        </div>
      )}
      {contacts.slice(0, size).map((x) => (
        <div key={x.id} className="between">
          <button className="clear" onClick={() => ui.inspect(x)}>
            {x.name}
            <small>
              {" "}
              · {x.lastStatus || "New"} {x.lastAt && local(x.lastAt)}
            </small>
          </button>
          <button onClick={() => pick(x.id)}>Prepare message</button>
        </div>
      ))}
      {!contacts.length && <p>No matching leads.</p>}
      {contacts.length > size && (
        <button onClick={() => more(size + 20)}>Load more</button>
      )}
    </section>
  );
}
function Templates({ ui }) {
  const { templates } = ui.db;
  const [k, sel] = useState(templates[0].id),
    [cid, pick] = useState(""),
    [text, write] = useState(templates[0].body);
  const tmp = templates.find((t) => t.id === k),
    c = ui.map.get(cid);
  return (
    <section className="pad">
      <h2>Template library</h2>
      <div className="pills">
        {templates.map((t) => (
          <button
            key={t.id}
            className={k === t.id ? "on" : ""}
            onClick={() => {
              sel(t.id);
              write(t.body);
            }}
          >
            {t.name}
          </button>
        ))}
        <button
          onClick={() => {
            sel("");
            write("");
          }}
        >
          <Plus />
          New template
        </button>
      </div>
      <form
        key={k}
        onSubmit={submit((p) =>
          ui.act({
            action: "template",
            id: tmp?.w ? k : undefined,
            name: p.name,
            body: text,
          }),
        )}
      >
        <label>
          Pitch name
          <input name="name" defaultValue={tmp?.name} required />
        </label>
        <label>
          Message
          <textarea
            required
            value={text}
            onChange={(e) => write(e.target.value)}
          />
        </label>
        <small>
          {
            "Use {{Name}}, {{Business}}, {{City}}, {{Requirement}} and {{Amount}}."
          }
        </small>
        <button>{tmp?.w ? "Save template" : "Save as new template"}</button>
      </form>
      <ContactSelect value={cid} set={pick} ui={ui} />
      {c && <Pitch key={cid + text} ui={ui} c={c} template={text} />}
    </section>
  );
}
function Campaigns({ ui }) {
  const { contacts, templates, campaigns, recipients, w } = ui.db;
  const [city, setCity] = useState(""),
    [stage, shift] = useState(""),
    [tag, filter] = useState(""),
    [body, write] = useState(templates[0].body),
    [preview, show] = useState(false),
    [selected, select] = useState(""),
    [size, more] = useState(20);
  const list = contacts.filter(
    (x) =>
      x.phone &&
      x.marketing &&
      !closed(x.stage) &&
      (!stage || x.stage === stage) &&
      (!city || x.city.toLowerCase() === city.trim().toLowerCase()) &&
      x.tags.toLowerCase().includes(tag.toLowerCase()),
  );
  const active = campaigns.find((x) => x.id === selected) || campaigns[0];
  const queue = recipients.filter((r) => r.campaign === active?.id);
  return (
    <div className="cards">
      <section className="pad">
        <h2>Plan a campaign</h2>
        <p>
          Only active leads with separate campaign permission qualify.
          Scheduling releases a manual WhatsApp queue. No automatic sends.
        </p>
        <form
          onChange={() => show(false)}
          onSubmit={submit((p) =>
            preview
              ? ui
                  .act({
                    action: "campaign",
                    name: p.name,
                    due: iso(p.due),
                    body,
                    ids: list.map((x) => x.id),
                  })
                  .then((ok) => {
                    if (ok) {
                      show(false);
                      select("");
                    }
                  })
              : show(true),
          )}
        >
          <label>
            Campaign name
            <input required name="name" />
          </label>
          <div className="pair">
            <label>
              City
              <input value={city} onChange={(e) => setCity(e.target.value)} />
            </label>
            <label>
              Tag
              <input value={tag} onChange={(e) => filter(e.target.value)} />
            </label>
          </div>
          <label>
            Stage
            <select value={stage} onChange={(e) => shift(e.target.value)}>
              <option value="">All open stages</option>
              {stages
                .filter((s) => !closed(s))
                .map((s) => (
                  <option key={s}>{s}</option>
                ))}
            </select>
          </label>
          <label>
            Template
            <select onChange={(e) => write(e.target.value)}>
              {templates.map((t) => (
                <option key={t.id} value={t.body}>
                  {t.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Message
            <textarea
              required
              value={body}
              onChange={(e) => write(e.target.value)}
            />
          </label>
          <label>
            Available from · IST (optional)
            <input name="due" type="datetime-local" />
          </label>
          {preview && (
            <div className="previews">
              {list.map((c) => (
                <p key={c.id}>
                  <b>{c.name}</b> · {personalize(body, c, w)}
                </p>
              ))}
            </div>
          )}
          <button className="primary" disabled={!list.length || ui.busy}>
            {preview ? "Confirm queue" : "Review"} · {list.length} contacts
          </button>
        </form>
      </section>
      <section className="pad">
        <h2>Campaign results</h2>
        {!active ? (
          <p>Your campaigns will appear here.</p>
        ) : (
          <>
            <select value={active.id} onChange={(e) => select(e.target.value)}>
              {campaigns.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </select>
            <small>{local(active.due)} IST · Manually confirmed</small>
            <p>
              {queue.length} contacts ·{" "}
              {queue.filter((r) => r.status !== "Queued").length} sent ·{" "}
              {queue.filter((r) => r.status === "Replied").length} replies ·{" "}
              {
                queue.filter(
                  (r) =>
                    r.status !== "Queued" && ui.map.get(r.c)?.stage === "Won",
                ).length
              }{" "}
              currently won
            </p>
            {queue.slice(0, size).map((r) => {
              const c = ui.map.get(r.c);
              return (
                <div className="event" key={r.c}>
                  <b>
                    {c.name} · {r.status}
                  </b>
                  <p>{r.message}</p>
                  {!c.marketing || !c.phone || closed(c.stage) ? (
                    <small>Ineligible</small>
                  ) : new Date(active.due) > new Date() ? (
                    <small>Scheduled</small>
                  ) : (
                    <div className="row wrap">
                      {r.status === "Queued" && (
                        <a
                          target="_blank"
                          rel="noreferrer"
                          className="button WhatsApp"
                          href={
                            "https://wa.me/" +
                            c.phone +
                            "?text=" +
                            encodeURIComponent(r.message)
                          }
                        >
                          Open chat
                        </a>
                      )}
                      {{
                        Queued: ["Sent"],
                        Sent: ["Seen", "Replied"],
                        Seen: ["Replied"],
                        Replied: [],
                      }[r.status].map((s) => (
                        <button
                          key={s}
                          disabled={ui.busy}
                          onClick={() => {
                            const body =
                              s === "Replied"
                                ? window.prompt(
                                    "Paste or summarise the reply from " +
                                      c.name,
                                  )
                                : "";
                            if (body !== null)
                              ui.act({
                                action: "campaignStatus",
                                status: s,
                                id: c.id,
                                campaign: active.id,
                                body,
                              });
                          }}
                        >
                          Mark {s}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
            {size < queue.length && (
              <button onClick={() => more(size + 20)}>Load more</button>
            )}
          </>
        )}
      </section>
    </div>
  );
}
