import React, { useEffect, useRef, useState } from "react";
import {
  ArrowLeft, ArrowRight, CheckCircle2, Copy, ImagePlus, MessageCircle,
  MonitorSmartphone, QrCode, RefreshCw, Send, ShieldCheck, Terminal, Unplug, X,
} from "lucide-react";
import { closed } from "./core";
import { draftFor, personalize } from "./recipes";
import "./followups.css";

export function Tools({ui,screen,copyAddress}) {
  const [show,setShow]=useState(new URLSearchParams(location.search).get("followups")==="1");
  const owner=ui.db.role==="owner";
  if(show && owner)return <Followups ui={ui} back={()=>setShow(false)}/>;
  return <div className="cards wa-tools">
    <section>
      <span className="wa-icon"><MessageCircle/></span>
      <h2>WhatsApp Followups</h2>
      <p>Link a WhatsApp number by QR code. Send personal follow-ups and greeting images, then check delivery updates.</p>
      {owner ? <button className="wa-primary" onClick={()=>setShow(true)}>Open WhatsApp Followups <ArrowRight/></button> :
        <p>Only the business owner can manage this connection.</p>}
    </section>
    <section>
      <span className="wa-icon mango"><MonitorSmartphone/></span>
      <h2>Monga screen assistant</h2>
      <p>Review a chat or profile with Monga. Save a note, prepare a new lead or draft a reply.</p>
      <button onClick={screen}>Open screen assistant</button>
      <small>For the Android bubble, paste this address into the companion app.</small>
      <button className="text" onClick={copyAddress}><Copy/>Copy Monga address</button>
    </section>
  </div>;
}

