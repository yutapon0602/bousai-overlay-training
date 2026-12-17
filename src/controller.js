(() => {
  "use strict";
  const labels = {
    ja:{
      localBadge:"オフライン / 合成データのみ", heading:"配信防災オーバーレイ",
      lead:"録画素材やテスト映像に重ねる訓練テロップです。実際の災害情報は扱いません。",
      previewTitle:"映像プレビュー", wait:"画面収録の待機中", capture:"映像だけ表示", back:"操作画面へ戻る",
      controlEyebrow:"テスト操作", controlTitle:"表示を練習する",
      controlSub:"一連の流れを再生するか、各段階を手動で確認できます。",
      play:"一連を再生", replay:"はじめから再生", issue:"発報（合成）", update:"更新", cancel:"取消", reset:"リセット",
      footer:"録画・ローカルプレビュー専用です。避難や災害対応の判断に使わないでください。",
      trace:"訓練進行", marks:["発報","更新","取消","期限切れ"],
      phase:{empty:"操作を選ぶと訓練表示が始まります。",issue:"架空の発報を表示しました。",update:"架空シーンを更新しました。",cancel:"取り消しました。",expire:"表示期限が終了しました。"},
      names:{A:["架空警報 A / 初回","架空警報 A / 更新"],B:["架空警報 B / 期限確認","架空警報 B / 更新"],C:["架空警報 C / 手動確認","架空警報 C / 更新"]}
    },
    en:{
      localBadge:"Offline / synthetic data only", heading:"Disaster Overlay Practice",
      lead:"Practice placing an overlay in a recording or local preview. No real emergency information is used.",
      previewTitle:"Video preview", wait:"Waiting for a recording preview", capture:"Show overlay only", back:"Return to controls",
      controlEyebrow:"Rehearsal controls", controlTitle:"Practice the sequence",
      controlSub:"Play the full rehearsal or check each step on its own.",
      play:"Play rehearsal", replay:"Restart rehearsal", issue:"Issue (synthetic)", update:"Update", cancel:"Cancel", reset:"Reset",
      footer:"Local recording and preview only. Do not use for evacuation or disaster response decisions.",
      trace:"Rehearsal progress", marks:["Issue","Update","Cancel","Expiry"],
      phase:{empty:"Choose a control to start.",issue:"Synthetic warning displayed.",update:"Fictional scene updated.",cancel:"Fictional scene cancelled.",expire:"The display has expired."},
      names:{A:["Fictional warning A / initial","Fictional warning A / updated"],B:["Fictional warning B / expiry check","Fictional warning B / updated"],C:["Fictional warning C / manual check","Fictional warning C / updated"]}
    }
  };
  const $ = id => document.getElementById(id);
  const now = () => Math.floor(performance.now());
  const timed = [
    {at:0, type:"issue", id:"A", durationMs:5200},
    {at:2100, type:"update", id:"A", durationMs:5200},
    {at:4400, type:"cancel", id:"A"},
    {at:5300, type:"issue", id:"B", durationMs:3600}
  ];
  let model = Demo.init(now()), lang = "ja", auto = null, stageOnly = false;
  let phase = "empty", history = new Set(), revisions = new Set(), sceneKey = "", markKey = "";

  function dispatch(type, id, when, durationMs) {
    const event = type === "cancel" ? {id,seq:model.seq+1,type} : {id,seq:model.seq+1,type,durationMs};
    const next = Demo.reduce(model,event,when);
    if (next === model) return;
    model = next;
    phase = type;
    history.add(type);
    if (type === "update") revisions.add(id);
  }

  function tick() {
    const time = now();
    // Replay at scheduled timestamps, not at callback time. A hidden tab cannot
    // make an expired scene reappear when it becomes visible.
    if (auto) {
      while (auto.cursor < timed.length && time >= auto.origin + timed[auto.cursor].at) {
        const e = timed[auto.cursor++];
        dispatch(e.type,e.id,auto.origin+e.at,e.durationMs);
      }
    }
    const countExpired = s => s.rows.filter(r=>r.status==="expired").length;
    const before = countExpired(model);
    model = Demo.advance(model,time);
    if (countExpired(model) > before || (auto && time >= auto.origin + 8900 && auto.cursor === timed.length)) {
      phase = "expire";
      history.add("expire");
      if (auto && time >= auto.origin + 8900) auto = null;
    }
    render(time);
  }

  function clear() {
    model = Demo.init(now());
    phase = "empty";
    history = new Set();
    revisions = new Set();
    auto = null;
  }

  function render(time) {
    const s = Demo.view(model,time,lang);
    const l = labels[lang];
    $("overlayLabel").textContent = s.banner;
    const active = s.rows.filter(r=>r.status==="active");
    const fresh = s.rows.find(r=>r.status==="idle");
    const nextSceneKey = lang + JSON.stringify(active.map(r=>[r.id,revisions.has(r.id)]));
    if (sceneKey !== nextSceneKey) {
      $("scenes").replaceChildren(...active.map(r => {
        const el = document.createElement("div"), caption = document.createElement("span"), remaining = document.createElement("span");
        el.className = "scene";
        caption.textContent = l.names[r.id][revisions.has(r.id)?1:0];
        remaining.textContent = r.remainingSeconds + " s";
        remaining.setAttribute("aria-hidden","true");
        remaining.dataset.countdown=r.id;
        el.append(caption,remaining);
        return el;
      }));
      sceneKey = nextSceneKey;
    }
    for(const r of active) {
      const el=$('scenes').querySelector('[data-countdown="'+r.id+'"]');
      const value=r.remainingSeconds + " s";
      if(el && el.textContent!==value) el.textContent=value;
    }
    const key = lang + phase + Array.from(history).join("/");
    if (key !== markKey) {
      const types = ["issue","update","cancel","expire"];
      $("timeline").replaceChildren(...types.map((type,i)=>{
        const el = document.createElement("li");
        el.textContent = l.marks[i];
        if (phase === type) {el.className="active";el.setAttribute("aria-current","step");}
        else if (history.has(type)) el.className="done";
        return el;
      }));
      $("result").textContent=l.phase[phase];
      markKey=key;
    }
    $("issue").disabled = !fresh || active.length > 0;
    $("update").disabled = !active.length;
    $("cancel").disabled = !active.length;
    $("play").textContent = auto ? l.replay : l.play;
  }

  function setLanguage(code) {
    lang = code;
    document.documentElement.lang=code;
    const l=labels[code];
    document.title=l.heading;
    for (const key of ["localBadge","heading","lead","previewTitle","wait","controlEyebrow","controlTitle","controlSub","issue","update","cancel","reset","footer"]) $(key).textContent=l[key];
    $("timeline").setAttribute("aria-label",l.trace);
    $("ja").setAttribute("aria-pressed",String(code==="ja"));
    $("en").setAttribute("aria-pressed",String(code==="en"));
    $("capture").textContent=stageOnly?l.back:l.capture;
    render(now());
  }

  function manual(type) {
    tick();
    auto=null;
    const t=now();
    const s=Demo.view(model,t,lang);
    const r=s.rows.find(x=>x.status===(type==="issue"?"idle":"active"));
    if(r) dispatch(type,r.id,t,type==="issue"?9000:12500);
    render(t);
  }

  function toggleCapture(set) {
    stageOnly=set;
    document.body.classList.toggle("capture",set);
    $("capture").textContent=set?labels[lang].back:labels[lang].capture;
  }

  $("ja").addEventListener("click",()=>setLanguage("ja"));
  $("en").addEventListener("click",()=>setLanguage("en"));
  $("play").addEventListener("click",()=>{clear();auto={origin:now(),cursor:0};tick();});
  $("issue").addEventListener("click",()=>manual("issue"));
  $("update").addEventListener("click",()=>manual("update"));
  $("cancel").addEventListener("click",()=>manual("cancel"));
  $("reset").addEventListener("click",()=>{clear();tick();});
  $("capture").addEventListener("click",()=>toggleCapture(!stageOnly));
  document.addEventListener("keydown",e=>{if(e.key==="Escape"&&stageOnly)toggleCapture(false);});
  document.addEventListener("visibilitychange",tick);
  window.addEventListener("pageshow",tick);
  setLanguage("ja");
  setInterval(tick,150);
})();
