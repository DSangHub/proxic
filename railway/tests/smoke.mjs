import assert from 'node:assert/strict';
const base=(process.argv[2]??'http://localhost:8080').replace(/\/$/,'');
const fetchPath=(path,options)=>fetch(base+path,options);
for(const [path,match] of [['/','Do more with your time'],['/dashboard','Your Proxic account'],['/proxies','Assign a Proxy'],['/approvals','Approvals'],['/assistant','Assign a chore'],['/calendar','Google Calendar']]){
 const r=await fetchPath(path);assert.equal(r.status,200,path);assert.match(await r.text(),new RegExp(match));console.log('PASS',path);
}
const health=await fetchPath('/api/health');const payload=await health.json();
assert.equal(payload.service,'proxic-railway');
assert.equal(payload.paymentExecution,false);
if(process.env.REQUIRE_DB==='1'){assert.equal(health.status,200);assert.equal(payload.database,'connected');}
console.log('PASS health',payload);
for(const [message,proxy,risk] of [['Pay electric bill','bill',4],['Schedule a dentist appointment','appointment',3],['Remind me to renew registration','task',1]]){
 const r=await fetchPath('/api/proxy',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({message})});
 assert.equal(r.status,201);const proposal=await r.json();assert.equal(proposal.proxy,proxy);assert.equal(proposal.riskLevel,risk);assert.equal(proposal.requiresApproval,risk>=3);console.log('PASS proxy',proxy);
}
const bad=await fetchPath('/api/proxy',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({message:'   '})});assert.equal(bad.status,400);console.log('PASS input validation');
for(const path of ['payment-policies','approvals','bills','me','tasks','appointments','calendar']){
 const r=await fetchPath('/api/'+path);assert.equal(r.status,401,path);console.log('PASS protected',path);
}

const aiGuard=await fetchPath('/api/ai/interpret',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({message:'Practice test',localDate:'2026-12-21',timeZone:'UTC'})});assert.equal(aiGuard.status,401);console.log('PASS protected AI');
const calGuard=await fetchPath('/api/calendar/connect',{method:'POST'});assert.equal(calGuard.status,401);console.log('PASS protected Calendar connect');
