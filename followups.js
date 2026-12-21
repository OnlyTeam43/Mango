import { createHash, randomUUID } from "node:crypto";
import { actions, uuid, validContent } from "./whatsapp-worker/protocol.js";
import { closed } from "./src/core.js";

function workerConfig() {
  const secret = process.env.MANGO_WA_SECRET;
  try {
    const url = new URL(process.env.MANGO_WA_URL);
    if (!secret || secret.length<32 || url.username || url.password ||
        (url.protocol!=="https:" && !(url.protocol==="http:" && ["127.0.0.1","localhost","[::1]"].includes(url.hostname)))) return null;
    return {url:new URL("/v1/command",url),secret};
  } catch {return null;}
}

export function installFollowups({app,cloud,requireUser,one,check,transaction,communication}){
  app.post("/api/whatsapp",async(req,res)=>{
    const w=await requireUser(req);
    const p=req.body || {};
    check(!cloud || (cloud.db && cloud.role==="owner"),"Workspace owner and PostgreSQL required.",403);
    const allowed=(process.env.MANGO_WA_OWNERS || "").toLowerCase().split(",").map(x=>x.trim()).filter(Boolean);
    if(cloud && allowed.length)check(allowed.includes(cloud.user.email?.toLowerCase()),"This owner is not enabled for WhatsApp Followups.",403);
    check(p.workspace===w.id,"Reopen this business.",409);
    check(actions.includes(p.action),"Unknown WhatsApp command.");
    const sending=p.action==="send";
    const ref=sending?p.ref:randomUUID();
    check(uuid(ref),"Invalid request ID.");
    const command={workspace:w.id,action:p.action,ref};
    const report=(stage,code)=>console.error(JSON.stringify({
      service:"whatsapp-api",at:new Date().toISOString(),workspace:w.id.slice(0,8),ref,action:p.action,stage,code
    }));
    const fail=(status,stage,message)=>{
      report(stage,status);
      return res.status(status).json({error:message+" · "+stage+" #"+ref.slice(0,8)});
    };
    const config=workerConfig();
    if(!config){
      if(p.action==="status")return res.json({state:"setup",logs:[]});
      return fail(503,"configuration","Configure the WhatsApp worker first.");
    }
    let contact,eventId;
    if(sending){
      if(typeof p.contact!=="string" || !uuid(p.session) || !validContent(p))
        return fail(400,"validation","Use text or a JPEG/PNG up to 2 MB. Captions can have up to 1,024 characters.");
      contact=await one("SELECT * FROM contacts WHERE w=? AND id=?",w.id,p.contact);
      if(!contact?.marketing || !contact.phone || closed(contact.stage))
        return fail(403,"permission","Choose an open lead with WhatsApp campaign permission.");
      if(contact.version!==p.version)return fail(409,"recipient","Contact changed. Refresh and verify the recipient.");
      Object.assign(command,{session:p.session,phone:contact.phone,text:p.text.trim(),
        image:p.image?{mime:p.image.mime,data:p.image.data}:null});
      eventId=createHash("sha256").update("wa:"+w.id+":"+ref).digest("hex");
    }
    let result;
    try{
      const response=await fetch(config.url,{
        method:"POST",redirect:"error",signal:AbortSignal.timeout(sending?33000:14000),
        headers:{"Content-Type":"application/json",Authorization:"Bearer "+config.secret},
        body:JSON.stringify(command),
      });
      if([401,403].includes(response.status))return fail(502,"authentication","Worker rejected the server secret. Check both deployments.");
      result=await response.json();
      if(!response.ok || result.ref!==ref || (sending && !result.submitted))
        return fail([409,422,503].includes(response.status)?response.status:502,"worker",
          (result.ref===ref && result.error) || "Unexpected worker response. Check backend logs.");
    }catch(error){
      return fail(502,error.name==="TimeoutError"?"timeout":"connection",sending?
        "Outcome unknown. Check WhatsApp and logs before resending.":"Worker unavailable. Check the URL, health and network.");
    }
    if(sending){
      // Keep WhatsApp outside the DB transaction. A replay can repair a failed history write.
      try{
        await transaction(async()=>{
          if(await one("SELECT id FROM events WHERE w=? AND id=?",w.id,eventId))return;
          const current=await one("SELECT * FROM contacts WHERE w=? AND id=?",w.id,contact.id);
          check(current?.phone===contact.phone && current.version===contact.version);
          await communication(w,current,{channel:"WhatsApp",status:"Sent",
            body:[command.image && "Greeting image",command.text].filter(Boolean).join(" · ")},eventId);
        });
      }catch{
        report("crm_history",500);
        result.warning="Submitted, but CRM history did not update. Do not resend. Check #"+ref.slice(0,8);
      }
    }
    res.json(result);
  });
}
