window.WorkbenchEvidence={
 eligible(a){
  if(a.responsibility==='other')return false;
  const owner=a.followUpOwner||a.owner||a.assignee||a.fields?.['负责人']||'';
  return !owner || /项目经理|本人|全体|全部人|所有人|大家|全员/.test(owner) || /未明确|待确认|未指定|未注明/.test(owner);
 },
 requester(a){
  if(a.requester||a.raisedBy)return a.requester||a.raisedBy;
  const text=a.collaborationAndEvidence||'';
  const names=[...text.matchAll(/([\u4e00-\u9fff]{2,4})[（(][A-Za-z0-9]+[)）]\s*(?:\d{1,2}:\d{2}(?::\d{2})?\s*)?(?:提出|反馈|询问|追问|发起|要求)/g)].map(m=>m[1]);
  return [...new Set(names)].join('、')||'未注明';
 },
 actions(baseline,brief){const aliases=baseline?.actionAliases||{},rows=new Map();for(const a of [...(brief?.actions||[]),...(baseline?.actions||[]),...(baseline?.meetingSourceActions||[]).filter(a=>!a.linkedActionId&&a.responsibility!=='other')]){const id=aliases[a.id]||a.id;if(!rows.has(id)||a.id===id)rows.set(id,{...a,id});}return [...rows.values()].filter(a=>this.eligible(a)).map(a=>{const sourceEvidence=baseline?.actionEvidence?.[a.id]||[];return {...a,requester:this.requester({...a,requester:a.requester||sourceEvidence.map(e=>(baseline?.recordSync?.entries||[]).find(r=>r.id===e.id)?.fields).map(f=>f?.['提问人']||f?.['问题提出人']).filter(Boolean).join('、')}),meetingEvidence:baseline?.meetingSourceActionEvidence?.[a.id]||[],projectName:a.projectName||sourceEvidence[0]?.projectName||'',mergedIds:Object.keys(aliases).filter(id=>aliases[id]===a.id),sourceEvidence,sourceSyncedAt:sourceEvidence[0]?.date||a.sourceSyncedAt||''};});}
};
function menuTone(element,text){
 const tones={'已完成':'mint','已上线':'mint','已验收':'mint','待处理':'amber','待分析':'amber','待修改':'coral','待我审核':'teal','待评审':'amber','待现场验证':'teal','待他人反馈':'amber','待确认':'amber','计划上线':'teal','实施中':'teal'};
 if(tones[text]&&(element.tagName==='TD'||element.classList.contains('tag'))){const badge=document.createElement('span');badge.className='menu-status tone-'+tones[text];badge.textContent=text;element.replaceChildren(badge);}
 return element;
}
window.RequirementBacklog = (()=>{
 const el=(tag,text,cls)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return menuTone(e,text);};
 let project='全部',phase='待处理',scope='全部',query='',distributionKeys=null,ageFilter='全部',displayMode='age',previewBand=null,revealOnMount=false;
 try{const saved=localStorage.getItem('personal-display-mode');if(['project','age'].includes(saved))displayMode=saved;}catch{}
 const closedPhases=['其他处理中','待验证/关闭'];
 const ageBands=['7天以内','8–30天','31–90天','90天以上','创建时间待核对'];
 const dayNumber=value=>{if(!value)return null;const date=new Date(value);return Number.isFinite(date.getTime())?Math.floor((date.getTime()+8*3600000)/86400000):null;};
 function ageDays(row,now=new Date()){const created=dayNumber(row.created),today=dayNumber(now);return created===null||today===null||created>today?null:today-created;}
 function ageBand(row,now=new Date()){const days=ageDays(row,now);return days===null?ageBands[4]:days<=7?ageBands[0]:days<=30?ageBands[1]:days<=90?ageBands[2]:ageBands[3];}
 function ageGroups(items,now=new Date()){const pending=items.filter(r=>!closedPhases.includes(r.phase));return ageBands.map(name=>({name,n:pending.filter(r=>ageBand(r,now)===name).length}));}
 function compareCreated(a,b){const ad=ageDays(a),bd=ageDays(b);return (bd??-1)-(ad??-1)||String(a.created||'').localeCompare(String(b.created||''))||String(a.id).localeCompare(String(b.id));}
 function requirementLink(r){
  const number=r.project+' #'+r.id;
  if(!/^https?:\/\//i.test(r.url))return el('span',number);
  const link=el('a',number+' · 打开 需求系统 ↗','backlog-requirement-link');
  link.href='#backlog';link.onclick=e=>{e.preventDefault();RequirementBacklog.open('全部',r.id)};
  return link;
 }
 function mount(root){
  root.replaceChildren();const data=window.REQUIREMENT_BACKLOG;if(!data){root.append(el('p','数据尚未载入，请刷新重试。'));return;}
  if(distributionKeys){
   const scopeNote=el('section',undefined,'backlog-project-filter');scopeNote.setAttribute('aria-label','当前项目筛选');
   const copy=el('div',undefined,'backlog-project-filter-copy');copy.append(el('strong','项目筛选'));
   const names=[...distributionKeys].map(key=>JSON.parse(key).join(' · '));
   const name=el('span',names.length===1?names[0]:'其他项目（'+names.length+'个）','backlog-project-filter-name');name.title=names.join('\n');copy.append(name);
   const clear=el('button','清除项目筛选','backlog-project-filter-clear');clear.type='button';clear.onclick=()=>{distributionKeys=null;mount(root);root.querySelector('.backlog-project-scope').focus();};
   scopeNote.append(copy,clear);root.append(scopeNote);
  }
  const filters=el('div',undefined,'backlog-filters');filters.append(el('h2','需求积压','backlog-toolbar-title'));
  const projectScope=el('span',distributionKeys?'已筛选项目':'全部项目','backlog-project-scope');projectScope.tabIndex=-1;filters.append(projectScope);
  function select(label,values,current,change){const wrap=el('label',label+' '),sel=el('select');for(const v of values){const o=el('option',v);o.value=v;sel.append(o);}sel.value=current;sel.onchange=()=>{change(sel.value);mount(root);};wrap.append(sel);filters.append(wrap);}
  select('来源',['全部',WB.labels.lineOne,WB.labels.day],project,v=>project=v);select('阶段',['待处理','待分析与待修改','全部',...new Set(data.items.map(r=>r.phase))],phase,v=>phase=v);
  select('创建至今',['全部',...ageBands],ageFilter,v=>ageFilter=v);
  const input=el('input');input.type='search';input.placeholder='搜索需求号、项目、标题、人员';input.setAttribute('aria-label','搜索积压需求');input.value=query;input.oninput=()=>{query=input.value;renderRows();};filters.append(input);root.append(filters);
  const metrics=el('div',undefined,'backlog-metrics');root.append(metrics);const list=el('div');root.append(list);
  function renderRows(){
   const filtered=data.items.filter(r=>(!distributionKeys||distributionKeys.has(JSON.stringify([r.project,r.client])))&&(project==='全部'||r.project===project)&&(scope==='全部'||r.mine)&&(ageFilter==='全部'||ageBand(r)===ageFilter)&&(!query||[r.title,r.id,r.client,r.owner,r.analyst,r.tags].join(' ').toLowerCase().includes(query.toLowerCase())));
   metrics.replaceChildren();for(const p of ['待分析','待修改','待我审核','待评审','待现场验证']){const box=el('div');box.append(el('span',p),el('strong',String(filtered.filter(r=>r.phase===p).length)));metrics.append(box);}
   const rows=filtered.filter(r=>phase==='全部'||(phase==='待分析与待修改'?['待分析','待修改'].includes(r.phase):phase==='待处理'?!closedPhases.includes(r.phase):r.phase===phase)).sort(compareCreated);
   list.replaceChildren(el('p',`共 ${rows.length} 条`,'record-count'));
   if(phase==='待分析与待修改'&&rows.length){const groups=new Map();for(const r of rows){const key=r.project+' · '+r.client;groups.set(key,(groups.get(key)||0)+1);}const summary=el('section',undefined,'backlog-project-distribution');summary.append(el('h3','项目分布'));for(const [name,count] of [...groups].sort((a,b)=>b[1]-a[1]))summary.append(el('p',`${name} · ${count}条 · ${(count/rows.length*100).toFixed(1)}%`));list.append(summary);}
   if(!rows.length){list.append(el('p','当前筛选下没有需求。'));return;}
   const wrap=el('div',undefined,'records-scroll'),table=el('table',undefined,'records-table'),head=el('thead'),hr=el('tr');for(const name of ['需求','项目','阶段','创建时间','创建至今','最后更新','下一步','详情'])hr.append(el('th',name));head.append(hr);table.append(head);const body=el('tbody');
   for(const r of rows){
    const tr=el('tr',undefined,'backlog-row'),title=el('td'),number=el('small');
    number.append(requirementLink(r));
    title.append(number,el('div',r.title));
    tr.append(title,el('td',r.client||'未关联项目'),el('td',r.phase),el('td',r.created&&Number.isFinite(new Date(r.created).getTime())?new Date(r.created).toLocaleDateString('zh-CN',{timeZone:'Asia/Shanghai'}):'待核对'),el('td',ageDays(r)===null?'待核对':ageDays(r)+'天'),el('td',r.changed?new Date(r.changed).toLocaleDateString('zh-CN',{timeZone:'Asia/Shanghai'}):'未知'),el('td',r.next||'待补充'));
    const actions=el('td'),btn=el('button','查看 →','text-button');
    btn.onclick=()=>{
     const panel=document.getElementById('detail-sections');
     panel.replaceChildren(el('h3',r.title),requirementLink(r));
     const facts=el('dl',undefined,'facts');
     for(const [label,value]of [['项目',r.client],['阶段',r.phase],['原状态',r.state],['负责人',r.owner],['创建时间',r.created?new Date(r.created).toLocaleString('zh-CN',{timeZone:'Asia/Shanghai'}):'待核对'],['创建至今',ageDays(r)===null?'待核对':ageDays(r)+'天'],['最后更新',r.changed],['交付日期',r.due],['下一步',r.next],['需求池',r.pool],['标签',r.tags],['分析人',r.analyst],['修订',r.revision],['来源',r.source]]){const line=el('div');line.append(el('dt',label),el('dd',String(value||'未填写')));facts.append(line);}
     panel.append(facts);document.getElementById('detail-dialog').showModal();
    };
    actions.append(btn);tr.append(actions);body.append(tr);
   }
   table.append(body);wrap.append(table);list.append(wrap);

  }renderRows();
  if(revealOnMount){revealOnMount=false;root.scrollIntoView({block:'start'});}
 }
 function open(nextPhase='待处理',client='',keys=null,band='全部'){phase=nextPhase;project='全部';scope='全部';query=client;distributionKeys=keys;ageFilter=band;revealOnMount=true;if(location.hash==='#backlog')mount(document.getElementById('requirement-backlog'));else location.hash='backlog';}
 function overview(){
 const box=el('section',undefined,'home-section home-backlog-overview');
 const head=el('div',undefined,'home-section-heading');head.append(el('h2','需求分布'));const link=el('button','查看明细 ↗','text-button');link.onclick=()=>open('待处理');head.append(link);box.append(head);
 const modes=el('div',undefined,'personal-display-modes');modes.setAttribute('role','group');modes.setAttribute('aria-label','需求显示模式');
 for(const [value,label] of [['project','按项目'],['age','按未处理时长']]){const button=el('button',label);button.type='button';button.setAttribute('aria-pressed',String(displayMode===value));button.onclick=()=>{displayMode=value;try{localStorage.setItem('personal-display-mode',value);}catch{}const replacement=overview();box.replaceWith(replacement);replacement.querySelector(`[data-mode="${value}"]`).focus();};button.dataset.mode=value;modes.append(button);}box.append(modes);
 const data=window.REQUIREMENT_BACKLOG;if(!data){box.append(el('p','需求快照尚未载入'));return box;}
 const pending=data.items.filter(r=>!closedPhases.includes(r.phase));
 if(displayMode==='age'){
  box.classList.add('has-age-preview');
  const groups=ageGroups(data.items),body=el('div',undefined,'requirement-age-chart');body.setAttribute('aria-label','未处理需求按创建时间分段');
  const colors=['#91b3a2','#658f74','#bc8844','#ae5b4f','#9ba3a0'];
  if(!previewBand||(previewBand===ageBands[4]&&!groups[4].n))previewBand=[...groups.slice(0,4)].reverse().find(g=>g.n)?.name||groups.find(g=>g.n)?.name||ageBands[3];
  const preview=el('section',undefined,'requirement-preview');preview.id='requirement-age-preview';preview.setAttribute('aria-label','所选时间段的需求预览');
  const previewHead=el('div',undefined,'requirement-preview-heading'),previewTitle=el('h3'),previewCount=el('span');
  previewHead.append(previewTitle,previewCount);previewHead.setAttribute('aria-live','polite');
  const list=el('ul',undefined,'requirement-preview-list');list.tabIndex=0;list.setAttribute('aria-label','需求预览，单击标题在新标签页打开 需求系统');
  const footer=el('div',undefined,'requirement-preview-footer'),more=el('button',undefined,'text-button');more.type='button';footer.append(more);
  preview.append(previewHead,list,footer);
  function renderPreview(){
   const rows=pending.filter(r=>ageBand(r)===previewBand).sort(compareCreated);
   for(const button of body.querySelectorAll('button'))button.setAttribute('aria-pressed',String(button.dataset.band===previewBand));
   previewTitle.textContent=previewBand;previewCount.textContent=rows.length?'最早创建的 '+Math.min(3,rows.length)+' 条 / 共 '+rows.length+' 条':'0 条';
   list.replaceChildren();list.scrollTop=0;
   for(const r of rows.slice(0,3)){
    const item=el('li',undefined,'requirement-preview-item'),top=el('div',undefined,'requirement-preview-top');
    const title=el('a',undefined,'requirement-preview-link');title.href='#backlog';title.onclick=e=>{e.preventDefault();open('全部',r.id)};title.title=`${r.project} #${r.id} · ${r.title}（查看需求）`;
    const clientPrefix='【'+r.client+'】',displayTitle=r.title.startsWith(clientPrefix)?r.title.slice(clientPrefix.length).trim():r.title;
    title.append(el('span','#'+r.id+' · '+displayTitle),el('span','↗','requirement-preview-arrow'));
    const days=ageDays(r),age=el('span',days===null?'待核对':days+'天','requirement-preview-age');age.title=days===null?'创建时间待核对':'创建至今 '+days+' 天';
    top.append(title,age);
    const meta=el('div',undefined,'requirement-preview-meta'),client=el('span',r.client||'未关联项目');client.title=(r.client||'未关联项目')+' · '+r.project;
    meta.append(client,el('span',r.phase,'tag'));item.append(top,meta);list.append(item);
   }
   if(!rows.length)list.append(el('li',pending.length?'该时间段暂无待处理需求。':'暂无待处理需求。','requirement-preview-empty'));
   more.textContent='查看该时段全部 '+rows.length+' 条 →';more.hidden=!rows.length;more.onclick=()=>open('待处理','',null,previewBand);
  }
  groups.forEach((group,i)=>{if(i===4&&!group.n)return;const percent=pending.length?(group.n/pending.length*100).toFixed(1)+'%':'0%';const button=el('button',undefined,'requirement-age-row');button.type='button';button.title=`${group.name} · ${group.n}条 · ${percent}`;button.setAttribute('aria-label',button.title);button.setAttribute('aria-controls',preview.id);button.dataset.band=group.name;button.append(el('span',group.name));const track=el('span',undefined,'requirement-age-track'),bar=el('span');bar.style.width=(pending.length?group.n/pending.length*100:0)+'%';bar.style.background=colors[i];track.append(bar);button.append(track,el('strong',group.n+'条'),el('small',percent));button.onclick=()=>{previewBand=group.name;renderPreview();};body.append(button);});box.append(body);
  box.append(el('p',`待处理 ${pending.length} 条 · 从创建日计算，单击分段预览`,'requirement-age-note'),preview);renderPreview();return box;
 }
 const groups=new Map();for(const r of pending){const key=JSON.stringify([r.project,r.client]);groups.set(key,(groups.get(key)||0)+1);}
 const sorted=[...groups].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0],'zh-CN'));
 const shown=sorted.slice(0,5).map(([key,n])=>({name:JSON.parse(key)[1]||'项目待确认',source:JSON.parse(key)[0],n,keys:new Set([key])}));
 const rest=sorted.slice(5);if(rest.length)shown.push({name:'其他项目',source:rest.length+'个项目',n:rest.reduce((sum,row)=>sum+row[1],0),keys:new Set(rest.map(row=>row[0]))});
 const body=el('div',undefined,'capsule-chart');
 const colors=['#176a44','#369b98','#66b397','#315f50','#9ebcae'];
 const shortNames={};
 const maxCount=Math.max(1,...shown.map(item=>item.n));
 shown.forEach((item,i)=>{const other=item.name==='其他项目';const percent=(item.n/pending.length*100).toFixed(1)+'%';const column=el('button',undefined,'capsule-column');column.type='button';column.title=item.source+' · '+item.name+' · '+item.n+'条 · '+percent;column.setAttribute('aria-label',column.title);const number=el('div',undefined,'capsule-value');number.append(el('strong',item.n+'条'),el('small',percent));const track=el('div',undefined,'capsule-track');const bar=el('div',undefined,'capsule-bar'+(other?' striped':''));bar.style.height=(item.n/maxCount*100)+'%';bar.append(number);if(!other)bar.style.background=colors[i%colors.length];track.append(bar);column.append(track,el('span',other?'其余'+rest.length+'个项目':(shortNames[item.name]||item.name),'capsule-label'));column.onclick=()=>open('待处理','',item.keys);body.append(column);});box.append(body);
 if(!pending.length)box.append(el('p','暂无待处理需求'));
 box.title='当前指派给我的待处理需求，前5项目及其他，占比以全部待处理需求为分母。';return box;
 }
 return {mount,overview,open,ageDays,ageBand,ageGroups,compareCreated};

})();

