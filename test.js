/* Automated regression suite. Run: node test.js (Node.js 18+; no packages). */
"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const core = require("./app.js");
const html = fs.readFileSync(path.join(__dirname, "index.html"), "utf8");
const css = fs.readFileSync(path.join(__dirname, "styles.css"), "utf8");
const source = fs.readFileSync(path.join(__dirname, "app.js"), "utf8");
const offline = fs.readFileSync(path.join(__dirname, "Prosper_Paycheck_Planner_Offline.html"), "utf8");
let passed = 0;
function test(name, fn) {
  fn();
  console.log("PASS " + name);
  passed++;
}
const plan = {paycheck:"1800", essentials:"950", "minimum-debt":"160", "extra-debt":"90", emergency:"125", sinking:"175", "other-goals":"100"};
function cents(value) { return core.parseMoney(value).cents; }
test("blank and whitespace mean zero", () => { for (const raw of ["", "  "]) assert.deepEqual(core.parseMoney(raw), {valid:true,cents:0,blank:true}); });
test("decimal and leading-zero inputs are exact", () => {
  for (const [raw,expected] of [["0",0],[".01",1],["0.10",10],["10.2",1020],["12.",1200],["0001.23",123],["999999999.99",99999999999]]) assert.equal(cents(raw),expected);
});
test("invalid, negative, scientific, excess precision and out-of-range input rejected", () => {
  for (const raw of ["-1","NaN","abc","1e3","1.001","$5","1,000","1..2",".","+5","1000000000","Infinity"]) assert.equal(core.parseMoney(raw).valid,false,raw);
});
test("all blank gives zero totals and blank state", () => {
  const r=core.calculate({},"biweekly",""); assert.equal(r.allocated,0); assert.equal(r.remaining,0); assert.equal(r.state,"blank"); assert.equal(r.annual.income,0);
});
test("explicit zero gives zero state", () => assert.equal(core.calculate({paycheck:"0"},"monthly","").state,"zero"));
test("exact-cent addition", () => {
  const r=core.calculate({paycheck:"0.30",essentials:"0.10",emergency:"0.20"},"weekly","");
  assert.equal(r.allocated,30); assert.equal(r.remaining,0); assert.equal(r.state,"zero");
});
test("all allocations and surplus", () => {
  const r=core.calculate(plan,"biweekly","");
  assert.equal(r.allocated,160000); assert.equal(r.remaining,20000); assert.equal(r.savings,30000); assert.equal(r.debt,25000); assert.equal(r.state,"surplus");
  assert.deepEqual(r.annual,{income:4680000,savings:780000,debt:650000,remaining:520000});
});
test("negative remainder and annual shortfall preserved", () => {
  const r=core.calculate({paycheck:"100.01",essentials:"110.02"},"monthly","");
  assert.equal(r.remaining,-1001); assert.equal(r.annual.remaining,-12012); assert.equal(r.state,"shortfall"); assert.equal(core.formatMoney(r.remaining),"-$10.01");
});
test("blank paycheck with nonzero allocation is shortfall", () => assert.equal(core.calculate({essentials:"1"},"weekly","").remaining,-100));
test("all four frequencies", () => {
  for (const [f,n] of Object.entries({weekly:52,biweekly:26,semimonthly:24,monthly:12})) {
    const r=core.calculate(plan,f,""); assert.equal(r.count.count,n); assert.equal(r.annual.income,180000*n); assert.equal(r.annual.remaining,20000*n);
  }
});
test("override 27, 53 and bounds", () => {
  assert.equal(core.calculate(plan,"biweekly","27").annual.income,4860000);
  assert.equal(core.calculate(plan,"weekly","53").count.count,53);
  for (const n of ["1","366"]) assert.equal(core.parseCount(n,"monthly").valid,true);
  for (const n of ["0","367","-1","2.5","1e2","abc"]) assert.equal(core.parseCount(n,"monthly").valid,false,n);
});
test("invalid override does not suppress valid paycheck totals", () => {
  const r=core.calculate(plan,"weekly","-2"); assert.equal(r.valid,true); assert.equal(r.remaining,20000); assert.equal(r.annual,null);
});
test("invalid money prevents partial/stale totals", () => {
  const r=core.calculate({...plan,essentials:"bad"},"weekly",""); assert.equal(r.valid,false); assert.equal(r.remaining,undefined);
});
test("bounded worst case stays safe and exact", () => {
  const max=Object.fromEntries(core.MONEY_FIELDS.map(k=>[k,"999999999.99"]));
  const r=core.calculate(max,"weekly","366");
  assert.equal(r.allocated,599999999994); assert.equal(r.remaining,-499999999995); assert.equal(r.annual.remaining,-182999999998170); assert.ok(Number.isSafeInteger(r.annual.remaining));
});
test("currency labels preserve signs and trailing cents", () => {
  assert.equal(core.formatMoney(0),"$0.00"); assert.equal(core.formatMoney(-123456),"-$1,234.56"); assert.equal(core.formatMoney(1),"$0.01");
});

