import {createServer} from "node:http";
import {readFile} from "node:fs/promises";
import {resolve} from "node:path";
import {pathToFileURL} from "node:url";
import {getLatestEmergencyInfo,buildEmergencyTickerText} from "./bosai.ts";
const assets=new Map([["/obs/emergency",["overlay.html","text/html; charset=utf-8"]],["/overlay.css",["overlay.css","text/css; charset=utf-8"]],["/overlay.mjs",["overlay.mjs","text/javascript; charset=utf-8"]]]);
export function createOverlayServer(load=getLatestEmergencyInfo) {
  return createServer(async(req,res)=>{
    res.setHeader("X-Content-Type-Options","nosniff");
    res.setHeader("Content-Security-Policy","default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self'; base-uri 'none'");
    res.setHeader("Cache-Control","no-store");
    if(req.method!=="GET"){res.writeHead(405,{Allow:"GET"}).end();return;}
    try {
      const path=req.url?.split("?")[0];
      if(path==="/api/emergency/latest"){
        const status=await load();
        res.setHeader("Content-Type","application/json; charset=utf-8");
        res.end(JSON.stringify({...status,ticker:buildEmergencyTickerText(status)}));return;
      }
      const asset=assets.get(path);
      if(!asset){res.writeHead(404).end();return;}
      const bytes=await readFile(new URL(asset[0],import.meta.url));
      res.setHeader("Content-Type",asset[1]);res.end(bytes);
    } catch {res.writeHead(503).end();}
  });
}
if(process.argv[1] && import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
  const port=Number(process.env.PORT??8787);
  createOverlayServer().listen(port,"127.0.0.1",()=>console.log("OBS browser source: http://127.0.0.1:"+port+"/obs/emergency"));
}
