(function(root){
 'use strict';
 const day=value=>{
  if(typeof value!=='string'||!value)return '';
  if(/^\d{4}-\d{2}-\d{2}$/.test(value)){
   const date=new Date(value+'T00:00:00Z');
   return Number.isFinite(date.getTime())&&date.toISOString().slice(0,10)===value?value:'';
  }
  const date=new Date(value);
  if(!Number.isFinite(date.getTime()))return '';
  return new Date(date.getTime()+8*3600000).toISOString().slice(0,10);
 };
 const time=value=>/^\d{4}-\d{2}-\d{2}$/.test(value)?Date.parse(value+'T00:00:00+08:00'):Date.parse(value);
 function metadata(record,index={}){
  const candidates=[record.id,...(record.mergedIds||[])].map(id=>index[id]).filter(m=>m&&day(m.firstSyncedAt));
  candidates.sort((a,b)=>time(a.firstSyncedAt)-time(b.firstSyncedAt));
  const found=candidates[0];
  return found?{...found,date:day(found.firstSyncedAt)}:{firstSyncedAt:'',date:'',basis:'首次收录时间待核对'};
 }
 function rows(local,sources,index){
  return [...local.map(record=>({record,kind:'local'})),...sources.map(record=>({record,kind:'source'}))]
   .map(row=>({...row,intake:metadata(row.record,index)}))
   .sort((a,b)=>((a.intake.date||'9999').localeCompare(b.intake.date||'9999'))||
    (a.intake.date&&b.intake.date?time(a.intake.firstSyncedAt)-time(b.intake.firstSyncedAt):0)||a.record.id.localeCompare(b.record.id));
 }
 function groups(rows){
  const result=new Map();
  for(const row of rows){const key=row.intake.date||'unknown';if(!result.has(key))result.set(key,{date:key,count:0,estimated:false});const group=result.get(key);group.count++;group.estimated||=!!row.intake.estimated;}
  return [...result.values()].sort((a,b)=>(a.date==='unknown'?'9999':a.date).localeCompare(b.date==='unknown'?'9999':b.date));
 }
 const age=(date,today)=>day(date)&&day(today)?Math.max(0,Math.round((Date.parse(today+'T00:00:00Z')-Date.parse(day(date)+'T00:00:00Z'))/86400000)):null;
 const api={day,metadata,rows,groups,age};
 if(typeof module!=='undefined'&&module.exports)module.exports=api;
 root.WorkbenchTaskIntake=api;
})(typeof window!=='undefined'?window:globalThis);