/* Minimal DOM adapter tests actual app event handlers and rendered string outputs.
   This is NOT a browser rendering, screen-reader, or keyboard engine. */
function mount(sharedStorage = new Map(), opts = {}) {
  class Element {
    constructor(id) {
      this.id=id; this.value=""; this.checked=false; this.hidden=false; this.textContent="";
      this.attributes={}; this.dataset={}; this.style={}; this.listeners={}; this.mirror=null;
      const classes=new Set();
      this.classList={contains:x=>classes.has(x),toggle:(x,on)=>on?classes.add(x):classes.delete(x)};
      this.parentElement={classList:{contains:()=>false}};
    }
    setAttribute(k,v){this.attributes[k]=v;}
    addEventListener(k,fn){this.listeners[k]=fn;}
    dispatch(k){if(this.listeners[k])this.listeners[k]();}
    after(el){this.mirror=el;}
    focus(){this.focused=true;}
    get selectedOptions(){return [{textContent:({weekly:"Weekly",biweekly:"Every two weeks",semimonthly:"Twice a month",monthly:"Monthly"})[this.value]}];}
  }
  const els=Object.fromEntries([...html.matchAll(/\bid="([^"]+)"/g)].map(m=>[m[1],new Element(m[1])]));
  const winListeners={}; let confirmed=true, confirmCount=0, printCount=0, writes=0, deletes=0;
  const window={confirm:()=>{confirmCount++;return confirmed;},print:()=>{printCount++;},addEventListener:(id,fn)=>{winListeners[id]=fn;}};
  const localStorage={
    getItem:k=>{if(opts.failStorage)throw Error("blocked");return sharedStorage.get(k)??null;},
    setItem:(k,v)=>{if(opts.failStorage)throw Error("blocked");writes++;sharedStorage.set(k,v);},
    removeItem:k=>{if(opts.failStorage)throw Error("blocked");deletes++;sharedStorage.delete(k);}
  };
  const document={readyState:"complete",getElementById:id=>els[id],createElement:()=>new Element("mirror")};
  const context=vm.createContext({window,document,localStorage,Intl,console,setTimeout:fn=>{fn();return 1;},clearTimeout:()=>{}});
  vm.runInContext(source,context);
  return {els,window,storage:sharedStorage,
    input:(id,value)=>{els[id].value=value;els[id].dispatch(id==="frequency"?"change":"input");},
    check:(id,value)=>{els[id].checked=value;els[id].dispatch("change");},
    click:id=>els[id].dispatch("click"), text:id=>els[id].textContent,
    confirm:decision=>{confirmed=decision;}, counts:()=>({confirmCount,printCount,writes,deletes}),
    beforeprint:()=>winListeners.beforeprint()
  };
}
test("input handlers render live balances and field errors", () => {
  const a=mount(); for (const [id,v] of Object.entries(plan)) a.input(id,v);
  assert.equal(a.text("allocated-display"),"$1,600.00"); assert.equal(a.text("remaining-display"),"$200.00"); assert.equal(a.text("annual-income"),"$46,800.00");
  a.input("essentials","-1"); assert.equal(a.els.essentials.attributes["aria-invalid"],"true"); assert.equal(a.els["essentials-error"].hidden,false); assert.equal(a.text("remaining-display"),"—");
  a.input("essentials","2000"); assert.equal(a.els.essentials.attributes["aria-invalid"],"false"); assert.equal(a.text("remaining-display"),"-$850.00"); assert.equal(a.els["remaining-card"].dataset.state,"shortfall");
});
test("frequency and override UI updates; invalid override isolates projections", () => {
  const a=mount(); a.input("paycheck","100"); a.input("frequency","weekly"); assert.equal(a.text("annual-income"),"$5,200.00");
  a.input("yearly-count","53"); assert.equal(a.text("annual-income"),"$5,300.00"); a.input("frequency","monthly"); assert.equal(a.text("annual-income"),"$5,300.00");
  a.input("yearly-count",""); assert.equal(a.text("annual-income"),"$1,200.00");
  a.input("yearly-count","0"); assert.equal(a.text("annual-income"),"—"); assert.equal(a.text("remaining-display"),"$100.00");
});
test("default no storage; opt-in restore and delete", () => {
  const a=mount(); a.input("paycheck","123.45"); a.check("check-1",true); assert.equal(a.storage.size,0);
  a.check("save-opt-in",true); assert.equal(a.storage.size,1);
  const b=mount(a.storage); assert.equal(b.els.paycheck.value,"123.45"); assert.equal(b.els["check-1"].checked,true); assert.equal(b.els["save-opt-in"].checked,true);
  b.click("delete-saved"); assert.equal(b.storage.size,0); assert.equal(b.els.paycheck.value,"123.45"); assert.equal(b.els["save-opt-in"].checked,false);
  const c=mount(b.storage); assert.equal(c.els.paycheck.value,"");
});
test("invalid changes do not persist arbitrary text", () => {
  const a=mount();a.input("paycheck","40");a.check("save-opt-in",true); const before=[...a.storage.values()][0];
  a.input("paycheck","invalid text");assert.equal([...a.storage.values()][0],before); assert.match(a.text("storage-status"),/Fix invalid/);
  a.check("save-opt-in",false); assert.equal(a.storage.size,0);
});
test("reset cancel preserves and confirm clears all settings and saving", () => {
  const a=mount();a.input("paycheck","100");a.input("frequency","weekly");a.input("yearly-count","53");a.check("check-2",true);a.check("save-opt-in",true);
  a.confirm(false);a.click("reset");assert.equal(a.els.paycheck.value,"100");assert.equal(a.storage.size,1);
  a.confirm(true);a.click("reset");assert.equal(a.els.paycheck.value,"");assert.equal(a.els.frequency.value,"biweekly");assert.equal(a.els["yearly-count"].value,"");assert.equal(a.els["check-2"].checked,false);assert.equal(a.storage.size,0);assert.equal(a.els.paycheck.focused,true);
});
test("weekly reset confirms and keeps financial inputs", () => {
  const a=mount();a.input("paycheck","100");a.check("check-1",true);assert.equal(a.text("checklist-progress"),"1 of 5 complete");
  a.confirm(false);a.click("reset-checklist");assert.equal(a.els["check-1"].checked,true);
  a.confirm(true);a.click("reset-checklist");assert.equal(a.text("checklist-progress"),"0 of 5 complete");assert.equal(a.els.paycheck.value,"100");
});
test("print button calls print and prepares printable values", () => {
  const a=mount();a.input("paycheck","250.25");a.click("print");assert.equal(a.counts().printCount,1);assert.equal(a.els.paycheck.mirror.textContent,"$250.25");
  a.beforeprint();assert.equal(a.els.paycheck.mirror.textContent,"$250.25");
});
test("storage exceptions show warnings without breaking math", () => {
  const a=mount(new Map(),{failStorage:true});a.input("paycheck","10");a.check("save-opt-in",true);assert.equal(a.els["save-opt-in"].checked,false);assert.equal(a.text("remaining-display"),"$10.00");
  a.click("delete-saved");assert.match(a.text("storage-status"),/Could not confirm deletion/);
});
test("offline build contains exact source and no external assets", () => {
  assert.equal(offline,html.replace('<link rel="stylesheet" href="styles.css">','<style>\n'+css+'\n</style>').replace('<script src="app.js" defer></script>','<script>\n'+source+'\n</script>'));
  assert.doesNotMatch(offline,/<(?:script|link)\b[^>]*(?:src|href)=/i);
  assert.doesNotMatch(source,/\b(?:fetch|XMLHttpRequest|WebSocket|sendBeacon)\s*\(/);
});
test("static accessibility references and responsive/print rules", () => {
  const ids=[...html.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]);
  assert.equal(new Set(ids).size,ids.length);
  for (const m of html.matchAll(/\b(?:for|aria-describedby|aria-labelledby)="([^"]+)"/g)) for (const id of m[1].split(/\s+/)) assert.ok(ids.includes(id),id);
  for (const id of [...core.MONEY_FIELDS,"yearly-count","frequency"]) assert.match(html,new RegExp('<label for="'+id+'"'));
  assert.match(html,/href="#main"/);assert.match(html,/role="status"/);assert.match(css,/:focus-visible/);assert.match(css,/@media \(max-width: 520px\)/);assert.match(css,/@media print/);
});
console.log("\n"+passed+" automated tests passed.");
module.exports = { passed };
