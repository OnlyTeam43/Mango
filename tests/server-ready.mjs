import {setTimeout as delay} from "node:timers/promises";
export async function serverReady(child,port) {
  for(let attempt=0;attempt<150;attempt++){
    if(child.exitCode!==null)throw Error("Test server exited during startup");
    try{
      const response=await fetch("http://127.0.0.1:"+port+"/api/config");
      if(response.ok && (await response.json()).provider==="local")return;
    }catch{}
    await delay(100);
  }
  throw Error("Local test server did not start");
}
