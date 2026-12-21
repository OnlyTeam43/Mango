import { DatabaseSync } from "node:sqlite";
import { randomUUID, createHmac, timingSafeEqual } from "node:crypto";
import express from "express";
import QRCode from "qrcode";
import { actions, uuid, validContent } from "./protocol.js";

async function bounded(work,ms){
  let timer;
  try {
    return await Promise.race([work,new Promise((_,reject)=>{
      timer=setTimeout(()=>reject(Error("Timeout")),ms);
    })]);
  } finally { clearTimeout(timer); }
}

export function createBridge({secret,filename,makeClient,forget,media,maxClients=2,output=console.log}){
  if(!secret || secret.length<32) throw Error("Set a private MANGO_WA_SECRET of at least 32 characters.");
  const db=new DatabaseSync(filename);
  db.exec(`
    PRAGMA journal_mode=WAL;
    CREATE TABLE IF NOT EXISTS entries(workspace TEXT,at TEXT,ref TEXT,stage TEXT,level TEXT,detail TEXT);
    CREATE INDEX IF NOT EXISTS history ON entries(workspace,at);
    CREATE TABLE IF NOT EXISTS attempts(workspace TEXT,ref TEXT,fingerprint TEXT,status TEXT,at INTEGER,PRIMARY KEY(workspace,ref));
    CREATE INDEX IF NOT EXISTS expiry ON attempts(at);
  `);
  const sessions=new Map();
  function record(w,ref,stage,detail,level="info"){
    // Only fixed diagnostic messages. Never forward raw WhatsApp errors or QR values.
    const at=new Date().toISOString();
    output(JSON.stringify({service:"whatsapp",workspace:w.slice(0,8),at,ref,stage,level,detail}));
    db.prepare("INSERT INTO entries VALUES(?,?,?,?,?,?)").run(w,at,ref,stage,level,detail);
    db.prepare("DELETE FROM entries WHERE workspace=? AND rowid NOT IN (SELECT rowid FROM entries WHERE workspace=? ORDER BY rowid DESC LIMIT 100)").run(w,w);
  }
  function snapshot(w){
    const s=sessions.get(w);
    return {
      state:s?.state || "idle",
      ...(s?.state==="qr" && {qr:s.qr}),
      ...(s?.state==="ready" && {sender:s.sender,session:s.session}),
      logs:db.prepare("SELECT at,ref,stage,level,detail FROM entries WHERE workspace=? ORDER BY rowid DESC LIMIT 40").all(w),
    };
  }
  async function close(w,ref,remove){
    const s=sessions.get(w) || {};
    if(s.closing)return s.closing;
    sessions.set(w,s);
    const linked=s.state==="ready" || s.state==="authenticated";
    clearTimeout(s.timer);
    s.state="closing";
    s.qr=null;
    s.closing=(async()=>{
      let failed=false;
      if(remove && linked){
        try{await bounded(s.client.logout(),6000);}catch{failed=true;}
      }
      try{await bounded(s.client?.destroy(),5000);}catch{failed=true;}
      if(remove){
        try{await forget(w);}catch{failed=true;}
        if(!failed)record(w,ref,"session","Session removed. Check Linked devices on your phone.");
      }
      if(failed)record(w,ref,"session","Cleanup incomplete. Unlink Mango on your phone and check the worker disk.","error");
      sessions.delete(w);
      return !failed;
    })();
    return s.closing;
  }
  function connect(w,ref){
    const client=makeClient(w);
    const s={client,state:"starting",session:randomUUID(),ids:new Map(),generation:0};
    sessions.set(w,s);
    const active=()=>sessions.get(w)===s && s.state!=="closing";
    function fail(stage,detail){
      if(!active())return;
      record(w,ref,stage,detail,"error");
      void close(w,ref,false);
    }
    function watchdog(ms,stage,detail){
      clearTimeout(s.timer);
      s.timer=setTimeout(()=>fail(stage,detail),ms);
      s.timer.unref();
    }
    record(w,ref,"browser","Starting Chromium and opening WhatsApp Web.");
    watchdog(100000,"browser","Startup timed out. Check Chromium and network access.");
    client.on("qr",async value=>{
      if(!active() || s.state==="ready")return;
      const generation=++s.generation;
      s.state="starting";
      if(generation>6)return fail("pairing","QR expired. Connect again.");
      watchdog(68000,"pairing","QR expired. Connect again.");
      try{
        const png=await QRCode.toDataURL(value,{width:320,margin:4,errorCorrectionLevel:"M"});
        if(!active() || s.state!=="starting" || generation!==s.generation)return;
        s.qr=png;
        s.state="qr";
        record(w,ref,"pairing",generation===1?"QR ready for scanning.":"QR refreshed.");
      }catch{fail("pairing","QR encoding failed. Reconnect.");}
    });
    client.on("authenticated",()=>{
      if(!active() || s.state==="ready")return;
      s.state="authenticated";
      s.qr=null;
      record(w,ref,"pairing","Authenticated. Loading WhatsApp.");
      watchdog(120000,"session","WhatsApp sync timed out. Reconnect to resume.");
    });
    client.on("ready",()=>{
      if(!active())return;
      const number=client.info?.wid?.user;
      if(!number)return fail("session","Unable to verify sender.");
      clearTimeout(s.timer);
      s.qr=null;
      s.sender="•••• "+String(number).slice(-4);
      s.state="ready";
      record(w,ref,"session","WhatsApp connected.");
    });
    client.on("auth_failure",()=>fail("pairing","Authentication failed. Remove the session and scan again."));
    client.on("disconnected",()=>fail("session","WhatsApp disconnected. Check Linked devices and reconnect."));
    client.on("error",()=>fail("session","WhatsApp client error. Reconnect to resume."));
    client.on("message_ack",(message,ack)=>{
      if(!active())return;
      const id=message?.id?._serialized;
      const sent=s.ids.get(id);
      const detail={"-1":"Delivery failed.",1:"WhatsApp server accepted the message.",2:"Delivered to recipient.",3:"Read receipt received."}[ack];
      if(!sent || !detail)return;
      record(w,sent,"receipt",detail,ack<0?"error":"info");
      if(ack<0 || ack>=3)s.ids.delete(id);
    });
    client.initialize().then(()=>{
      if(!active())return client.destroy();
      client.pupBrowser?.once("disconnected",()=>fail("browser","Chromium exited. Check memory and reconnect."));
    }).catch(err=>{
      const reason=String(err?.message || err);
      fail("browser",/timeout|timed out/i.test(reason)?"WhatsApp Web timed out. Check memory and network access.":
        /net::|navigation|dns/i.test(reason)?"WhatsApp Web could not load. Check network access and TLS.":
        /launch|executable|browser.*running/i.test(reason)?"Chromium launch failed. Check executable and permissions.":
        "WhatsApp initialization failed. Check browser compatibility and session storage.");
    });
  }

  async function send(w,ref,body,reject){
    const {phone,text,image,session}=body;
    if(!/^\d{7,15}$/.test(phone) || !validContent(body))return reject(400,"validation","Invalid recipient or message.");
    const fingerprint=createHmac("sha256",secret).update(JSON.stringify([phone,text,image?.mime,image?.data])).digest("hex");
    db.prepare("DELETE FROM attempts WHERE at<?").run(Date.now()-30*86400000);
    const prev=db.prepare("SELECT * FROM attempts WHERE workspace=? AND ref=?").get(w,ref);
    if(prev){
      if(prev.fingerprint!==fingerprint)return reject(409,"deduplication","This request ID belongs to a different message.");
      if(prev.status==="submitted")return {submitted:true,replay:true};
      return reject(409,"deduplication","Outcome uncertain. Check WhatsApp before sending again.");
    }
    const s=sessions.get(w);
    if(s?.state!=="ready" || session!==s.session)return reject(409,"session","Linked session changed. Refresh before sending.");
    if(s.busy)return reject(409,"queue","Another send is in progress.");
    s.busy=true;
    let submitted=false;
    try{
      record(w,ref,"lookup","Checking recipient registration.");
      const recipient=await bounded(s.client.getNumberId(phone),9000);
      if(!recipient?._serialized)return reject(422,"lookup","This number is not registered on WhatsApp.");
      if(s.state!=="ready")return reject(409,"session","WhatsApp disconnected before sending.");
      const content=image?media(image):text;
      record(w,ref,"send",image?"Submitting greeting image.":"Submitting text message.");
      // Reserve before the external side effect. Never blindly retry after a lost response.
      db.prepare("INSERT INTO attempts VALUES(?,?,?,'pending',?)").run(w,ref,fingerprint,Date.now());
      submitted=true;
      const message=await bounded(s.client.sendMessage(recipient._serialized,content,{
        ...(image && {caption:text}),sendSeen:false,linkPreview:false,
      }),20000);
      if(!message?.id?._serialized || message.ack===-1)throw Error("Unconfirmed");
      s.ids.set(message.id._serialized,ref);
      if(s.ids.size>500)s.ids.delete(s.ids.keys().next().value);
      db.prepare("UPDATE attempts SET status='submitted' WHERE workspace=? AND ref=?").run(w,ref);
      record(w,ref,"send","Submitted to WhatsApp Web.");
      if(message.ack>0)s.client.emit("message_ack",message,message.ack);
      return {submitted:true};
    }catch{
      return submitted?reject(502,"send","Send unconfirmed. Check WhatsApp before trying again."):
        reject(502,"lookup","Recipient lookup failed. Check WhatsApp connectivity.");
    }finally{s.busy=false;}
  }
  const app=express().disable("x-powered-by");
  app.get("/health",(req,res)=>res.json({ok:true}));
  app.use((req,res,next)=>{
    res.set("Cache-Control","no-store");
    const actual=Buffer.from(req.get("authorization") || "");
    const expected=Buffer.from("Bearer "+secret);
    if(actual.length!==expected.length || !timingSafeEqual(actual,expected))return res.sendStatus(401);
    next();
  });
  app.post("/v1/command",express.json({limit:"3mb"}),async(req,res)=>{
    const {workspace:w,action,ref}=req.body || {};
    if(!uuid(w)||!uuid(ref)||!actions.includes(action))return res.sendStatus(400);
    const reject=(code,stage,detail)=>{
      record(w,ref,stage,detail,"error");
      res.status(code);
      return {error:detail};
    };
    const s=sessions.get(w);
    let result;
    if(action==="connect" && !s){
      if(sessions.size>=maxClients)result=reject(503,"capacity","Worker full. Close an unused session.");
      else connect(w,ref);
    }
    if(action==="disconnect"){
      if(s?.busy || s?.state==="closing")result=reject(409,"session","Wait for the current operation to finish.");
      else if(!await close(w,ref,true)){
        res.status(502);
        result={error:"Check Linked devices and unlink Mango manually."};
      }
    }
    if(action==="send")result=await send(w,ref,req.body,reject);
    res.json({...snapshot(w),...result,ref});
  });
  app.use((err,req,res,next)=>{
    output(JSON.stringify({service:"whatsapp",stage:"worker",level:"error",code:err.status || 500}));
    res.status(err.status || 500).json({error:"Worker failed. Check the worker logs."});
  });
  return {app,async shutdown(){
    await Promise.all([...sessions.keys()].map(w=>close(w,randomUUID(),false)));
    db.close();
  }};
}
