import test from "node:test";
import assert from "node:assert/strict";
import {randomUUID} from "node:crypto";
import {EventEmitter,once} from "node:events";
import {setTimeout as wait} from "node:timers/promises";
import {createBridge} from "../whatsapp-worker/bridge.js";
import {createCRM} from "../crm.js";

async function serve(t,app){
  const server=app.listen(0,"127.0.0.1");
  await once(server,"listening");
  t.after(()=>server.close());
  return "http://127.0.0.1:"+server.address().port;
}

test("WhatsApp owner pairing, opt-in, workspace isolation, text, greeting and reminders",async t=>{
  process.env.DB_PATH=":memory:";
  delete process.env.MANGO_WA_URL;
  const crm=await serve(t,await createCRM());
  let cookie="",workspace;
  async function api(path,body,status=200){
    const response=await fetch(crm+"/api/"+path,{method:body?"POST":"GET",headers:{"Content-Type":"application/json",cookie},body:JSON.stringify(body)});
    if(response.headers.has("set-cookie"))cookie=response.headers.get("set-cookie").split(";")[0];
    const result=await response.json();
    assert.equal(response.status,status,result.error);
    return result;
  }
  const command=(action,fields={},code)=>api("whatsapp",{workspace,action,...fields},code);
  await command("status",{},401);
  await api("access",{action:"register",email:"owner@example.com",password:"private test only",name:"Test"});
  workspace=(await api("state")).w.id;
  assert.equal((await command("status")).state,"setup");
  await command("connect",{workspace:randomUUID()},409);
  const entries=[],sent=[],secret=randomUUID();
  const client=Object.assign(new EventEmitter(),{
    info:{wid:{user:"919876543210"}},
    async initialize(){this.emit("qr","sensitive-qr-string");},
    async destroy(){this.destroyed=true;},
    async logout(){this.loggedOut=true;},
    async getNumberId(phone){return {_serialized:phone+"@c.us"};},
    async sendMessage(to,body,options){
      sent.push({to,body,options});
      return {id:{_serialized:"private-sent-id"},ack:1};
    }
  });
  const bridge=createBridge({filename:":memory:",secret,output:s=>entries.push(JSON.parse(s)),
    makeClient:()=>client,async forget(){},media:image=>({media:image.mime})});
  t.after(()=>bridge.shutdown());
  const url=await serve(t,bridge.app);
  assert.equal((await fetch(url+"/v1/command",{method:"POST"})).status,401);
  process.env.MANGO_WA_URL=url;
  process.env.MANGO_WA_SECRET=randomUUID();
  await command("connect",{},502);
  process.env.MANGO_WA_SECRET=secret;
  await command("connect");
  let status=await command("status");
  for(let i=0;i<50 && !status.qr;i++){await wait(15);status=await command("status");}
  assert.ok(status.qr.startsWith("data:image/png;base64,"));
  client.emit("authenticated");
  assert.equal((await command("status")).qr,undefined);
  client.emit("ready");
  const {session,sender}=await command("status");
  assert.equal(sender,"•••• 3210");
  const send=(fields,code)=>command("send",{session,ref:randomUUID(),text:"Private message",version:1,...fields},code);
  await api("action",{action:"lead",workspace,name:"Alice",phone:"+12025550135",marketing:true});
  await api("action",{action:"lead",workspace,name:"Bob",phone:"+12025550136",consent:true});
  const leads=(await api("state")).contacts;
  const contact=leads.find(x=>x.name==="Alice").id;
  await send({contact:leads.find(x=>x.name==="Bob").id},403);
  await send({contact:randomUUID()},403);
  await send({contact,version:0},409);
  await send({contact,session:randomUUID()},409);
  await send({contact,image:{mime:"image/png",data:"bm90YW5pbWFnZQ=="}},400);
  assert.equal(sent.length,0);
  const ref=randomUUID();
  assert.ok((await send({contact,phone:"911234567890",ref})).submitted);
  await send({contact,ref},409);
  assert.equal(sent[0].to,"12025550135@c.us");
  assert.equal(sent[0].body,"Private message");
  assert.equal((await api("history/"+contact)).filter(x=>x.kind==="WhatsApp").length,1);
  const state=await api("state");
  assert.equal(state.contacts.find(c=>c.id===contact).lastStatus,"Sent");
  assert.ok(state.tasks.some(x=>x.c===contact && x.title==="Follow up if no reply"));
  const image={mime:"image/png",data:"iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/aDYAAAAASUVORK5CYII="};
  await send({image,contact,version:2});
  assert.equal(sent.length,2);
  assert.equal(sent[1].body.media,"image/png");
  assert.equal(sent[1].options.caption,"Private message");
  client.emit("message_ack",{id:{_serialized:"private-sent-id"}},2);
  assert.match((await command("status")).logs[0].detail,/Delivered/);
  client.sendMessage=async()=>{throw Error("PRIVATE_ERROR");};
  const unknown={contact,version:3,ref:randomUUID()};
  await send(unknown,502);
  await send(unknown,409);
  await api("action",{action:"workspace",workspace,name:"B"});
  const first=workspace;
  workspace=(await api("state")).w.id;
  assert.deepEqual((await command("status")).logs,[]);
  await send({contact},403);
  await api("action",{action:"switch",workspace,id:first});
  workspace=first;
  await command("disconnect");
  assert.ok(client.loggedOut && client.destroyed);
  assert.equal((await command("status")).state,"idle");
  for(const value of [secret,"Private message","12025550135","919876543210","private-sent-id","sensitive-qr-string",image.data,"PRIVATE_ERROR"])
    assert.ok(!JSON.stringify(entries).includes(value));
});
