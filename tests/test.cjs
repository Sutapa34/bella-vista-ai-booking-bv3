const fs=require('fs'),assert=require('node:assert/strict')
const dir = require('node:path').join(__dirname, '../workflows')
const [e,v,c,t,bk,h,a] = [
  "BV3 - Email Notification Service.json",
  "BV3 - Customer Verification Service.json",
  "BV3 - Booking Cancellation Service.json",
  "BV3 - Table Availability Service.json",
  "BV3 - Booking Service.json",
  "BV3 - Booking Confirmation Service.json",
  "BV3 - AI Customer Booking Agent.json"
].map(file => JSON.parse(fs.readFileSync(require('node:path').join(dir, file), 'utf8')))
let count=0
for(const w of [e,v,c,t,bk,h,a]){
 const names=new Set(w.nodes.map(n=>n.name));assert.equal(names.size,w.nodes.length)
 for(const [from,ports] of Object.entries(w.connections)){
 assert(names.has(from));for(const t of Object.values(ports).flat(2))assert(names.has(t.node),t.node)}
 for(const n of w.nodes){
 const js=n.parameters.jsCode
 if(js){new Function('$input','$',js);count++}
 for(const [,name] of JSON.stringify(n.parameters).matchAll(/\$\('([^']+)'\)/g))assert(names.has(name),name)
 }
}
console.log(count,'Code nodes compiled. Connection and named references resolved.')
const wrap=d=>({first:()=>({json:d}),all:()=>[...Array.isArray(d)?d:[d]].map(json=>({json}))})
const run=(w,i,d,ctx={})=>new Function('$input','$',w.nodes[Number.isInteger(i)?i:w.nodes.findIndex(n=>n.name===i)].parameters.jsCode)(wrap(d),name=>wrap(ctx[name]))[0].json
const hash='a'.repeat(64),ref='BV-999',id='12345678-4321-4abc-8abc-012345678abc',stamp=t=>new Date(Date.now()+t).toISOString()
const b={id:25,booking_reference:ref,status:'confirmed',updatedAt:stamp(-80000),guest_count:3,booking_date:'2099-04-01',booking_time:'18:30'}
const req={booking_reference:ref,verification_id:id,action:'confirm_cancellation',session_id_hash:hash,confirmation:true}
const ctx={'Find Existing Booking':b,'Validate Cancellation Request':run(c,10,req)}
const record={...req,id:71,booking_id:b.id,purpose:'booking_cancellation',status:'verified',attempt_count:0,createdAt:stamp(-40000),verified_at:stamp(-1000),expires_at:stamp(200000),last_sent_at:stamp(-30000),consumed_at:null}
assert(ctx['Validate Cancellation Request'].valid)
assert(run(c,7,b,ctx).cancellation_allowed)
assert(run(c,24,record,ctx).verification_valid)
for(const patch of [{session_id_hash:'b'.repeat(64)},{booking_id:71},{verification_id:'wrong'},{attempt_count:3},{consumed_at:stamp(-100)},{expires_at:stamp(-500)},{status:'pending'},{purpose:'other'},{createdAt:stamp(-120000)}])assert.equal(run(c,24,{...record,...patch},ctx).verification_valid,false)
assert(!run(c,10,{...req,confirmation:'true'}).valid)
const cmd=chatInput=>run(a,'Read Chat Command',{chatInput,sessionId:'s',session_id_hash:hash})
assert.equal(cmd('hello').route,'booking')
assert.equal(cmd('CANCEL '+ref).action,'request_cancellation')
assert.equal(cmd('CODE '+ref+' 012345').otp,'012345')
assert.equal(cmd('123456').route,'help')
const select=t=>run(a,'Match Latest Request',[record],{'Read Chat Command':cmd('CONFIRM CANCEL '+ref+' '+t)})
assert.equal(select(id.slice(-8)).verification_id,id)
assert.equal(select('00000000').verification_id,'')
assert(run(v,1,{...record,action:'verify_otp',otp:'012345'}).valid)
assert.equal(run(v,34,{attempt_count:2}).status,'locked')
assert.equal(run(c,'Preview Only',record).cancelled,false)
const mail={...b,customer_name:'Dummy',email:'test@example.org',booking_end_time:'20:30',notification_type:'booking_cancelled'}
const validated=run(e,1,mail)
assert(validated.valid);assert(run(e,4,validated).email_body.includes(ref))
const done=data=>run(c,'Return Cancellation Result',data,ctx)
assert(done({error:true}).cancelled);assert(!done({error:true}).notification_sent)
assert(done({...mail,status:'email_sent',success:true,notification_sent:true}).notification_sent)
assert.equal(c.nodes.find(n=>n.name==='Enable Booking Writes').parameters.conditions.conditions[0].leftValue,'={{ false }}')
console.log('PASS • simulated request, chat, session, lock, expiry, replay, changes, preview and receipt checks. No live calls.')
// Lightweight in-memory harness. No network, model or n8n runtime.
const crypto=require('crypto')
const workflows=[e,v,c,t,bk,h,a]
const db={restaurant_tables:[{id:4,capacity:4,is_active:true,table_number:'A'}],restaurant_bookings:[],customer_verifications:[]}
let writes=false,seq=100,deliveries=[],mailError=false
const pack=rows=>({first:()=>({json:rows[0]}),all:()=>rows.map(json=>({json}))})
for(const w of workflows)for(const node of w.nodes){
 const q=node.parameters
 if(q.workflowId){
 const child=workflows.find(z=>z.name===q.workflowId.cachedResultName)
 assert(child);assert.deepEqual(Object.keys(q.workflowInputs.value).sort(),child.nodes[0].parameters.workflowInputs.values.map(x=>x.name).sort())}
 if(q.operation==='update')assert(Object.keys(q.columns.value).length)
}
function simulate(w,input){
 const cache={},get=k=>pack(cache[k]),exec={id:++seq}
 let key=w.nodes[0].name,rows=[input]
 for(let turn=0;turn<90;turn++){
 const node=w.nodes.find(n=>n.name===key),q=node.parameters,d=rows[0]
 const clock={toISO:()=>new Date().toISOString(),minus:({minutes})=>({toISO:()=>stamp(-60000*minutes)})}
 const val=x=>typeof x==='string'&&x.startsWith('={{')?new Function('$json','$','$execution','$now','return ('+x.slice(3,-2)+')')(d,get,exec,clock):x
 const map=obj=>Object.fromEntries(Object.entries(obj).map(([k,x])=>[k,val(x)]))
 let branch=0
 const matches=r=>r.conditions.every(f=>{
 const l=val(f.leftValue),right=val(f.rightValue)
 switch(f.operator.operation){case 'exists':return l!=null;case 'equals':return l===right;case 'true':return l===true;case 'notEmpty':return !!l;default:throw Error(key)}})
 if(turn===0){}
 else if(q.jsCode)rows=new Function('$input','$',q.jsCode)(pack(rows),get).map(x=>x.json)
 else if(q.conditions)branch=(writes&&key.startsWith('Enable '))||matches(q.conditions)?0:1
 else if(q.rules)branch=q.rules.values.findIndex(r=>matches(r.conditions))
 else if(q.dataTableId){
 const tab=db[q.dataTableId.cachedResultName]
 if(!q.operation||q.operation==='insert'){
 const rec={id:tab.length+1,createdAt:stamp(0),updatedAt:stamp(0),consumed_at:null,...map(q.columns.value)}
 tab.push(rec);rows=[rec]
 }else{
 rows=tab.filter(x=>q.filters.conditions.every(f=>{
 const z=x[f.keyName],r=val(f.keyValue)
 switch(f.condition){case 'gt':return z>r;case 'isTrue':return z===true;case 'isEmpty':return z==null;default:return z===r}}))
 if(q.operation==='update')for(const x of rows)Object.assign(x,map(q.columns.value),{updatedAt:stamp(0)})
 if(q.limit)rows=rows.slice(0,q.limit)
 }
 }else if(q.workflowId)rows=[simulate(workflows.find(x=>x.name===q.workflowId.cachedResultName),map(q.workflowInputs.value))]
 else if(q.action==='generate')rows=[{...d,[q.dataPropertyName]:q.stringLength?'012345'+'a'.repeat(58):crypto.randomUUID()}]
 else if(q.action==='hmac')rows=[{...d,[q.dataPropertyName]:crypto.createHmac('sha256','synthetic').update(val(q.value)).digest('hex')}]
 else if(q.sendTo){if(mailError){branch=1;rows=[{error:'mock'}]}else{deliveries.push(val(q.subject));rows=[{id:'mock',threadId:'mock'}]}}
 else throw Error('Unhandled node '+key)
 if(!rows.length&&node.alwaysOutputData)rows=[{}]
 assert(rows.length,key);rows=structuredClone(rows);cache[key]=rows
 const next=w.connections[key]?.main?.[branch]?.[0]?.node
 if(!next)return rows[0]
 key=next
 }
 throw Error('loop')
}
const form={customer_name:'Demo',email:'test@example.org',phone:'9999999999',booking_date:'2099-05-02',booking_time:'18:00',guest_count:4}
const book=patch=>simulate(bk,{...form,...patch})
for(const tm of ['11:00','21:00'])assert(simulate(t,{...form,booking_time:tm}).available)
for(const tm of ['10:59','21:01','11:62'])assert(!simulate(t,{...form,booking_time:tm}).available)
assert(!simulate(t,{...form,guest_count:5}).available)
assert.equal(book().status,'preview_only');assert.equal(db.restaurant_bookings.length,0)
writes=true
const made=book();assert.equal(made.status,'booking_created');assert(made.notification_sent)
const reference={booking_reference:made.booking_reference}
assert.equal(book().status,'duplicate_booking')
assert(!simulate(t,{...form,booking_time:'19:59'}).available)
assert(simulate(t,{...form,booking_time:'20:00'}).available)
writes=false;assert.equal(simulate(h,reference).status,'preview_only')
writes=true;assert.equal(simulate(h,reference).status,'booking_confirmed')
assert.equal(simulate(h,reference).status,'already_confirmed')
const chat=(chatInput,sessionId='sample')=>simulate(a,{chatInput,sessionId,action:'sendMessage'}).output
const request='CANCEL '+made.booking_reference
assert.match(chat(request),/six digits/)
assert.match(chat(request),/wait/i)
const verify='CODE '+made.booking_reference+' 012345'
assert.doesNotMatch(chat(verify,'other'),/CONFIRM CANCEL/)
const prompt=chat(verify);assert.match(prompt,/CONFIRM CANCEL/)
const confirm=prompt.match(/CONFIRM CANCEL BV-\d+ [a-f0-9]{8}/)[0]
assert.doesNotMatch(chat(confirm,'other'),/has been cancelled/)
writes=false;assert.match(chat(confirm),/Preview/);assert.equal(db.restaurant_bookings[0].status,'confirmed')
writes=true;assert.match(chat(confirm),/has been cancelled/)
assert.equal(db.customer_verifications[0].status,'consumed')
assert.equal(db.restaurant_bookings[0].status,'cancelled')
assert.equal(simulate(h,reference).status,'confirmation_not_allowed')
chat(confirm);assert.equal(deliveries.length,4)
mailError=true;const again=book();assert.equal(again.status,'booking_created');assert.equal(again.notification_sent,false)
assert.equal(book().status,'duplicate_booking')
assert.match(chat('CANCEL '+again.booking_reference),/could not send|unable to send/i)
assert.equal(db.customer_verifications.at(-1).status,'delivery_failed')
console.log('PASS • mock lifecycle including capacity, overlap, confirmation, session, cancellation, rebooking, mail failure.')