const labels={loading:"Checking",idle:"Not connected",setup:"Setup required",starting:"Starting",qr:"Scan QR",authenticated:"Syncing",ready:"Connected",closing:"Closing",offline:"Unavailable"};
function Followups({ui,back}) {
  const [status,setStatus]=useState({state:"loading",logs:[]});
  const [busy,setBusy]=useState("");
  const [network,setNetwork]=useState("");
  const [notice,setNotice]=useState(null);
  const request=useRef(0);
  const lock=useRef(false);
  const {state,logs}=status;
  const active=["starting","qr","authenticated","closing"].includes(state);
  const workspace=ui.db.w.id;
  async function run(action,fields={}) {
    if(lock.current)return;
    const polling=action==="status";
    const token=++request.current;
    if(!polling){
      lock.current=true;
      setBusy(action);
      setNotice(null);
    }
    try{
      const result=await ui.api("whatsapp",{workspace,action,...fields});
      if(token!==request.current)return;
      setNetwork("");
      setStatus(result);
      if(action==="send"){
        setNotice({ok:!result.warning,message:result.warning || "Submitted to WhatsApp. Check the log for delivery receipts."});
        ui.load().catch(()=>ui.note("Refresh Mango for updated follow-up tasks."));
      }
      return result;
    }catch(e){
      if(token!==request.current)return;
      const detail=e instanceof SyntaxError?"Unexpected response from Mango. Check the server logs.":e.message;
      if(polling){
        setNetwork(detail);
        setStatus(old=>({state:"offline",logs:old.logs}));
      }else setNotice({message:detail});
    }finally{
      if(!polling){
        lock.current=false;
        setBusy("");
      }
    }
  }
  useEffect(()=>{
    run("status");
    return ()=>{request.current++;};
  },[workspace]);
  useEffect(()=>{
    if(busy || (!active && !["ready","offline"].includes(state)))return;
    const timer=setTimeout(()=>run("status"),active?2500:15000);
    return ()=>clearTimeout(timer);
  },[status,busy]);
  const connected=state==="ready";
  return <div className="wa-page">
    <div className="between">
      <div className="row">
        <button aria-label="Back to tools" className="plain" onClick={back}><ArrowLeft/></button>
        <h2>WhatsApp Followups</h2>
      </div>
      <button onClick={()=>run("status")} disabled={!!busy}><RefreshCw/>Refresh</button>
    </div>
    {network && <p role="alert" className="wa-warning">{network}</p>}
    {notice && <p role="status" className={notice.ok?"wa-success":"wa-warning"}>{notice.message}</p>}
    <div className="wa-panels">
      <section className="pad wa-link">
        <div className="between"><h2>Linked number</h2>
          <span className={"wa-state "+state}>{labels[state]}</span></div>
        {state==="idle" && logs[0]?.level==="error" && <p role="alert" className="wa-warning">{logs[0].detail}</p>}
        {state==="setup" ? <>
          <p>Start the WhatsApp worker, then set <b>MANGO_WA_URL</b> and <b>MANGO_WA_SECRET</b> on the Mango server. Redeploy and refresh to enable QR pairing.</p>
          <a href="https://github.com/OnlyTeam43/Mango/blob/main/whatsapp-worker/README.md" target="_blank" rel="noreferrer">Worker setup guide ↗</a>
        </> : connected ? <>
          <div className="wa-sender row"><CheckCircle2/>WhatsApp {status.sender}</div>
          <p>This business will send from the linked number. You can also remove Mango under Linked devices on your phone.</p>
        </> : <>
          {status.qr && <img className="wa-qr" alt="Private WhatsApp pairing QR code" src={status.qr}/>}
          {state==="idle" && <button className="wa-primary" disabled={!!busy} onClick={()=>run("connect")}><QrCode/>{busy==="connect"?"Starting…":"Connect WhatsApp"}</button>}
          {active && !status.qr && <p aria-live="polite">{state==="authenticated"?"Scan confirmed. Waiting for WhatsApp to sync…":state==="closing"?"Closing session…":"Opening WhatsApp Web and preparing your QR code…"}</p>}
          <ol><li>Open WhatsApp on the phone you want to send from.</li><li>Go to <b>Linked devices → Link a device</b>.</li><li>Scan the private QR here. It refreshes automatically.</li></ol>
          <small>This connector is unofficial. WhatsApp may restrict automated use. Connect only a number you manage.</small>
        </>}
        {(connected || active || state==="idle" && logs.length>0) &&
          <button disabled={!!busy || state==="closing"} onClick={()=>{
            if(confirm("Disconnect WhatsApp and remove this business’s saved session?"))run("disconnect");
          }}><Unplug/>{connected?"Disconnect":active?"Cancel pairing":"Remove saved session"}</button>}
      </section>
      <Composer ui={ui} session={status.session} busy={busy} send={fields=>run("send",fields)}/>
    </div>
    <Activity logs={logs}/>
  </div>;
}

