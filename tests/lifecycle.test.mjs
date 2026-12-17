import test from "node:test";
import assert from "node:assert/strict";
import { Demo } from "../src/lifecycle.mjs";

const step=(type,seq,id="A",durationMs=3000)=>type==="cancel"?{type,seq,id}:{type,seq,id,durationMs};
const seen=(s,at=0,i=0)=>Demo.view(s,at).rows[i];

test("startup safety labels are always present in both languages",()=>{
  assert.match(Demo.view(Demo.init(),0).banner,/実際の警報ではありません/);
  assert.match(Demo.view(Demo.init(),0,"en").banner,/NOT A REAL WARNING/);
  assert.ok(Demo.view(Demo.init(),0).rows.every(r=>r.status==="idle"));
});
test("issue and update produce distinct, rounded deadlines",()=>{
  let s=Demo.reduce(Demo.init(100),step("issue",1),100);
  assert.equal(seen(s,1000).remainingSeconds,3);
  s=Demo.reduce(s,step("update",2,"A",4500),1100);
  assert.equal(seen(s,1100).remainingSeconds,5);
  assert.equal(seen(s,5599).remainingSeconds,1);
  assert.equal(seen(s,5600).status,"expired");
  assert.equal(seen(s,5600).remainingSeconds,null);
});
test("duplicate and out-of-order events cannot reset a deadline",()=>{
  const s=Demo.reduce(Demo.init(),step("issue",2),100);
  for(const n of [0,1,2])assert.equal(Demo.reduce(s,step("update",n),500),s);
});
test("an expired event cannot be updated or resurrected",()=>{
  let s=Demo.reduce(Demo.init(),step("issue",1),100);
  s=Demo.advance(s,20000);
  assert.equal(seen(s,10).status,"expired");
  assert.equal(Demo.reduce(s,step("update",2),25000),s);
  assert.equal(Demo.reduce(s,step("issue",2),25000),s);
});
test("cancellation removes display and blocks late issuance",()=>{
  const s=Demo.reduce(Demo.reduce(Demo.init(),step("issue",1),100),step("cancel",2),200);
  assert.equal(seen(s,200).status,"cancelled");
  assert.equal(Demo.reduce(s,step("issue",3),300),s);
  assert.equal(Demo.reduce(s,step("update",3),300),s);
});
test("cancellation received before issuance creates a tombstone",()=>{
  const s=Demo.reduce(Demo.init(),step("cancel",4,"B"),100);
  assert.equal(seen(s,100,1).status,"cancelled");
  assert.equal(Demo.reduce(s,step("issue",5,"B"),200),s);
});
test("arbitrary IDs and supplied message or URL fields are not accepted",()=>{
  const s=Demo.init();
  for(const e of [step("issue",1,"Unknown"),{...step("issue",1),message:"external"},{...step("issue",1),url:"https://example.invalid/"}])assert.equal(Demo.reduce(s,e,100),s);
});
test("durations and clock bounds are enforced",()=>{
  const s=Demo.init();
  for(const n of [0,999,300001,Infinity,NaN,"5000"])assert.equal(Demo.reduce(s,step("issue",1,"A",n),100),s);
  assert.equal(Demo.reduce(s,step("issue",1),-1),s);
});
test("a rehearsed second scene expires after the first was cancelled",()=>{
  let s=Demo.init(100);
  for(const [t,e] of [[100,step("issue",1)],[2200,step("update",2)],[4500,step("cancel",3)],[5400,step("issue",4,"B",3600)]])s=Demo.reduce(s,e,t);
  assert.equal(seen(s,8980,1).status,"active");
  assert.deepEqual(Demo.view(s,9000).rows.map(r=>r.status),["cancelled","expired","idle"]);
});
