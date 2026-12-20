import assert from "node:assert/strict";
import test from "node:test";
import {once} from "node:events";
import {fetchLatestEmergencyInfo,buildEmergencyTickerText} from "./bosai.ts";
import {createOverlayServer} from "./server.mjs";
const now=new Date("2026-12-20T03:24:00Z");
const atom=(title,at)=>"<feed><entry><title>"+title+"</title><updated>"+at+"</updated></entry></feed>";
const get=(xml)=>fetchLatestEmergencyInfo(now,async()=>new Response(xml));
test("recent bulletin keeps official title and source",async()=>{
  const s=await get(atom("震度速報","2026-12-20T03:20:00Z"));
  assert.equal(s.hasAlert,true);assert.equal(s.message,"震度速報");
  assert.equal(s.level,"info");assert.match(buildEmergencyTickerText(s),/気象庁/);
});
test("old, future, malformed, rehearsal and EEW titles are not shown",async()=>{
  for(const [title,at] of [["震度速報","2026-12-20T03:14:00Z"],["震度速報","2026-12-20T03:25:00Z"],["震度速報","unknown"],["訓練・震度速報","2026-12-20T03:20:00Z"],["緊急地震速報","2026-12-20T03:20:00Z"]]){
    assert.equal((await get(atom(title,at))).hasAlert,false);
  }
});
test("network errors and empty feeds are transparent",async()=>{
  assert.equal((await get("<feed/>")).hasAlert,false);
  assert.equal((await fetchLatestEmergencyInfo(now,async()=>{throw new Error("offline");})).hasAlert,false);
});
test("local HTTP route serves the OBS page, styles and JSON",async(t)=>{
  const app=createOverlayServer(()=>get(atom("震度速報","2026-12-20T03:20:00Z"))).listen(0,"127.0.0.1");
  t.after(()=>app.close()); await once(app,"listening");
  const url="http://127.0.0.1:"+app.address().port;
  const page=await fetch(url+"/obs/emergency"); assert.equal(page.status,200); assert.match(await page.text(),/id="overlay" hidden/);
  assert.match(await(await fetch(url+"/overlay.css")).text(),/background: transparent/);
  assert.match((await(await fetch(url+"/api/emergency/latest")).json()).ticker,/震度速報/);
  assert.equal((await fetch(url+"/other")).status,404);
});

test("a healthy recent feed is kept whether the other source times out or throws",async()=>{
  for (const good of ["extra.xml","eqvol.xml"]) {
    for (const failure of ["network","http"]) {
      const s=await fetchLatestEmergencyInfo(now,async(url)=>{
        if(String(url).endsWith(good)) return new Response(atom("震度速報","2026-12-20T03:20:00Z"));
        if(failure==="http") return new Response("",{status:503});
        throw new DOMException("Timed out","TimeoutError");
      });
      assert.equal(s.feedStatus,"partial");
      assert.equal(s.hasAlert,true);
      assert.equal(s.message,"震度速報");
    }
  }
});
test("diagnostics distinguish no current bulletin from upstream outages",async()=>{
  for (const [kind,fetcher] of [
    ["available",async()=>new Response("<feed/>")],
    ["unavailable",async()=>{throw new Error("offline");}],
    ["partial",async(url)=>String(url).endsWith("extra.xml")?new Response("<feed/>"):new Response("",{status:503})],
  ]) {
    const s=await fetchLatestEmergencyInfo(now,fetcher);
    assert.equal(s.feedStatus,kind);
    assert.equal(s.hasAlert,false);
    assert.equal(buildEmergencyTickerText(s),null);
  }
});