(function(root){
'use strict';

let previousTaskScope='';
let tasks=[], taskIntake={}, intakeDate='', corrupt=false, filter='all', ready=false, revision=0, saving=false, loadError='', projectsExpanded=false;
const E=(tag,text,cls)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e;};
const valid=t=>t&&typeof t.id==='string'&&typeof t.title==='string'&&['todo','waiting','done'].includes(t.state)&&['projectId','planned','due','waitingFor','follow','notes'].every(k=>typeof t[k]==='string');

let host, baseline, openBaseline, homeBrief, followUps=[];
const today=()=>WorkbenchCore.todayInShanghai();
const projects=()=>root.PROJECT_CALENDAR_DATA?.projects||[];
const project=id=>projects().find(p=>p.id===id);
async function requestTasks(body){
 if(!body)return WB.data;
 if(body.revision!==WB.data.revision)throw Error('事项已更新，请刷新后重试');
 return WB.save({...WB.data,tasks:body.tasks});
}
async function loadTasks(){
 try{

  const legacy=ready?[]:tasks.slice(), saved=await requestTasks();tasks=saved.tasks;revision=saved.revision;taskIntake=saved.taskIntake||{};
  const missing=legacy.filter(t=>!tasks.some(x=>x.id===t.id));
  if(missing.length){const merged=await requestTasks({revision,tasks:[...tasks,...missing],legacyImport:true});tasks=merged.tasks;revision=merged.revision;taskIntake=merged.taskIntake||{};}
  ready=true;corrupt=false;loadError='';render();
 }catch(e){ready=false;corrupt=true;loadError=e.message;render();const notice=document.querySelector('.home-storage');if(notice)notice.textContent=e.message;}
}
async function commit(next){
 if(!ready||saving){alert(ready?'正在保存，请稍后':'事项尚未载入，无法保存');return false;}
 saving=true;
 try{const result=await requestTasks({revision,tasks:next});tasks=result.tasks;revision=result.revision;taskIntake=result.taskIntake||{};render();return true;}
 catch(e){alert(e.message||'保存失败');return false;}
 finally{saving=false;}
}
function button(text,fn,cls='text-button'){const b=E('button',text,cls);b.type='button';b.onclick=fn;return b;}
const baselineProjectNames=new Map();
function taskProjectLabel(name){
 return E('span',name||'项目待确认','home-task-project');
}
const baselineMarkerId=id=>'baseline-completion:'+id;
const isBaselineMarker=t=>t.id.startsWith('baseline-completion:');
const baselineDone=a=>a.sourceCompleted===true||tasks.some(t=>[a.id,...(a.mergedIds||[])].some(id=>t.id===baselineMarkerId(id))&&t.state==='done');
function completionControl(title,done,save){
 const control=E('label',undefined,'home-task-check'),input=E('input'),icon=E('span',undefined,'home-task-check-icon');
 input.type='checkbox';input.checked=done;input.disabled=!ready;input.setAttribute('aria-label',(done?'标记未完成：':'完成：')+title);icon.setAttribute('aria-hidden','true');control.title=done?'标记未完成':'标记完成';control.append(input,icon);
 input.onchange=async()=>{input.disabled=true;try{if(!await save(input.checked))input.checked=done;}finally{input.disabled=!ready;}};return control;
}
function taskRow(t){const row=E('div',undefined,'home-task-row');const check=completionControl(t.title,t.state==='done',checked=>commit(tasks.map(x=>x.id===t.id?{...x,state:checked?'done':'todo'}:x)));const detail=button(t.title.replace(/^团队事项｜/,''),()=>edit(t),'home-task-title');if(t.state==='done')detail.classList.add('completed');detail.append(taskProjectLabel(t.id.startsWith('face-note-')?'项目台账面聊 · '+t.notes.split(' · ')[0]:t.id.startsWith('meeting-mtg_note_')?'Meeting · '+t.notes.split(' · ')[0]:t.projectId ? project(t.projectId)?.name : '其他工作'));if(t.state==='waiting'&&t.waitingFor)detail.append(E('small','等待 '+t.waitingFor));const time=E('span',t.state==='waiting'?('待反馈 · '+(t.follow||'未定跟进日')):(t.due?'截止 '+t.due.slice(5):t.planned?'计划 '+t.planned.slice(5):'未排期'),'home-task-date');row.append(check,detail,time);return row;}
function baselineRow(a){
 const row=E('div',undefined,'home-baseline-row home-task-row'),done=baselineDone(a);
 const detail=button(a.title,()=>openBaseline(a),'home-task-title');if(done)detail.classList.add('completed');
 detail.append(taskProjectLabel(a.projectName || baselineProjectNames.get(a.id)));
 if(a.sourceType!=='meetingSource')detail.append(E('small','提问人：'+WorkbenchEvidence.requester(a)));
 const updates=followUps.filter(f=>f.recordId===a.id).sort((a,b)=>b.recordedDate.localeCompare(a.recordedDate)||b.id.localeCompare(a.id));if(updates.length){const note=E('span',updates[0].recordedDate+' · '+updates[0].summary,'home-followup-summary');detail.append(note);}
 if(a.sourceType==='meetingSource'){detail.append(E('small',(a.responsibility==='other'?'他人事项 · ':'我跟进 · ')+'执行负责人：'+a.owner+' · '+a.timeEvidence));}else if(a.meetingEvidence?.length){detail.append(E('small','会议系统会议补充 '+a.meetingEvidence.length+' 项 · '+a.meetingEvidence.map(e=>e.sourceSyncedAt).sort().at(-1)));}else if(a.sourceEvidence?.length){detail.append(E('small',a.sourceEvidence[0].date+' · '+a.sourceEvidence[0].summary));}else if(homeBrief?.actions.some(action=>action.id===a.id)){
  detail.append(E('small',a.state+' · '+a.collaborationAndEvidence));
 }else{
  detail.append(E('small',(a.timeEvidence||'未约定时间')+' · 原始待办'));
 }
 const check=completionControl(a.title,done,checked=>{const next=tasks.filter(t=>![a.id,...(a.mergedIds||[])].some(id=>t.id===baselineMarkerId(id)));if(checked)next.push({id:baselineMarkerId(a.id),title:a.title,state:'done',projectId:'',planned:'',due:'',waitingFor:'',follow:'',notes:'事项完成标记，来源ID：'+a.id});return commit(next);});
 if(a.sourceType==='meetingSource'&&a.sourceEvidence?.length)detail.append(E('small',a.sourceEvidence[0].date+' · '+a.sourceEvidence[0].summary));
 if(a.sourceCompleted){check.querySelector('input').disabled=true;check.title='来源已勾选完成，需在会议系统核对变更';}row.append(check,detail);return row;
}
function section(title,id){
 const panel=E('section',undefined,'home-section');
 const heading=E('div',undefined,'home-section-heading');
 const label=E('h2',title);
 label.id=id+'-title';
 heading.append(label);
 const content=E('div',undefined,'home-section-content');
 content.id=id;
 content.tabIndex=0;
 content.setAttribute('role','region');
 content.setAttribute('aria-labelledby',label.id);
 panel.append(heading,content);
 return {panel,heading,content};
}
function render(){if(!host)return;

const oldFocusScroll=host.querySelector('.focusGroup-list')?.scrollTop||0;
const scrollPositions=new Map([...host.querySelectorAll('.home-section-content')].map(content=>[content.id,content.scrollTop]));
host.replaceChildren();
const ownedOverview=projects().filter(p=>ProjectCalendar.isMine(p));
const backlogItems=root.REQUIREMENT_BACKLOG?.items;
const pendingRequirements=backlogItems?.filter(r=>!['其他处理中','待验证/关闭'].includes(r.phase));
const isTeam=t=>t.title.startsWith('团队事项｜');
const teamItems=tasks.filter(t=>!isBaselineMarker(t)&&isTeam(t));
const localPending=tasks.filter(t=>!isBaselineMarker(t)&&!isTeam(t)&&t.state!=='done');
const metrics=E('div',undefined,'overview-metrics');
const metricsData=[['负责项目',ownedOverview.length,WB.labels.lineOne+' '+ownedOverview.filter(p=>p.product==='lineOne').length+' · '+WB.labels.day+' '+ownedOverview.filter(p=>p.product==='day').length,'projects','◫'],['待处理需求',pendingRequirements?.length??'—','全部项目 · 未关闭需求','backlog','▥'],['个人待办',ready?localPending.length+WorkbenchEvidence.actions(baseline,homeBrief).filter(a=>!baselineDone(a)).length:'—','个人事项和项目待办','tasks','✓'],['团队事项',ready?teamItems.filter(t=>t.state!=='done').length:'—','团队专项 · 独立跟进','team','◇'],['待现场验证',pendingRequirements?.filter(r=>r.phase==='待现场验证').length??'—','属于待处理需求中的一个阶段','backlog','◎']];
for(const [label,n,note,dest,icon] of metricsData){const card=E('button',undefined,'overview-metric');card.type='button';const top=E('div',undefined,'metric-top');top.append(E('span',label),E('i',icon));card.append(top,E('strong',String(n)),E('p',note),E('small','查看事项  ↗'));card.onclick=()=>dest==='team'?host.querySelector('.team-overview').scrollIntoView({behavior:'smooth'}):dest==='tasks'?host.querySelector('.task-intake-panel').scrollIntoView({behavior:'smooth'}):dest==='backlog'?RequirementBacklog.open(label==='待现场验证'?'待现场验证':'待处理'):location.hash=dest;metrics.append(card);}host.append(metrics);
const links=E('div',undefined,'manage-bar');
for(const [label,tab] of [['新建与维护项目','projects'],['维护需求','requirements'],['团队事项','tasks'],['个人设置与备份','settings']]){
 const a=E('a',label);a.href='manage.html#'+tab;links.append(a);
}
if(!projects().length)links.prepend(E('strong','从个人设置开始，再新建或批量导入项目。'));
host.prepend(links);
const teamPanel=E('section',undefined,'home-section team-overview');const teamHead=E('div',undefined,'home-section-heading');teamHead.append(E('h2','团队事项'),E('span','团队进度','chart-note'));teamPanel.append(teamHead);
if(!ready)teamPanel.append(E('p',loadError||'正在读取团队事项','chart-note'));
else if(!teamItems.length)teamPanel.append(E('p','暂无团队事项','chart-note'));
for(const t of teamItems){const title=E('div',undefined,'team-item-heading');title.append(button(t.title.replace(/^团队事项｜/,''),()=>edit(t),'home-task-title'),E('span',(t.state==='done'?'已完成 · ':'下次汇报 · ')+(t.due||'未排期'),'tag'));teamPanel.append(title);const deadline=t.notes.match(/^专项统一截止：(\d{4}-\d{2}-\d{2})/m)?.[1];if(deadline){const hint=E('span','进度提示','team-deadline');hint.title='统一完成期限 '+deadline+'，待确认验收排期';hint.textContent=deadline.slice(5).replace('-','月')+'日前完成 · 进度风险预警';teamHead.append(hint);}const grid=E('div',undefined,'team-progress-grid');
for(const line of t.notes.split('\n').filter(line=>line.startsWith('【'))){
 const parts=line.split('｜'),name=parts[0].replace(/^【[^】]+】/,'');
 const card=button('',()=>edit(t),'team-progress-card team-gauge-card');card.append(E('h3',name));
 const stage=parts[1]||'';const tone=/阻塞|暂停/.test(stage)?'coral':/待|未开始/.test(stage)?'amber':/测试|验证/.test(stage)?'blue':/完成/.test(stage)?'green':'teal';card.dataset.tone=tone;
 const match=(parts[2]||'').match(/(\d+)%→(\d+)%/);
 if(match){
  const value=Math.max(0,Math.min(100,Number(match[2]))),gauge=E('div',undefined,'team-gauge');
  const ns='http://www.w3.org/2000/svg',make=(tag,attrs)=>{const n=document.createElementNS(ns,tag);for(const [k,v]of Object.entries(attrs))n.setAttribute(k,String(v));return n;};
  const svg=make('svg',{viewBox:'0 0 160 100',role:'img','aria-label':name+'：已完成'+value+'%，剩余'+(100-value)+'%'});
  const id='gauge-'+crypto.randomUUID(),defs=make('defs',{}),pattern=make('pattern',{id,width:5,height:5,patternUnits:'userSpaceOnUse',patternTransform:'rotate(40)'});
  pattern.append(make('rect',{width:5,height:5,fill:'#f5f8f5'}),make('line',{x1:0,y1:0,x2:0,y2:5,stroke:'#94aa9c','stroke-width':1.6}));defs.append(pattern);svg.append(defs);
  const path='M 18 80 A 62 62 0 0 1 142 80';
  svg.append(make('path',{d:path,fill:'none',stroke:'url(#'+id+')','stroke-width':20,'stroke-linecap':'round'}));
  if(value>0)svg.append(make('path',{d:path,fill:'none',stroke:({green:'#176a44',teal:'#329b96',blue:'#558c9f',amber:'#c09a54',coral:'#c17d6d'})[tone],'stroke-width':20,'stroke-linecap':'round',pathLength:100,'stroke-dasharray':value+' 100'}));
  const number=make('text',{x:80,y:76,'text-anchor':'middle',fill:'#101713','font-size':29,'font-weight':550});number.textContent=value+'%';svg.append(number);
  gauge.append(svg);card.append(gauge);
  card.title=parts[0]+'\n'+parts[1]+'\n上次 '+match[1]+'% → 本次 '+match[2]+'%\n'+(parts[3]||'');
 }
 if(deadline&&match){const progress=Number(match[2]),risk=progress<80?'high':progress<100?'watch':'done';card.dataset.risk=risk;const label=risk==='high'?'重点风险':risk==='watch'?(/测试/.test(stage)?'关注收尾':'关注验收'):'已完成';card.append(E('span',label+(progress<100?' · 剩余'+(100-progress)+'%':''),'team-risk'));card.title+='\n统一截止 '+deadline+'\n'+label+'（基于进度和阶段初步预警）';}card.append(E('span',parts[1]||'','tag'));card.setAttribute('aria-label',name+'，'+(match?match[2]+'%，':'')+(parts[1]||'')+'，点击查看或更新专项内容');grid.append(card);
}teamPanel.append(grid);const note=t.notes.split('\n').filter(line=>!line.startsWith('【')).join('\n');const details=E('details',undefined,'team-source-details');details.append(E('summary','汇报要求与待核对项'),E('p',note,'team-source-note'));teamPanel.append(details);}host.append(teamPanel);

host.append(RequirementBacklog.overview());
const layout=E('div',undefined,'home-top');
const {panel:mine,heading:taskHeading,content:taskContent}=section('待办事项','home-tasks-'+filter);
mine.classList.add('task-intake-panel');
const tabs=E('div',undefined,'home-tabs');for(const [k,v]of [['today','今天'],['all','全部'],['meetings','项目待办'],['done','已完成']]){const b=button(v,()=>{filter=k;intakeDate='';render();},'home-tab');b.setAttribute('aria-pressed',String(filter===k));tabs.append(b);}taskHeading.append(tabs);
const date=today(), intake=root.WorkbenchTaskIntake;
const list=tasks.filter(t=>!isBaselineMarker(t)&&!isTeam(t)).filter(t=>{
 if(filter==='meetings')return false;
 if(filter==='done')return t.state==='done';
 if(t.state==='done')return false;
 if(filter==='all')return true;
 if(t.state==='waiting')return !t.follow||t.follow<=date;
 return (t.planned&&t.planned<=date)||(t.due&&t.due<=date);
});
const allActions=WorkbenchEvidence.actions(baseline,homeBrief);
const sourceActions=(filter==='meetings'?baseline.actions.filter(a=>WorkbenchEvidence.eligible(a)):allActions).filter(a=>filter==='done'?baselineDone(a):(filter==='all'||filter==='meetings')?!baselineDone(a):false);
const intakeIndex=Object.fromEntries([...list,...sourceActions].map(r=>[r.id,{firstSyncedAt:r.createdAt||today(),basis:'本地记录'}]));
const ordered=intake.rows(list,sourceActions,intakeIndex), distribution=intake.groups(ordered);
const focusGroupMatch=a=>a.title.includes(WB.settings.focus);
const pendingTotal=localPending.length+allActions.filter(a=>!baselineDone(a)).length;
if(intakeDate&&!distribution.some(g=>g.date===intakeDate))intakeDate='';
const filteredRows=ordered.filter(row=>!intakeDate||(row.intake.date||'unknown')===intakeDate);
const focusGroupRows=[],visibleTasks=[];
for(const row of filteredRows)(focusGroupMatch(row.record)?focusGroupRows:visibleTasks).push(row);
const doneView=filter==='done';
const focusGroup=E('section',undefined,'focusGroup-pending');
focusGroup.setAttribute('aria-label',WB.settings.focus+'待办');
focusGroup.append(E('h3',WB.settings.focus+' · '+(doneView?'已完成 ':'待处理 ')+(ready?focusGroupRows.length:'…')));
const focusGroupList=E('div',undefined,'focusGroup-list');
for(const {kind,record} of focusGroupRows){
 const row=kind==='local'?taskRow(record):baselineRow(record);
 row.classList.remove('home-task-row');
 row.classList.add('focusGroup-item');
 row.dataset.taskId=record.id;
 const label=row.querySelector('.home-task-title');
 label.textContent=record.title;
 label.title=record.title;
 focusGroupList.append(row);
}
if(!focusGroupRows.length)focusGroupList.append(E('small',ready?'当前筛选下暂无事项':loadError||'读取中…'));
const taskScope=filter+'|'+intakeDate;
const sameScope=previousTaskScope===taskScope;
previousTaskScope=taskScope;
focusGroupList.tabIndex=0;
focusGroupList.setAttribute('role','region');
focusGroupList.setAttribute('aria-label',focusGroup.querySelector('h3').textContent);
focusGroup.append(focusGroupList);
const otherHeading=E('h3',(doneView?'其余已完成':'其余待办')+' · '+(ready?visibleTasks.length:'…'),'other-task-heading');
mine.insertBefore(focusGroup,taskContent);
mine.insertBefore(otherHeading,taskContent);
otherHeading.id='other-task-heading';
taskContent.setAttribute('aria-labelledby',otherHeading.id);
taskHeading.querySelector('h2').textContent='待办事项（'+(ready?pendingTotal:'…')+'）';
const overview=E('div',undefined,'task-intake-overview');
const summary=E('div',undefined,'task-intake-summary');
const total=E('div');total.append(E('strong',ready?String(filter==='done'?ordered.length:pendingTotal):'—'),E('span',filter==='done'?'项已完成':'项未处理'));
const scope=filter==='today'?'今天需处理 '+ordered.length+' 项':filter==='meetings'?'会议行动项 '+ordered.length+' 项':'按首次收录时间 · 早 → 晚';
summary.append(total,E('span',scope,'task-intake-scope'));overview.append(summary);
const chart=E('div',undefined,'task-intake-distribution');chart.setAttribute('role','group');chart.setAttribute('aria-label',filter==='done'?'已完成事项的收录日期分布':'未处理事项的收录日期分布');
const max=Math.max(1,...distribution.map(g=>g.count));
const dateLabel=d=>d==='unknown'?'日期待核对':d.slice(5).replace('-','/');
for(const group of [{date:'',count:ordered.length},...distribution]){
 const label=group.date?dateLabel(group.date):'全部';
 const bar=button('',()=>{intakeDate=group.date;render();document.getElementById('home-tasks-'+filter).scrollTop=0;},'task-intake-bucket');
 bar.dataset.date=group.date;bar.setAttribute('aria-pressed',String(intakeDate===group.date));bar.setAttribute('aria-label',label+'，'+group.count+'项');
 bar.title=(group.date==='unknown'?'首次收录日期待核对':group.date?(group.estimated?'最早留存记录日期 ':'首次收录日期 ')+group.date:'当前范围全部事项')+' · '+group.count+'项';
 bar.append(E('strong',String(group.count)),E('span',label));
 const track=E('i',undefined,'task-intake-bar');track.setAttribute('aria-hidden','true');track.style.setProperty('--intake-fill',(group.date?group.count/max*100:100)+'%');bar.append(track);chart.append(bar);
}
overview.append(chart);
const explanation=E('p',filter==='done'?'按首次收录日期查看已完成事项，点击日期筛选。':'收录后仍未完成的任务数，点击日期筛选。','task-intake-note');
if(distribution.some(g=>g.estimated))explanation.textContent='历史日期按最早留存记录估算，点击日期看'+(filter==='done'?'已完成事项。':'剩余任务。');
if(distribution.some(g=>g.date==='unknown'))explanation.textContent+=' 日期不明的单列。';
if(!ready)explanation.textContent=loadError||'正在读取待办，数量以载入后的记录为准。';
overview.append(explanation);mine.insertBefore(overview,focusGroup);
if(intakeDate){const selection=E('div',undefined,'task-intake-selection');selection.append(E('span',(intakeDate==='unknown'?'日期待核对':intakeDate)+' · '+filteredRows.length+' 项'),button('查看全部',()=>{intakeDate='';render();}));overview.append(selection);}
if(!visibleTasks.length){const empty=E('div',undefined,'home-empty');empty.append(E('span',corrupt?'待办数据无法读取':filter==='today'?'今日暂无已排期事项':filter==='done'?'暂无已完成事项':'暂无事项'));if(!corrupt&&filter!=='done')empty.append(button('＋ 新建事项',()=>edit(), 'button primary'));taskContent.append(empty);}else {
 for(const entry of visibleTasks){
  const key=entry.intake.date||'unknown';
  const row=entry.kind==='local'?taskRow(entry.record):baselineRow(entry.record);row.dataset.taskId=entry.record.id;row.dataset.intakeDate=key;
  const title=row.querySelector('.home-task-title');
  const stamp=E('span',key==='unknown'?'待核对':key,'task-intake-stamp');
  stamp.title=key==='unknown'?'收录日期待核对':'首次收录 '+key;
  title.before(stamp);
  title.textContent=title.title=entry.record.title;
  const info=[];
  if(filter==='meetings'&&entry.record.linkedActionId){
   const parent=allActions.find(a=>a.id===entry.record.linkedActionId);
   info.push(parent&&baselineDone(parent)?'主事项已完成 · 子项待核对':'已关联主事项 · 不重复计数');
  }
  const age=intake.age(entry.intake.date,date), ageText=filter==='done'?'已完成':age===null?'收录时间待核对':age===0?'今天收录':(entry.intake.estimated?'至少':'')+age+' 天未处理';
  info.push(ageText);
  title.onclick=()=>entry.kind==='local'?edit(entry.record,info):openBaseline(entry.record,info);
  taskContent.append(row);
 }
}
const {panel:dynamics,heading:dynamicsHeading,content:dynamicsContent}=section('项目动态','home-dynamics');
dynamics.classList.add('home-dynamics');
if(homeBrief?.source) dynamicsHeading.append(E('span',homeBrief.source,'home-dynamics-source'));
const conciseDynamics={};
const datedDynamics=(homeBrief?.dynamics||[]).map((item,index)=>{const dates=[...new Set((item.source||'').match(/20\d{2}-\d{2}-\d{2}/g)||[])].sort();return {item,index,dates,key:dates.at(-1)||''};}).sort((a,b)=>b.key.localeCompare(a.key)||a.index-b.index).filter((d,i,all)=>!d.item.projectName||all.findIndex(x=>x.item.projectName===d.item.projectName)===i);
dynamicsContent.style.setProperty('--timeline-columns',String(Math.max(1,Math.min(8,datedDynamics.length))));
for(const {item,dates} of datedDynamics){
 const entry=E('article',undefined,'home-dynamics-entry');entry.style.gridColumn=String(datedDynamics.findIndex(d=>d.item===item)+1);entry.style.gridRow=datedDynamics.findIndex(d=>d.item===item)%2===0?'1':'2';
 const stamp=E('time',dates.length?'记录 '+dates.map(d=>d.slice(5).replace('-','/')).join(' · '):'日期待确认','timeline-date');
 if(dates.length)stamp.dateTime=dates.at(-1);
 const detail=button('',()=>{const body=document.getElementById('detail-sections');body.replaceChildren(E('h3',item.projectName),E('p',item.summary),E('p','来源：'+(item.source||'未注明'),'chart-note'));if(item.issues?.length)body.append(E('p','待核对：'+item.issues.join('，')));document.getElementById('detail-dialog').showModal();},'timeline-item');
 const projectLabel=taskProjectLabel(item.projectName);
 projectLabel.title=projectLabel.textContent;
 detail.append(projectLabel,E('p',item.preview||conciseDynamics[item.summary]||item.summary));detail.setAttribute('aria-label','查看'+item.projectName+'完整动态');entry.append(stamp,detail);
 entry.title=item.summary+'\n'+(item.source||'');
 dynamicsContent.append(entry);
}
if(!homeBrief?.dynamics?.length) dynamicsContent.append(E('p','暂无项目动态','home-empty-small'));
layout.append(mine,dynamics);
host.append(layout);
const {panel:followed,heading:projectHeading,content:projectContent}=section('近期项目安排','home-projects');projectHeading.append(button('项目管理 ↗',()=>location.hash='projects'));const next=ProjectCalendar.upcoming(projects(),today());const shown=projectsExpanded?next:next.slice(0,6);if(next.length>6)projectHeading.append(button(projectsExpanded?'收起':'全部 '+next.length+' 项',()=>{projectsExpanded=!projectsExpanded;render();}));
if(!shown.length)projectContent.append(E('p','暂无带日期的后续安排','home-empty-small'));
const tableHead=E('div',undefined,'overview-table-head');for(const text of ['项目','产品','当前状态','计划上线日期'])tableHead.append(E('span',text));if(shown.length)projectContent.append(tableHead);const columns=[E('div',undefined,'home-project-column'),E('div',undefined,'home-project-column')];
shown.forEach((p,i)=>{const r=button('',()=>ProjectCalendar.open(p),'home-project-row');r.dataset.stage=p.status||'';r.dataset.product=p.product;const name=E('strong',p.name);name.title=p.name;name.append(E('small',ProjectCalendar.scheduleBasis(p),'schedule-basis'));if(p.followupStatus)name.append(E('small',p.followupStatus.date.slice(5).replace('-','/')+' 跟进：'+p.followupStatus.label,'project-followup-status'));r.append(name,E('span',p.product==='day'?WB.labels.day:WB.labels.lineOne),E('span',ProjectCalendar.scheduleLabel(p,today())));const dates=E('div',undefined,'schedule-dates'),planned=E('time','计划上线：'+(p.date||'待定'));if(p.date)planned.dateTime=p.date;dates.append(planned);const changed=[...(p.scheduleHistory||[])].reverse().find(h=>h.before?.date&&h.before.date!==h.after?.date);const previous=changed?.before.date||p.scheduleOriginal?.date;if(previous&&previous!==p.date)dates.append(E('small','原计划：'+previous,'schedule-original-date'));r.append(dates);r.title=(p.scheduleSource||p.source||'')+(p.scheduleRelation==='notified'?'，本人收到通知，不等同正式负责人':'');columns[Math.floor(i/Math.ceil(shown.length/2))].append(r);});if(shown.length)projectContent.append(...columns.filter(c=>c.childElementCount));followed.classList.add('upcoming-project-panel');host.append(followed);
if(sameScope)focusGroupList.scrollTop=oldFocusScroll;
for(const content of host.querySelectorAll('.home-section-content')) content.scrollTop=content===taskContent&&!sameScope?0:scrollPositions.get(content.id)||0;
host.append(E('p',ready?'新建事项：当前浏览器保存':(loadError||'正在读取本地事项'),'home-storage'));
}
function edit(task,info=[]){const old=document.getElementById('personal-task-dialog');if(old)old.remove();const d=E('dialog');d.id='personal-task-dialog';const form=E('form');const head=E('div',undefined,'dialog-header');head.append(E('h2',task?'编辑事项':'新建事项'));head.append(button('×',()=>d.close(),'close-button'));form.append(head);const body=E('div',undefined,'dialog-body personal-form');const fields={};
function field(label,name,type='text'){const l=E('label',label);const input=E('input');input.name=name;input.type=type;input.value=task?.[name]||'';if(name==='title'){input.required=true;input.maxLength=200;}l.append(input);fields[name]=input;body.append(l);return input;}
const teamLabel=E('label','事项类型');const group=E('select');group.name='group';group.append(new Option('个人事项','personal'),new Option('团队事项','team'));group.value=task?.title.startsWith('团队事项｜')?'team':'personal';teamLabel.append(group);body.append(teamLabel);
if(info.length)body.append(E('strong',task.title,'task-detail-summary'),E('small',info.join(' · '),'task-detail-summary'));
field('事项','title').value=task?.title.replace(/^团队事项｜/,'')||'';const pl=E('label','关联项目');const select=E('select');select.name='projectId';select.append(new Option('其他工作（不关联项目）',''));projects().forEach(p=>select.append(new Option((p.product==='day'?WB.labels.day:WB.labels.lineOne)+' · '+p.name,p.id)));if(task?.projectId&&!project(task.projectId))select.append(new Option('原关联项目（当前资料未载入）',task.projectId));select.value=task?.projectId||'';pl.append(select);fields.projectId=select;body.append(pl);
const sl=E('label','状态');const state=E('select');state.name='state';for(const [v,t]of [['todo','待处理'],['waiting','等待反馈'],['done','已完成']])state.append(new Option(t,v));state.value=task?.state||'todo';fields.state=state;sl.append(state);body.append(sl);
const planned=field('计划处理日','planned','date');if(!task)planned.value=today();field('截止日期','due','date');field('等待对象','waitingFor');field('下次跟进','follow','date');const noteLabel=E('label','备注');fields.notes=E('textarea');fields.notes.name='notes';fields.notes.value=task?.notes||'';noteLabel.append(fields.notes);body.append(noteLabel);
const footer=E('div',undefined,'dialog-footer');footer.append(button('取消',()=>d.close(),'button'));if(task)footer.prepend(button('删除',async()=>{if(confirm('确认删除此事项？')&&await commit(tasks.filter(t=>t.id!==task.id)))d.close();},'button'));
const save=E('button','保存','button primary');save.type='submit';footer.append(save);form.append(body,footer);d.append(form);document.body.append(d);form.onsubmit=async e=>{e.preventDefault();const value=Object.fromEntries(Object.entries(fields).map(([k,v])=>[k,v.value.trim()]));if(!value.title)return;if(group.value==="team")value.title="团队事项｜"+value.title;const item={id:task?.id||crypto.randomUUID(),createdAt:task?.createdAt||new Date().toISOString(),...value};if(await commit(task?tasks.map(t=>t.id===task.id?item:t):[...tasks,item]))d.close();};d.showModal();fields.title.focus();}
loadTasks();
root.PersonalWorkspace={isComplete:baselineDone,reload:loadTasks,mount(target,b,open,updates=[],brief){host=target;baseline=b;openBaseline=open;followUps=updates;homeBrief=brief;render();},edit};
})(window);

