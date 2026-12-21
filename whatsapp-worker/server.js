import { mkdirSync } from "node:fs";
import { rm } from "node:fs/promises";
import { resolve, join } from "node:path";
import whatsapp from "whatsapp-web.js";
import { createBridge } from "./bridge.js";

const { Client, LocalAuth, MessageMedia } = whatsapp;
process.umask(0o077);
const dataPath = resolve(process.env.WA_DATA_DIR || "data/whatsapp");
mkdirSync(dataPath, {recursive:true, mode:0o700});
const bridge = createBridge({
  secret: process.env.MANGO_WA_SECRET,
  filename: join(dataPath,"activity.sqlite"),
  maxClients: Math.max(1,Number(process.env.WA_MAX_CLIENTS) || 2),
  makeClient(workspace) {
    return new Client({
      authStrategy: new LocalAuth({dataPath, clientId:workspace}),
      deviceName: "Mango Followups",
      webVersionCache:{type:"none"},
      authTimeoutMs:65000,
      puppeteer:{
        headless:true,
        executablePath: process.env.PUPPETEER_EXECUTABLE_PATH || undefined,
        args:["--disable-dev-shm-usage", ...(process.env.WA_CONTAINER === "1" ? ["--no-sandbox"] : [])],
        timeout:30000,
      },
    });
  },
  forget: workspace => rm(join(dataPath,"session-"+workspace), {recursive:true, force:true, maxRetries:3}),
  media: ({mime,data}) => new MessageMedia(mime,data,mime==="image/png"?"greeting.png":"greeting.jpg"),
});
const server = bridge.app.listen(Number(process.env.PORT || 3211),process.env.HOST || "127.0.0.1",
  ()=>console.log(JSON.stringify({service:"whatsapp",stage:"startup",status:"listening"})));
function stop(){
  server.close(async()=>{await bridge.shutdown();process.exit(0);});
}
process.once("SIGTERM",stop);
process.once("SIGINT",stop);
