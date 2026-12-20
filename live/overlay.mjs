const overlay=document.getElementById("overlay"), text=document.getElementById("text"), track=document.getElementById("track");
async function refresh() {
  try {
    const response=await fetch("/api/emergency/latest",{cache:"no-store",signal:AbortSignal.timeout(8000)});
    if(!response.ok) throw new Error("unavailable");
    const status=await response.json(), age=Date.now()-Date.parse(status.updatedAt);
    if(status.ok!==true || status.hasAlert!==true || typeof status.ticker!=="string" || !status.ticker.trim() || !Number.isFinite(age) || age<0 || age>=600000) throw new Error("not current");
    if(text.textContent!==status.ticker) {
      text.textContent=status.ticker;
      track.style.setProperty("--ticker-duration",Math.min(90,Math.max(32,Math.ceil(status.ticker.length*0.34)))+"s");
    }
    overlay.hidden=false;
  } catch { overlay.hidden=true; text.textContent=""; }
  finally { setTimeout(refresh,20000); }
}
void refresh();