function Composer({ui,session,busy,send}) {
  const {w,contacts,templates}=ui.db;
  const eligible=contacts.filter(c=>c.phone && c.marketing && !closed(c.stage));
  const [id,pick]=useState("");
  const lead=eligible.find(c=>c.id===id);
  const [text,write]=useState("");
  const [image,attach]=useState(null);
  const [reading,read]=useState(false);
  const [error,warn]=useState("");
  const [review,preview]=useState(null);
  const file=useRef(null);
  const limit=image?1024:4000;
  const valid=!!(lead && session && (text.trim()||image) && text.length<=limit && !reading);
  const reviewing=!!(review && valid && review.version===lead.version && review.session===session);
  function select(value){
    pick(value);
    const contact=eligible.find(c=>c.id===value);
    write(contact?draftFor(contact,w):"");
    attach(null);
    warn("");
    preview(null);
  }
  async function upload(event){
    const selected=event.target.files[0];
    if(!selected)return;
    event.target.value="";
    warn("");
    attach(null);
    if(!["image/jpeg","image/png"].includes(selected.type)||selected.size>2097152)return warn("Choose a PNG or JPEG up to 2 MB.");
    read(true);
    try{
      const url=await new Promise((resolve,reject)=>{
        const reader=new FileReader();
        reader.onload=()=>resolve(reader.result);
        reader.onerror=reject;
        reader.readAsDataURL(selected);
      });
      const img=new Image();
      img.src=url;
      await img.decode();
      attach({mime:selected.type,data:url.split(",")[1]});
    }catch{warn("Could not read the image. Choose another file.");}
    finally{read(false);}
  }
  async function submit(){
    const result=await send({contact:id,session,text:text.trim(),image,version:review.version,ref:review.ref});
    if(result?.submitted)select("");
    else warn("Check the log and your phone before trying again.");
  }
  return <section className="pad wa-compose">
    <h2>{reviewing?"Review follow-up":"New follow-up"}</h2>
    {reviewing ? <>
      <b>{lead.name} · +{lead.phone}</b>
      <div className="wa-preview">
        {image && <img src={"data:"+image.mime+";base64,"+image.data} alt="Greeting preview"/>}
        <p>{text.trim()}</p>
      </div>
      <div className="row">
        <button disabled={!!busy} onClick={()=>{preview(null);warn("");}}>Edit</button>
        <button disabled={!!busy} className="wa-primary" onClick={submit}><Send/>{busy==="send"?"Sending…":"Send via WhatsApp"}</button>
      </div>
    </> : <>
      <label>Recipient
        <select value={lead?.id || ""} disabled={!!busy || reading} onChange={e=>select(e.target.value)}>
          <option value="">Choose an opted-in lead</option>
          {eligible.map(c=><option key={c.id} value={c.id}>{c.name} · +{c.phone}</option>)}
        </select>
      </label>
      {!eligible.length && <p>No eligible leads yet. Record WhatsApp campaign permission in contact details after the customer opts in.</p>}
      {lead && <label>Use a template
        <select value="" onChange={e=>{
          const t=templates.find(x=>x.id===e.target.value);
          if(t)write(personalize(t.body,lead,w));
        }}>
          <option value="">Choose a saved pitch</option>
          {templates.map(t=><option key={t.id} value={t.id}>{t.name}</option>)}
        </select>
      </label>}
      <label>{image?"Caption (optional)":"Message"}
        <textarea disabled={!lead} value={text} onChange={e=>write(e.target.value)} placeholder="Choose a lead to start a personal message"/>
        <small className={text.length>limit?"error":""}>{text.length} / {limit}</small>
      </label>
      <input hidden ref={file} type="file" accept="image/jpeg,image/png" aria-label="Greeting image" onChange={upload}/>
      {image ? <div className="row wa-attachment">
        <img alt="Selected greeting" src={"data:"+image.mime+";base64,"+image.data}/>
        <button onClick={()=>attach(null)}><X/>Remove</button>
      </div> : <div>
        <button disabled={!lead || reading} onClick={()=>file.current.click()}><ImagePlus/>{reading?"Reading…":"Add greeting image"}</button>
        <small>JPEG or PNG · up to 2 MB</small>
      </div>}
      <button disabled={!valid || !!busy} className="wa-primary" onClick={()=>preview({version:lead.version,session,ref:crypto.randomUUID()})}>Review message <ArrowRight/></button>
      <small className="row"><ShieldCheck/>{session?"Only opted-in, open leads are listed.":"Connect WhatsApp to review and send."}</small>
    </>}
    {error && <p className="error" role="alert">{error}</p>}
  </section>;
}

function Activity({logs}) {
  const [errors,toggle]=useState(false);
  const list=errors?logs.filter(x=>x.level==="error"):logs;
  return <section className="pad">
    <div className="between"><h2 className="row"><Terminal/>Backend logs</h2>
      <label className="check"><input type="checkbox" checked={errors} onChange={e=>toggle(e.target.checked)}/>Errors only</label>
    </div>
    {!list.length ? <p>{errors?"No errors in recent activity.":"Connection, sending and delivery events will appear here."}</p> :
      <div className="wa-history">{list.map((entry,i)=>
        <div key={entry.at+i} className={"wa-entry "+entry.level}>
          <small>{new Date(entry.at).toLocaleString("en-IN",{day:"numeric",month:"short",hour:"2-digit",minute:"2-digit",second:"2-digit"})}</small>
          <b>{entry.stage}</b>
          <span>{entry.detail}</span><code>#{entry.ref.slice(0,8)}</code>
        </div>)}</div>}
  </section>;
}
