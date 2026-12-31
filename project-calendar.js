(function(root){
'use strict';
const labels={lineOne:WB.labels.lineOne,day:WB.labels.day};
const isMine=p=>(p.owner||'').split(/[,，、]/).some(name=>name.trim()===WB.settings.me);
const badge=()=>{const e=E('span','我','my-project-badge');e.title='我负责 · '+WB.settings.me;e.setAttribute('aria-label','我负责');return e;};
const supplements=p=>(root.PROJECT_ENVIRONMENT_SUPPLEMENT?.items||[]).filter(e=>e.name===p.name&&e.product===p.product).sort((a,b)=>b.asOf.localeCompare(a.asOf));
const supplement=p=>supplements(p)[0];
const evidenceText=p=>(p.recordProgress||[]).map(e=>e.text).join('，')+' '+(p.environment||'')+' '+(p.notes||'')+' '+(supplements(p).map(e=>e.text).join('，')||p.text||'');
const specialEnvEvidence=p=>/专用环境/.test(evidenceText(p))?'explicit':'';
const isSpecialEnv=p=>Boolean(specialEnvEvidence(p));
const specialEnvBadge=p=>{const e=E('span',specialEnvEvidence(p)==='explicit'?'专用环境':'专用环境待确认','specialEnv-badge');e.title=(specialEnvEvidence(p)==='explicit'?'资料明确标注：':'资料环境线索，项目属性待确认：')+evidenceText(p);return e;};
const done=p=>['已上线','已验收'].includes(p.status);
const E=(tag,text,cls)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e;};
let month=WorkbenchCore.todayInShanghai().slice(0,7),range='recent',own=false,status='all',selectedDate=WorkbenchCore.todayInShanghai();
const near=(date,today)=>Math.abs(Date.parse(date)-Date.parse(today))<=30*86400000;
function mount(target,{product,keyword}){
 const data=root.PROJECT_CALENDAR_DATA,today=WorkbenchCore.todayInShanghai();target.replaceChildren();
 const filtered=data.projects.filter(p=>!p.historicalOnly&&p.status!=='搁置'&&!p.dateIsPlanOnly&&(product==='all'||p.product===product)&&(!own||isMine(p))&&(JSON.stringify(p)+' '+evidenceText(p)).toLowerCase().includes(keyword.toLowerCase())&&(status==='all'||(status==='pending'?!done(p):done(p))));
 const current=filtered.filter(p=>p.date&&p.date.startsWith(month));
 const toolbar=E('div',undefined,'calendar-toolbar');const heading=E('div',undefined,'calendar-month-heading');heading.append(E('h2',month.replace('-',' 年 ')+' 月'),E('span',current.length+' 条项目安排','calendar-month-count'));toolbar.append(heading);
 const controls=E('div',undefined,'calendar-nav');for(const [text,n] of [['‹',-1],['今天',0],['›',1]]){const button=E('button',text,'button');button.setAttribute('aria-label',n<0?'上个月':n>0?'下个月':'回到今天');button.onclick=()=>{const d=n===0?new Date(today+'T12:00:00'):new Date(month+'-15T12:00:00');if(n)d.setMonth(d.getMonth()+n);month=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0');selectedDate=n===0?today:month+'-01';range='month';mount(target,{product,keyword});};controls.append(button);}
 const st=E('select');st.setAttribute('aria-label','上线状态');for(const [v,t]of [['all','全部状态'],['pending','计划 / 实施中 / 待核实'],['done','已上线 / 已验收']]){const o=E('option',t);o.value=v;o.selected=status===v;st.append(o);}st.onchange=()=>{status=st.value;mount(target,{product,keyword});};const mine=E('button',own?'本人负责 ✓':'本人负责','button');mine.setAttribute('aria-pressed',String(own));mine.onclick=()=>{own=!own;mount(target,{product,keyword});};controls.append(st,mine);toolbar.append(controls);target.append(toolbar);
 const legend=E('div',undefined,'calendar-key');legend.append(E('span',WB.labels.lineOne,'key-lineOne'),E('span',WB.labels.day,'key-day'),E('small','点击日期查看当天安排 · 源表计划不等于已上线'));target.append(legend);
 const layout=E('div',undefined,'calendar-layout'),grid=E('div',undefined,'launch-month redesigned-month'),side=E('aside',undefined,'calendar-day-panel');
 for(const w of ['一','二','三','四','五','六','日'])grid.append(E('div',w,'launch-weekday'));
 function drawDay(){side.replaceChildren();const items=filtered.filter(p=>p.date===selectedDate);const h=E('div',undefined,'calendar-day-heading');h.append(E('h3',selectedDate.replaceAll('-',' / ')),E('span',items.length+' 条安排'));side.append(h);if(!items.length)side.append(E('p','当天暂无项目安排','calendar-day-empty'));for(const p of items)side.append(card(p,today));side.append(E('p','日期、阶段与负责人均保留源记录。点击项目查看证据与环境。','calendar-day-note'));}
 function selectDay(iso){selectedDate=iso;grid.querySelectorAll('.launch-day').forEach(c=>{const chosen=c.dataset.date===iso;c.classList.toggle('selected-date',chosen);c.querySelector('.calendar-date-button')?.setAttribute('aria-pressed',String(chosen));});drawDay();}
 const [y,m]=month.split('-').map(Number);
 WorkbenchCore.monthCells(y,m).forEach(day=>{const cell=E('div',undefined,'launch-day'+(!day.currentMonth?' outside-month':'')+(day.iso===today?' launch-today':'')+(day.iso===selectedDate?' selected-date':''));cell.dataset.date=day.iso;const date=E('button',day.day,'calendar-date-button');date.type='button';date.setAttribute('aria-label',day.iso+' 查看当天项目');date.setAttribute('aria-pressed',String(day.iso===selectedDate));date.onclick=()=>selectDay(day.iso);cell.append(date);const items=filtered.filter(p=>p.date===day.iso);for(const p of items.slice(0,1)){const event=E('button',undefined,'calendar-project '+p.product);event.type='button';event.append(E('span',p.name,'calendar-project-name'),E('small',labels[p.product]+' · '+(p.status||'待确认')+(isMine(p)?' · 我':'')));event.title=p.name+' · '+(p.status||'待确认')+(isSpecialEnv(p)?' · 专用环境线索':'');event.onclick=()=>{selectDay(day.iso);open(p);};cell.append(event);}if(items.length>1){const more=E('button','另 '+(items.length-1)+' 条','calendar-more');more.onclick=()=>selectDay(day.iso);more.setAttribute('aria-label',day.iso+' 查看全部'+items.length+'条项目');cell.append(more);}grid.append(cell);});
 layout.append(grid,side);target.append(layout);drawDay();
 const archive=E('details',undefined,'calendar-archive');archive.append(E('summary','项目清单与日期待补'));target.append(archive);
 const select=E('select');select.setAttribute('aria-label','日历范围');for(const [v,t]of [['recent','近期 · 前后 30 天'],['month','当前月份'],['all','全部日期']]){const o=E('option',t);o.value=v;o.selected=range===v;select.append(o);}select.onchange=()=>{range=select.value;mount(target,{product,keyword});target.querySelector('.calendar-archive').open=true;};archive.append(select);
 const agenda=filtered.filter(p=>p.date&&(range==='all'||range==='month'?range==='all'||p.date.startsWith(month):near(p.date,today))).sort((a,b)=>a.date.localeCompare(b.date));
 archive.append(E('h3',range==='recent'?'近期上线清单 · 前后 30 天':range==='month'?month+' 上线清单':'全部上线日期','launch-section'));
 const list=E('div',undefined,'launch-list');if(!agenda.length)list.append(E('p','当前筛选范围没有带明确日期的项目。','muted'));
 agenda.forEach(p=>list.append(card(p,today)));archive.append(list);
 const unscheduled=filtered.filter(p=>!p.date&&!done(p)&&p.status!=='搁置');const details=E('details',undefined,'launch-undated');details.append(E('summary','日期待补 · '+unscheduled.length+' 条'));unscheduled.forEach(p=>details.append(card(p,today)));archive.append(details);
 const extra=(root.PROJECT_ENVIRONMENT_SUPPLEMENT?.unmatched||[]).filter(p=>(product==='all'||product===p.product)&&!own&&(JSON.stringify(p)+' '+evidenceText(p)).toLowerCase().includes(keyword.toLowerCase()));
 if(extra.length){archive.append(E('h3','待关联项目','launch-section'),E('span','来源：项目资料','tag'));extra.forEach(p=>archive.append(card(p,today)));}

}
function card(p,today){const b=E('button',undefined,'launch-row '+p.product);b.append(E('span',p.date||p.cycle||'日期待补','launch-date'),E('strong',labels[p.product]+' · '+p.name),E('span',p.status+(!done(p)&&p.date&&p.date<today?' · 日期已过，待核实':'')),E('span','产品：'+(p.owner||'待补')+' / 实施：'+(p.implementation||'待补')));if(isMine(p)){b.querySelector('strong').append(badge());b.classList.add('my-project');}if(isSpecialEnv(p))b.querySelector('strong').append(specialEnvBadge(p));if(supplements(p).some(e=>e.text.includes('日期差异'))){const warning=E('span','日期待核对','date-conflict-badge');warning.title=supplements(p).filter(e=>e.text.includes('日期差异')).map(e=>e.text).join('，');b.querySelector('strong').append(warning);}if(p.recordProgress?.length){const latest=p.recordProgress[0];const mark=E('span','进展 '+latest.date,'date-conflict-badge');mark.title=latest.text;b.querySelector('strong').append(mark);}b.onclick=()=>open(p);return b;}
function open(p){const d=document.getElementById('detail-sections');d.replaceChildren(E('h3',labels[p.product]+' · '+p.name));if(isMine(p))d.firstChild.append(badge());if(isSpecialEnv(p))d.firstChild.append(specialEnvBadge(p));const dl=E('dl',undefined,'facts');for(const [k,v] of [['最新计划依据',p.scheduleEvidence? p.scheduleSource+'\n'+p.scheduleEvidence:'暂无新节点依据，当前为旧计划，待复核'],['计划变更历史',(p.scheduleHistory||[]).map(h=>h.sourceDate+'：'+(h.before.date||'未填')+' → '+(h.after.date||'待定')+'，'+h.after.status).join('\n')||'无已核对变更'],['来源',p.ledgerAsOf?'项目台账 · '+p.sheet+' · '+p.ledgerAsOf:p.sheet==='在线汇总'?p.source+' · 在线计划通知':p.sheet==='MD补充'?p.source+' · '+p.lines+'行':p.sheet+' · 第'+p.row+'行'],['在线最新进展',(p.recordProgress||[]).map(e=>e.date+'：'+e.text+'\n来源：'+e.source+(e.issues?.length?'\n待核对：'+e.issues.join('，'):'')).join('\n\n')||'无新增在线进展'],['补充依据',supplements(p).map(e=>e.asOf+'：'+e.text).join('\n\n')||p.text||'无关联补充'],['记录来源',supplements(p).length?supplements(p).map(e=>e.source+' · '+e.lines+'行').join('\n'):p.source||'无'],['环境核验','材料描述，尚未完成现场核验'],['上线日期（源字段）',p.dateRaw||'未填写'],['日期口径',p.dateIsPlanOnly?'原计划日期，实际上线日期待核实':p.status==='搁置'?'项目搁置，原日期不再排期':done(p)?'源表标记已上线 / 已验收，现场结果仍以回执为准':'计划参考，实际结果待现场核实'],['源表状态',p.status],['产品负责人',p.owner],['实施人员',p.implementation],['研发负责人',p.research],['主系统版本',p.environment],['模块范围',p.modules],['备注',p.notes],['最后编辑时间（源表）',p.updated]]){const row=E('div');row.append(E('dt',k),E('dd',v||'待补'));dl.append(row);}d.append(dl);
 if(p.statusEvidence||p.followupStatus){
  const proof=E('section',undefined,'project-status-trace');proof.append(E('h3','状态依据'));
  if(p.statusEvidence){const e=p.statusEvidence;proof.append(E('p','整体阶段：'+e.status+'（'+e.kind+'）'),E('p',e.date+' · '+e.source),E('p',e.quote));}
  if(p.followupStatus){proof.append(E('h4','当前跟进：'+p.followupStatus.label),E('p',p.followupStatus.scope));for(const e of p.followupStatus.evidence){proof.append(E('p',e.messageTime+' · '+e.source),E('p',e.conclusion),E('blockquote',e.quote),E('small','来源批次：'+e.batches.join('、')));}}
  const link=E('a','打开汇总源文档核对 ↗');link.href=p.statusEvidence?.url||p.followupStatus.evidence[0].url;link.target='_blank';link.rel='noopener noreferrer';proof.append(link);d.append(proof);
 }
 document.getElementById('detail-dialog').showModal();}

function upcoming(projects,today){
 const category=p=>!p.date?2:p.date<today?1:0;
 return projects.filter(p=>(isMine(p)||p.scheduleRelation==='notified')&&!['已上线','已验收','搁置'].includes(p.status)&&(p.date||p.scheduleAsOf)).sort((a,b)=>category(a)-category(b)||(a.date||'').localeCompare(b.date||'')||a.name.localeCompare(b.name));
}
function scheduleLabel(p,today){return p.scheduleNeedsConfirmation&&p.ledgerAsOf?'启用范围待确认': p.date&&p.date<today?(p.status||'阶段待确认')+' · 日期已过待核实':!p.date?'计划日期待定':p.scheduleRelation==='notified'?'上线通知 · 归属待确认':p.status||'状态待补';}
function scheduleBasis(p){
 if(p.ledgerAsOf===p.scheduleAsOf&&p.ledgerAsOf)return p.ledgerAsOf.slice(5).replace('-','/')+' 主台账';
 if(p.scheduleAsOf)return p.scheduleAsOf.slice(5).replace('-','/')+' 项目计划';
 const raw=p.scheduleSource||p.updated||'';
 const m=raw.match(/(20\d{2})[-年](\d{1,2})[-月](\d{1,2})/);
 return (m?m[2].padStart(2,'0')+'/'+m[3].padStart(2,'0')+' ':'')+'旧计划 · 待复核';
}
root.ProjectCalendar={mount,open,isMine,badge,isSpecialEnv,specialEnvBadge,upcoming,scheduleLabel,scheduleBasis};
})(window);