(function () {
  'use strict';
  const C = window.WorkbenchCore;
  const $ = id => document.getElementById(id);
  let bundle, product = 'all', mappingClass = '现有', history = [], storageAvailable = true, toastTimer, dialogTrigger;
  const storageKey = 'personal-refresh';
  const today = C.todayInShanghai();
  let calendarYear = Number(today.slice(0, 4)), calendarMonth = Number(today.slice(5, 7));
  let availableCalendars = [];
  let projectDisplay='calendar', matrixStart=SupportMatrix.monday(today), matrixKind='all';
  const setText = (id, value) => { $(id).textContent = value; };
  function el(tag, text, className) { const e = document.createElement(tag); if (text !== undefined) e.textContent = text; if (className) e.className = className; return menuTone(e,text); }
  function notify(text) { clearTimeout(toastTimer); setText('toast', text); $('toast').hidden = false; toastTimer = setTimeout(() => { $('toast').hidden = true; }, 6500); }

  function renderView() {
    const requested = location.hash.slice(1), isHome = !requested || requested === 'home';
    document.getElementById('requirement-backlog').hidden = requested !== 'backlog';
    document.getElementById('home-dashboard').hidden = !isHome;
    document.querySelector('.workspace-grid').hidden = isHome;
    document.querySelector('main > footer').hidden = true;
    document.getElementById('new-task').hidden = !isHome;
    document.getElementById('page-date').textContent = today.replaceAll('-', '.');
    const titles = {projects:'项目管理',upcoming:'项目节点',actions:'项目待办',verification:'待现场验证'};
    document.getElementById('page-title').textContent = isHome ? '工作台' : (titles[requested] || '项目管理');
    const moduleProgress = document.getElementById('module-progress');
    if (moduleProgress) moduleProgress.hidden = requested !== 'module-progress';
    $('knowledge-page').hidden = requested !== 'knowledge';
    if (requested === 'knowledge') {
      document.querySelector('.workspace-grid').hidden = true;
      setText('page-title', '知识库');
      document.querySelectorAll('[data-view]').forEach(link => {
        const active = link.dataset.view === requested;
        link.classList.toggle('active', active);
        if (active) link.setAttribute('aria-current', 'page');
        else link.removeAttribute('aria-current');
      });
      renderKnowledge();
      return;
    }
    if (moduleProgress && !moduleProgress.hidden) {
      document.querySelector('.workspace-grid').hidden = true;
      setText('page-title', '模块进度');
      setText('page-date','本地记录');
      document.querySelectorAll('[data-view]').forEach(link => {
        const active = link.dataset.view === requested;
        link.classList.toggle('active', active);
        if (active) link.setAttribute('aria-current', 'page');
        else link.removeAttribute('aria-current');
      });
      return;
    }
    if (requested === 'backlog') {
      document.querySelector('.workspace-grid').hidden = true;
      document.getElementById('page-title').textContent = '需求积压';
      document.querySelectorAll('[data-view]').forEach(a=>{a.classList.toggle('active',a.dataset.view==='backlog');if(a.dataset.view==='backlog')a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');});
      RequirementBacklog.mount(document.getElementById('requirement-backlog'));return;
    }
    if (isHome) {
      document.querySelectorAll('[data-view]').forEach(a=>{a.classList.toggle('active',a.dataset.view==='home');if(a.dataset.view==='home')a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');});
      const brief={...(bundle.state.homeBrief||{})};
      const synced=bundle.baseline?.sourceUpdates||[];
      brief.dynamics=[...(bundle.baseline?.meetingSourceUpdates||[]),...(brief.dynamics||[])];

      PersonalWorkspace.mount(document.getElementById('home-dashboard'),bundle.baseline,showRecord,bundle.state.followUps||[],brief);

      return;
    }
    const id = C.VIEWS[requested] ? requested : 'projects', view = C.getView(id);
    document.querySelectorAll('[data-view]').forEach(a => { const active = a.dataset.view === id; a.classList.toggle('active', active); active ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'); });
    setText('view-title', view.title); setText('view-description', view.description); setText('empty-title', view.emptyTitle); setText('empty-description', view.emptyDescription); setText('view-rule', view.rule);
    $('column-headings').replaceChildren(...view.columns.map(c => el('span', c)));
    setText('scope-note', '当前来源范围：' + C.scopes(product).join('、'));
    const keyword = $('search').value.trim();
    if (bundle.baseline) { renderBaseline(id, keyword); return; }
    setText('search-feedback', keyword ? '已保留筛选条件，项目明细未读取，尚无法检索。' : '');
  }

  function baselineProjects(keyword = '') {
    return bundle.baseline.projects.filter(p => (product === 'all' || p.product === product) && JSON.stringify(p).toLowerCase().includes(keyword.toLowerCase()));
  }
  function showRecord(record,info=[]) {
    $('detail-sections').replaceChildren();
    const section = el('section', undefined, 'detail-section');
    section.append(el('h3', record.name || record.title));
    if(info.length)section.append(el('p',info.join(' · '),'muted'));
    if(record.sourceEvidence?.length){section.append(el('h4','在线后续进展'));for(const e of record.sourceEvidence)section.append(el('p',e.date+' · '+e.text),el('small','来源：'+e.source));}
    const updates=(bundle.state.followUps||[]).filter(f=>f.recordId===record.id).sort((a,b)=>b.recordedDate.localeCompare(a.recordedDate)||b.id.localeCompare(a.id));
    if(updates.length){
      const latest=el('div',undefined,'detail-latest-progress');latest.append(el('strong','最新进展'),el('p',updates[0].summary));section.append(latest);
      const history=el('section',undefined,'followup-history');history.append(el('h3','跟进记录'));
      updates.forEach(f=>{const entry=el('article',undefined,'followup-entry');entry.append(el('h4',f.recordedDate+' 记录 · '+f.contact+(f.status?' · '+f.status:'')));const detail=el('dl',undefined,'facts');facts(detail,[['确认结论',f.conclusion],['前置条件',f.prerequisite],['下一步',f.nextAction],['待确认',f.pending],['记录来源',f.source]]);entry.append(detail);history.append(entry);});section.append(history,el('h3','原始依据'));
    }
    if(record.sourceType==='meetingSource'){const link=el('a','打开会议原文 ↗');link.href=record.sourceUrl;link.target='_blank';link.rel='noopener noreferrer';section.append(el('p','会议待办 · 跟进人：'+(record.followUpOwner||'按会议原负责人')+' · 执行负责人：'+record.owner+(record.linkedActionId?' · 已关联既有事项':'')),link);}
    for(const m of record.meetingEvidence||[]){const link=el('a','会议原文 ↗');link.href=m.sourceUrl;link.target='_blank';link.rel='noopener noreferrer';section.append(el('h4',m.title),el('p','负责人：'+m.owner+' · '+m.timeEvidence),link);}
    const dl = el('dl', undefined, 'facts');
    facts(dl, record.name ? [['来源', record.sourceLabel || '项目整理 · ' + bundle.baseline.asOfDate], ['节点原文', record.milestoneEvidence], ['实施负责人', record.implementationOwner || '待补'], ['模块范围（报备）', record.modulesEvidence || '待补'], ['产品负责人', record.productOwnerEvidence || '待补'], ['下一步', record.nextAction], ['待补资料', (record.dataGaps||[]).join('，')], ['核验范围', record.verification]] : [['项目', record.projectName], ['来源', record.sourceSection], ['状态', record.state], ['时间依据', record.timeEvidence || '未约定'], ['协作与回执', record.collaborationAndEvidence], ['优先级依据', record.priorityBasis]]);
    section.append(dl);
    const linkedIds=bundle.baseline?.projectEvidence?.[record.id]||[];const updateEntries=(bundle.baseline?.recordSync?.entries||[]).filter(e=>linkedIds.includes(e.id)||(e.projectId===record.id&&!(bundle.baseline?.sourceCoverage?.entries||[]).some(c=>c.sourceId===e.id&&!c.destinations.length)));
    if(updateEntries.length){section.append(el('h3','项目进展'));updateEntries.slice().sort((a,b)=>b.messageDate.localeCompare(a.messageDate)).forEach(e=>section.append(updateEntry(e)));}
    if (record.environment) {
      const e=record.environment;
      section.append(el('h3','现场环境'));
      const environment=el('dl',undefined,'facts');
      facts(environment,[['主系统 / 版本',e.primarySystem],['关联系统 / 版本',e.relatedSystem],['接口平台',e.integration],['数据库',e.database],['操作系统 / 架构',e.server],['产品版本',e.product],['远程支持条件',e.remoteAccess],['环境依据',e.evidence],['核验范围',e.asOfDate+' · '+e.verification]]);
      section.append(environment);
    }
    $('detail-sections').append(section); $('detail-dialog').showModal();
  }
  function renderBaseline(id, keyword) {
    document.querySelector('.filters .segmented').hidden=['actions','verification'].includes(id);
    const isTable=id==='projects' && projectDisplay==='table';
    const isCalendar=id==='projects' && (projectDisplay==='calendar'||isTable);
    $('launch-calendar').hidden=!isCalendar;
    const isMatrix=id==='projects' && projectDisplay==='matrix';
    $('project-display').hidden=id!=='projects';
    $('support-matrix').hidden=!isMatrix;
    $('baseline-rows').hidden=isMatrix||isCalendar;
    $('column-headings').hidden=isMatrix||isCalendar;
    document.querySelector('.workspace-grid').classList.toggle('matrix-mode',isMatrix||isCalendar);
    const b = bundle.baseline, target = $('baseline-rows'); target.replaceChildren();
    const projects = isMatrix?(bundle.baseline.matrixProjects||bundle.baseline.projects).filter(p=>(product==='all'||p.product===product)&&JSON.stringify(p).toLowerCase().includes(keyword.toLowerCase())):baselineProjects(keyword);
    if (id === 'upcoming') $('column-headings').replaceChildren(...['项目','节点类型与批次','基线计划日期','下一步'].map(c=>el('span',c)));
    setText('view-title', id === 'upcoming' ? '项目节点' : C.getView(id).title);
    setText('scope-note', `项目基线 ${b.asOfDate} · ${b.projects.length} 条项目／事项、${b.actions.length} 条个人行动，非完整项目总数。产品线仅按明确证据分类，其余待确认。`);
    setText('view-description', id === 'upcoming' ? '按日期展示上线、演示、交付等节点，原文与待确认日期保留在项目中。' : '按已采纳项目基线跟踪，点击记录查看证据与待补资料。');
    let rows = [];
    if (id === 'actions') {
      rows = product === 'all' ? b.actions.filter(a => JSON.stringify(a).toLowerCase().includes(keyword.toLowerCase())).map(a => ({ record:a, cells:[a.state, a.title, a.timeEvidence || '时间待约定', a.collaborationAndEvidence] })) : [];
    } else if (id === 'upcoming') {
      rows = projects.flatMap(p => p.milestones.filter(m => !m.kind.includes('待核验') && m.kind !== '节点待确认').map(m => ({record:p, date:m.date,cells:[p.name, m.kind + (m.label ? ' · '+m.label : ''), m.date, p.nextAction]}))).sort((a,b) => a.date.localeCompare(b.date));
    } else if (id === 'projects') {
      rows = projects.map(p => ({record:p,cells:[p.name, {day:WB.labels.day,lineOne:WB.labels.lineOne,unknown:'产品线待确认'}[p.product] + '\n' + (p.environment ? '主系统：'+p.environment.primarySystem+'，关联系统：'+p.environment.relatedSystem+'，数据库：'+p.environment.database : '环境待补'),p.milestoneEvidence,p.nextAction]}));
    }
    if(id==='projects'&&projectDisplay==='list'){
      const incoming=(bundle.baseline.sourceUpdates||[]).filter(e=>(product==='all'||e.product.includes(product==='day'?WB.labels.day:product==='lineOne'?WB.labels.lineOne:'待确认'))&&JSON.stringify(e).toLowerCase().includes(keyword.toLowerCase()));
      target.append(el('h3','项目跟进 · '+incoming.length+' 条'));
      for(const e of incoming){const row=el('button',undefined,'evidence-record');row.type='button';row.append(el('strong',e.projectName),el('span',e.summary),el('small',e.date+' · '+e.source));row.onclick=()=>showEvidence(e);target.append(row);}
      target.append(el('h3','项目记录'));
    }
    rows.forEach(({record,cells}) => {
      const button = el('button', undefined, 'baseline-row'); button.type='button';
      cells.forEach(c => button.append(el('span',c))); button.addEventListener('click', () => {dialogTrigger=button;showRecord(record);}); target.append(button);
    });
    document.querySelector('.empty-state').hidden = rows.length > 0;
    setText('empty-title', id === 'verification' ? '部署与现场验证证据待补齐' : '当前筛选没有记录');
    setText('empty-description', id === 'verification' ? '项目记录中的排查、打包和计划不直接生成已部署待验证清单，请在项目详情中查看待补资料。' : '可切换全部查看。');
    setText('search-feedback','');
    setText('view-rule','来源：本地台账，计划、交付、部署、现场验证和验收分别管理。日期冲突与含义不明的节点不进入月历。');
    document.querySelectorAll('[data-view]:not([data-view=home]) .card-state').forEach((e,i) => e.textContent=[b.projects.length+' 条',b.projects.flatMap(p=>p.milestones).filter(m=>!m.kind.includes('待核验') && m.kind!=='节点待确认').length+' 个节点',b.actions.length+' 条','待补证据'][i]);

    if(isMatrix){
      setText('view-title','上线验收支持矩阵');
      setText('view-description','按周查看计划节点、现场环境和支持准备，点击项目或节点查看证据。');
      document.querySelector('.empty-state').hidden=true;
      SupportMatrix.mount($('support-matrix'),{projects,start:matrixStart,kind:matrixKind,
        onOpen:(record,trigger)=>{dialogTrigger=trigger;showRecord(record);},
        onShift:n=>{matrixStart=n===0?SupportMatrix.monday(today):SupportMatrix.shift(matrixStart,n);renderView();},
        onKind:value=>{matrixKind=value;renderView();}});
    }
    if(isCalendar){
      document.querySelector('.empty-state').hidden=true;
      setText('view-title','上线日历');
      setText('view-description','按月查看上线安排，按项目核对负责人、环境与当前状态。');
      setText('scope-note','近期范围：前后 30 天，默认展示两条产品线全部项目，可切换本人负责。');
      if(isTable){
       setText('view-title','项目管理');setText('view-description','按项目跟进产品、阶段与节点');setText('scope-note','本人台账 '+(window.PROJECT_CALENDAR_DATA.personalLedger?.asOf||window.PROJECT_CALENDAR_DATA.importDate)+' · 项目进展同步 '+(window.PROJECT_CALENDAR_DATA.recordUpdatedAt||'尚未同步'));
       const host=$('launch-calendar');host.replaceChildren();const controls=el('div',undefined,'record-toolbar');const mine=el('label','仅本人负责 '),check=document.createElement('input');check.type='checkbox';check.checked=host.dataset.mine==='true';mine.append(check);const status=document.createElement('select');status.setAttribute('aria-label','项目状态');for(const value of ['全部状态',...new Set(window.PROJECT_CALENDAR_DATA.projects.map(p=>p.status||'未填写'))]){const option=el('option',value);option.value=value;status.append(option);}status.value=host.dataset.status||'全部状态';controls.append(mine,status);host.append(controls);const results=el('div');host.append(results);
       function draw(){host.dataset.mine=check.checked;host.dataset.status=status.value;const list=window.PROJECT_CALENDAR_DATA.projects.filter(p=>(product==='all'||p.product===product)&&(!check.checked||ProjectCalendar.isMine(p))&&(status.value==='全部状态'||(p.status||'未填写')===status.value)&&JSON.stringify(p).toLowerCase().includes(keyword.toLowerCase()));results.replaceChildren(el('p',list.length+' 条项目记录','record-count'));const wrap=el('div',undefined,'records-scroll'),table=el('table',undefined,'records-table');const head=el('thead'),hr=el('tr');for(const name of ['项目','产品 / 环境','当前阶段','源表日期','负责人','最近核对 / 进展','详情'])hr.append(el('th',name));head.append(hr);table.append(head);const body=el('tbody');for(const p of list){const row=el('tr');for(const text of [p.name,({lineOne:WB.labels.lineOne,day:WB.labels.day}[p.product]||'待确认')+' · '+(p.environment||'环境待补'),p.status||'待确认',p.dateIsPlanOnly?'原计划 '+p.date:p.status==='搁置'&&p.date?'原定 '+p.date:p.date||p.dateRaw||'日期待补',p.owner||'未填写',[p.ledgerAsOf,p.recordProgress?.[0]?.date].filter(Boolean).sort().pop()||'—'])row.append(el('td',text));const cell=el('td'),open=el('button','查看 →','text-button');open.onclick=()=>ProjectCalendar.open(p);cell.append(open);row.append(cell);body.append(row);}table.append(body);wrap.append(table);results.append(wrap);if(!list.length)results.append(el('p','没有符合当前筛选的项目','record-count'));}
       check.onchange=draw;status.onchange=draw;draw();
      }else ProjectCalendar.mount($('launch-calendar'),{product,keyword});
    }
    document.querySelector('[data-view="projects"] .card-state').textContent=window.PROJECT_CALENDAR_DATA.projects.length+' 条记录';
    setText('local-status','项目管理工作台 · 本地记录');
    renderCalendar();
    if(['upcoming','actions','verification'].includes(id))renderFollowupPage(id,keyword);
  }

  function renderFollowupPage(id,keyword){
   const target=$('baseline-rows');target.hidden=false;target.replaceChildren();$('column-headings').hidden=true;document.querySelector('.empty-state').hidden=true;document.querySelector('.workspace-grid').classList.add('matrix-mode');
   const toolbar=el('div',undefined,'record-toolbar');const filter=document.createElement('select');filter.setAttribute('aria-label',id==='upcoming'?'节点范围':id==='actions'?'事项状态':'验证范围');
   const choices=id==='upcoming'?['全部节点','后续节点','历史计划']:id==='actions'?['全部事项','待处理','待他人反馈','已完成']:['待现场验证需求','项目待补证据'];
   for(const name of choices){const o=el('option',name);o.value=name;filter.append(o);}toolbar.append(filter);target.append(toolbar);const content=el('div');target.append(content);
   function draw(){content.replaceChildren();
    if(id==='upcoming'){
     setText('view-title','项目节点');setText('view-description','按日期查看演示、上线与交付计划');setText('scope-note','项目基线与已核对上线通知 · 过去的日期不代表已完成');
     const nodes=baselineProjects(keyword).flatMap(p=>(p.milestones||[]).filter(m=>m.date&&!m.kind.includes('待核验')&&m.kind!=='节点待确认').map(m=>({p,m})));for(const p of window.PROJECT_CALENDAR_DATA.projects.filter(p=>(p.sheet==='在线汇总'||p.onlinePlan)&&p.date&&(product==='all'||p.product===product)&&JSON.stringify(p).toLowerCase().includes(keyword.toLowerCase())))if(!nodes.some(n=>n.p.name===p.name&&n.p.product===p.product&&n.m.date===p.date&&n.m.kind==='计划上线'))nodes.push({p,m:{date:p.date,kind:'计划上线',label:'来源通知 · 实际结果待回执'},calendar:true});for(const e of bundle.baseline.sourceNodes||[])if((product==='all'||e.product===product)&&JSON.stringify(e).toLowerCase().includes(keyword.toLowerCase()))nodes.push({p:{...e,sourceEvidence:[{date:e.sourceDate||e.date,text:e.milestoneEvidence,source:'在线汇总 · 明确演示通知'}]},m:{date:e.date,kind:e.kind,label:e.label}});const items=nodes.filter(({m})=>filter.value==='全部节点'||(filter.value==='后续节点'?m.date>=today:m.date<today)).sort((a,b)=>a.m.date.localeCompare(b.m.date));
     content.append(el('p',items.length+' 个节点','record-count'));let previous='';for(const {p,m,calendar}of items){if(m.date!==previous){content.append(el('h3',m.date+(m.date<today?' · 历史计划':''),'node-date'));previous=m.date;}const row=el('button',undefined,'node-record');row.type='button';row.append(el('span',m.kind,'tag'),el('strong',p.name),el('span',m.label||m.status||'计划待回执'),el('small',p.nextAction||'下一步待补'));row.onclick=()=>calendar?ProjectCalendar.open(p):showRecord(p);content.append(row);}if(!items.length)content.append(el('p','当前范围没有节点。','record-count'));
    }else if(id==='actions'){
     setText('view-title','项目待办');setText('view-description','项目整理与已采纳行动，点击查看原始依据');setText('scope-note','已完成状态读取本地完成标记，原记录状态保留在详情中。');
     const all=WorkbenchEvidence.actions(bundle.baseline,bundle.state.homeBrief);
     const items=all.filter(a=>JSON.stringify(a).toLowerCase().includes(keyword.toLowerCase())).map(a=>({a,state:PersonalWorkspace.isComplete(a)?'已完成':/待他人|待反馈|等待/.test(a.state||'')?'待他人反馈':'待处理'})).filter(x=>filter.value==='全部事项'||x.state===filter.value);
     const stats=el('div',undefined,'followup-summary');stats.append(el('strong',String(items.length)),el('span','条当前事项'));content.append(stats);const table=makeTable(['事项 / 项目','跟进状态','时间依据','下一步 / 协作','详情']);for(const {a,state}of items){const tr=el('tr');const title=el('td');title.append(el('div',a.title),el('small',[a.projectName,a.sourceType!=='meetingSource'?'提问人：'+WorkbenchEvidence.requester(a):''].filter(Boolean).join(' · ')));tr.append(title,el('td',state),el('td',a.timeEvidence||'未约定'),el('td',a.sourceEvidence?.length?a.sourceEvidence[0].date+' · '+a.sourceEvidence[0].summary:a.collaborationAndEvidence||'待补充'));const cell=el('td'),btn=el('button','查看 →','text-button');btn.onclick=()=>showRecord(a);cell.append(btn);tr.append(cell);table.body.append(tr);}content.append(table.wrap);if(!items.length)content.append(el('p','当前筛选没有事项。','record-count'));
    }else{
     setText('view-title','待现场验证');setText('view-description','待验证需求与项目缺失证据分开查看');setText('scope-note','需求阶段来自本地快照，项目待补证据不计入待验证数量。');
     if(filter.value==='待现场验证需求'){
      const items=(window.REQUIREMENT_BACKLOG?.items||[]).filter(r=>r.phase==='待现场验证'&&JSON.stringify(r).toLowerCase().includes(keyword.toLowerCase()));
      content.append(el('p',items.length+' 条需求 · 按项目及需求阶段列示','record-count'));const table=makeTable(['需求 / 项目','阶段','下一步','来源']);for(const r of items){const tr=el('tr'),title=el('td');title.append(el('div',r.title),el('small',r.client));tr.append(title,el('td',r.phase),el('td',r.next||'验证回执待补'));const cell=el('td'),link=el('a',r.project+' #'+r.id+' ↗');link.href='#backlog';link.onclick=e=>{e.preventDefault();RequirementBacklog.open('全部',r.id)};cell.append(link);tr.append(cell);table.body.append(tr);}content.append(table.wrap);if(!items.length)content.append(el('p','当前范围暂无待现场验证需求。','record-count'));
     }else{const items=bundle.baseline.projects.filter(p=>JSON.stringify(p).toLowerCase().includes(keyword.toLowerCase())).filter(p=>(p.dataGaps||[]).length);content.append(el('p',items.length+' 个项目存在待补资料 · 不代表已部署或已进入现场验证','record-count'));for(const p of items){const card=el('button',undefined,'evidence-record');card.type='button';card.append(el('strong',p.name),el('span',(p.dataGaps||[]).join('，')),el('small',p.nextAction||''));card.onclick=()=>showRecord(p);content.append(card);}}
    }
   }
   function makeTable(labels){const wrap=el('div',undefined,'records-scroll'),table=el('table',undefined,'records-table'),head=el('thead'),row=el('tr'),body=el('tbody');labels.forEach(x=>row.append(el('th',x)));head.append(row);table.append(head,body);wrap.append(table);return {wrap,body};}
   filter.onchange=draw;draw();
  }

  function facts(target, rows) {
    target.replaceChildren();
    rows.forEach(([label, value]) => { const row = el('div'); row.append(el('dt', label), el('dd', value)); target.append(row); });
  }
  function showEvidence(e){const body=$('detail-sections');body.replaceChildren(el('h3',e.projectName),el('p',e.date+' · '+e.product),el('p',e.text),el('p','来源：'+e.source));if(e.issues?.length)body.append(el('p','待核对：'+e.issues.join('，')));$('detail-dialog').showModal();}
  function updateEntry(entry) {
    const box=el('article',undefined,'source-card');
    box.append(el('h3',entry.projectName+' · '+entry.status),el('p',entry.messageDate+' · '+entry.fields['产品线']));
    box.append(el('p',entry.fields['本次新增事实或变化']));
    if(entry.issues.length)box.append(el('p','待核对：'+entry.issues.join('，'),'callout'));
    const audited=bundle.baseline?.sourceCoverage?.entries.find(e=>e.sourceId===entry.id);if(audited)box.append(el('p','落点：'+(audited.destinations.join('、')||'仅来源归档')+'，'+audited.reason));
    const details=el('details'),summary=el('summary','查看来源、日期与责任依据');details.append(summary);
    const factsList=el('dl',undefined,'facts');facts(factsList,Object.entries(entry.fields));details.append(factsList);box.append(details);
    return box;
  }
  let knowledgeLoad = 0;
  async function renderKnowledge() {
    const load = ++knowledgeLoad;
    const search = $('knowledge-search');
    const status = $('knowledge-count');
    const list = $('knowledge-list');
    let entries = bundle.knowledge || window.WORKBENCH_BUNDLE?.knowledge || [];
    let fallback = '';

    function render() {
      list.replaceChildren();
      const words = search.value.trim().toLowerCase().split(/\s+/);
      let count = 0;
      for (const entry of entries) {
        const sources = entry.sources.filter(s => s.current).sort((a,b) => b.generated.localeCompare(a.generated));
        if (!sources.length) continue;
        const searchable = JSON.stringify([entry.client,entry.scene,entry.question,entry.title,sources]).toLowerCase();
        if (!words.every(word => searchable.includes(word))) continue;
        count++;
        const latest = sources[0];
        const changed = new Set(sources.map(source => source.answer)).size > 1;
        const box = el('li');
        const row = el('details');
        const summary = el('summary');
        const linked = [...new Set(sources.map(s => s.requirement).filter(id => id !== '需求待关联'))];
        summary.append(el('strong', entry.title || entry.question), el('span', entry.client),
          el('span', entry.scene), el('span', linked.join('、') || '需求待关联'));
        const detail = el('div', undefined, 'knowledge-detail');
        detail.append(el('p', (changed ? '最近一次答复：' : '') + (latest.summary || latest.answer)));
        const history = el('details');
        history.append(el('summary', '确认依据与历次记录'));
        for (const source of entry.sources.slice().reverse()) {
          history.append(el('p', source.batch + ' · ' + source.requirement + (source.current ? '' : ' · 本批旧记录')),
            el('p', source.answer), el('p', source.source));
        }
        detail.append(history);
        row.append(summary, detail);
        box.append(row);
        list.append(box);
      }
      status.textContent = (count ? count + ' 条知识' : '没有匹配的知识') + fallback;
    }
    if (load !== knowledgeLoad) return;
    search.oninput = render;
    render();
  }


  function renderCalendar() {
    if (!$('calendar-grid')) return;
    setText('calendar-month', `${calendarYear} 年 ${calendarMonth} 月`);
    $('calendar-grid').replaceChildren();
    C.monthCells(calendarYear, calendarMonth).forEach(day => {
      const cell = el('span', String(day.day), 'calendar-day' + (day.currentMonth ? '' : ' outside-month') + (day.iso === today ? ' is-today' : ''));
      cell.setAttribute('aria-label', day.iso + (day.iso === today ? '，今天' : '') + '，日程未接入');
      if (day.iso === today) cell.setAttribute('aria-current', 'date');
      const matches = (bundle.baseline?.projects || []).flatMap(p => p.milestones.filter(m => m.date === day.iso && !m.kind.includes('待核验') && m.kind !== '节点待确认').map(m => p.name+' · '+m.kind));
      if (matches.length) {cell.classList.add('has-milestone');cell.title=matches.join('，');cell.setAttribute('aria-label', day.iso+'，'+matches.join('，'));}
      $('calendar-grid').append(cell);
    });
    setText('calendar-note', '按计划日期显示项目节点。');
    if (bundle.baseline) {
      const events = bundle.baseline.projects.flatMap(p => p.milestones.filter(m => !m.kind.includes('待核验') && m.kind !== '节点待确认' && m.date.startsWith(`${calendarYear}-${String(calendarMonth).padStart(2,'0')}`)).map(m => ({p,m}))).sort((a,b)=>a.m.date.localeCompare(b.m.date));
      $('baseline-agenda').replaceChildren();
      events.forEach(({p,m}) => {const button=el('button',m.date.slice(5)+' · '+p.name+' · '+m.kind+(m.label?' · '+m.label:''),'agenda-item');button.addEventListener('click',()=>{dialogTrigger=button;showRecord(p);});$('baseline-agenda').append(button);});
      setText('calendar-note', events.length ? '按计划日期显示项目节点。' : '本月暂无语义明确且日期完整的节点。');
    }
    $('calendar-prev').disabled = calendarYear === 1900 && calendarMonth === 1;
    $('calendar-next').disabled = calendarYear === 2200 && calendarMonth === 12;

  }

  function shiftMonth(delta) {
    const next = new Date(Date.UTC(calendarYear, calendarMonth - 1 + delta, 1));
    calendarYear = next.getUTCFullYear(); calendarMonth = next.getUTCMonth() + 1; renderCalendar();
  }
  function renderMappings() {
    $('mapping-list').replaceChildren();
    const mappings = mappingClass === '拟补' ? bundle.workflow.proposedFields : bundle.workflow.sourceFieldMappings.filter(m => m.fieldClass === mappingClass);
    mappings.forEach(m => {
      const section = el('section', undefined, 'mapping-item'); section.append(el('h3', m.concept));
      if (m.fields.length) section.append(el('p', m.fields.join('、'), 'fields'));
      if (m.sourceSheets?.length) section.append(el('p', '来源：' + m.sourceSheets.join('、'), 'muted'));
      section.append(el('p', m.rule || m.purpose)); $('mapping-list').append(section);
    });
  }
  function renderDetails() {
    C.DETAIL_SECTIONS.forEach(([title, fields]) => {
      const section = el('section', undefined, 'detail-section'); section.append(el('h3', title));
      const dl = el('dl', undefined, 'facts'); facts(dl, fields.map(field => [field, '待接入后核对'])); section.append(dl); $('detail-sections').append(section);
    });
  }
  function refresh(){ location.reload(); }
  try { bundle = C.validateBundle(window.WORKBENCH_BUNDLE); }
  catch {
    document.querySelector('.source-banner').hidden=false; setText('banner-title', '本地资料未能载入'); setText('banner-description', '请确认工作台文件完整，并按使用说明重新生成本地资料。项目明细仍未读取。');
    $('refresh').disabled = true; document.querySelectorAll('[data-dialog]').forEach(b => b.disabled = true); return;
  }
  renderView(); renderDetails(); renderCalendar();
  const requestedProject = new URLSearchParams(location.search).get("project");
  const linkedProject = window.PROJECT_CALENDAR_DATA?.projects.find(p=>p.id===requestedProject);
  if(linkedProject) ProjectCalendar.open(linkedProject);
  if (!bundle.baseline && bundle.state.deliveryProgress) setText('local-status', '建设进度更新：' + C.formatTime(bundle.state.deliveryProgress.updatedAt) + ' · 项目明细未读取');

  window.addEventListener('hashchange', renderView);
  document.querySelector('[data-view="backlog"]').addEventListener('click',event=>{if(event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;event.preventDefault();RequirementBacklog.open();});
  document.querySelectorAll('[data-display]').forEach(b=>b.addEventListener('click',()=>{projectDisplay=b.dataset.display;document.querySelectorAll('[data-display]').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));renderView();}));
  $('search').addEventListener('input', renderView);
  document.querySelectorAll('.filters [data-product]').forEach(button => button.addEventListener('click', () => {
    product = button.dataset.product; document.querySelectorAll('.filters [data-product]').forEach(b => b.setAttribute('aria-pressed', String(b === button))); renderView();
  }));
  document.querySelectorAll('[data-mapping]').forEach(button => button.addEventListener('click', () => {
    mappingClass = button.dataset.mapping; document.querySelectorAll('[data-mapping]').forEach(b => b.setAttribute('aria-pressed', String(b === button))); renderMappings();
  }));
  document.querySelectorAll('[data-dialog]').forEach(button => button.addEventListener('click', () => { dialogTrigger = button; $(button.dataset.dialog).showModal(); }));
  document.querySelectorAll('.close-button').forEach(button => button.addEventListener('click', () => button.closest('dialog').close()));
  document.querySelectorAll('dialog').forEach(dialog => dialog.addEventListener('close', () => dialogTrigger?.focus()));
  $('refresh').addEventListener('click', refresh);
  $('new-task').addEventListener('click',()=>PersonalWorkspace.edit());
  $('calendar-prev')?.addEventListener('click', () => shiftMonth(-1));
  $('calendar-next')?.addEventListener('click', () => shiftMonth(1));
  $('calendar-today')?.addEventListener('click', () => { calendarYear = Number(today.slice(0, 4)); calendarMonth = Number(today.slice(5, 7)); renderCalendar(); });

})();
