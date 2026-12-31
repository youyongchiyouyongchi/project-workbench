'use strict';
const $=s=>document.querySelector(s);
const {data,settings,labels,today,project}=WB;
// 字段依次为存储名、显示名、控件、默认值。星号表示必填。
const link=['projectId','项目*','project'];
const schema={
 settings:['个人设置',['title','工作台名称*'],['me','我的姓名*'],['first','产品线一*'],['second','产品线二*'],['focus','首页待办分组关键词*']],
 projects:['项目',['name','项目名称*'],['product','产品线*',labels],['owner','项目负责人*','text',settings.me],['status','项目状态*',['实施中','计划上线','已上线','已验收','搁置']],['date','计划上线日期','date'],['implementation','实施负责人'],['modules','交付模块'],['environment','系统环境'],['nextAction','下一步'],['extra','补充信息'],['notes','最新进展','textarea']],
 nodes:['项目节点',link,['kind','节点类型*','text','验收'],['date','日期*','date'],['label','说明','textarea']],
 modules:['模块进度',link,['name','模块名称*'],['stage','当前阶段*'],['next','下一步','textarea']],
 requirements:['需求',link,['number','需求编号*'],['title','标题*'],['phase','处理阶段*',['待分析','待修改','待我审核','待评审','待现场验证','其他处理中','待验证/关闭']],['owner','负责人','text',settings.me],['created','创建日期*','date',today()],['next','下一步','textarea']],
 actions:['项目待办',link,['title','事项*'],['requester','提出人'],['timeEvidence','计划日期','date'],['nextAction','下一步','textarea']],
 tasks:['个人及团队事项',['projectId','关联项目','project'],['title','事项*'],['state','状态*',{todo:'待处理',waiting:'等待反馈',done:'已完成'}],['planned','计划日期','date',today()],['due','截止日期','date'],['waitingFor','等待对象'],['follow','跟进日期','date'],['notes','备注','textarea']],
 knowledge:['知识库',link,['title','问题*'],['scene','场景'],['requirement','关联需求编号'],['answer','解决方法*','textarea']]
};
const tips={settings:'姓名用于匹配本人负责的项目。修改产品线名称会同步更新该类所有项目的显示名称。数据仅存于本浏览器，换电脑或更换目录前请导出备份。',projects:'先建项目，再记录需求和节点。计划上线日期会自动加入日历和支持矩阵。',tasks:'标题以“团队事项｜”开头的记录会显示在首页团队事项中。',actions:'在首页勾选即可完成项目待办。',nodes:'可填写培训、交付、初验或终验等节点。'};
const el=(tag,text)=>{const e=document.createElement(tag);e.textContent=text??'';return e};
const button=(text,fn)=>{const b=el('button',text);b.onclick=fn;return b};
let tab;
function navigate(){
 tab=Object.hasOwn(schema,location.hash.slice(1))?location.hash.slice(1):'projects';
 $('#title').textContent=settings.title;
 $('nav').replaceChildren();
 for(const [id,[title]] of Object.entries(schema)){
   const b=button(title,()=>location.hash=id);if(id===tab)b.className='active';$('nav').append(b);
 }
 $('h1').textContent=schema[tab][0];
 $('#paste').hidden=tab!=='projects';$('#query').hidden=tab==='settings';$('#query').value='';
 $('#add').textContent=tab==='settings'?'修改设置':'＋ 新建';
 $('#tip').textContent=tips[tab]||'记录会自动显示在工作台对应页面。';
 draw();
}
function draw(){
 const box=$('#rows');box.replaceChildren();
 const list=tab==='settings'?[settings]:data[tab].filter(r=>!r.id.startsWith('baseline-completion:'));
 for(const r of list){
   const line=el('article'),info=el('div');
   const details=schema[tab].slice(1).map(([k,label,type])=>{
     const v=k==='projectId'?project(r)?.name:typeof type==='object'&&!Array.isArray(type)?type[r[k]]:r[k];
     return v?label.replace('*','')+' · '+v:'';
   }).filter(Boolean);
   if(!details.join(' ').toLowerCase().includes($('#query').value.toLowerCase()))continue;
   info.append(el('b',details.shift()),el('small',details.join('　')));
   line.append(info);
   if(tab!=='settings')line.append(button('编辑',()=>edit(r)),button('删除',()=>remove(r)));
   box.append(line);
 }
 if(!box.childElementCount)box.append(el('p',$('#query').value?'没有匹配记录':'还没有记录，点击右上角新建。'));
}
function persist(next){
 try{WB.save(next);location.reload()}catch(e){alert('未保存。'+e.message)}
}
function remove(r){
 if(tab==='projects'&&Object.keys(WB.specs).some(k=>data[k].some(x=>x.projectId===r.id)))return alert('请先移除或调整该项目的关联记录。');
 if(!confirm('确认删除这条记录？'))return;
 const next=structuredClone(data);next[tab]=next[tab].filter(x=>x.id!==r.id);
 if(tab==='actions')next.tasks=next.tasks.filter(x=>x.id!=='baseline-completion:'+r.id);
 persist(next);
}
function dialog(title,fields,save){
 const host=$('#fields');host.replaceChildren();$('h2').textContent=title;
 for(const [k,label,kind='text',value=''] of fields){
   const l=el('label',label);
   const options=kind==='project'?Object.fromEntries(data.projects.map(p=>[p.id,p.name+' · '+labels[p.product]])):Array.isArray(kind)?Object.fromEntries(kind.map(v=>[v,v])):typeof kind==='object'?kind:null;
   const input=el(options?'select':kind==='textarea'?'textarea':'input');
   if(options){
     if(!label.includes('*'))input.append(new Option('未关联',''));
     for(const [v,t] of Object.entries(options))input.append(new Option(t,v));
   }else if(kind==='textarea')input.rows=k==='paste'?9:3;
   else input.type=kind;
   if(value)input.value=value;
   input.name=k;input.required=label.includes('*');l.append(input);host.append(l);
 }
 $('form').onsubmit=e=>{
   e.preventDefault();
   const values=Object.fromEntries([...new FormData(e.target)].map(([k,v])=>[k,k==='paste'?v:v.trim()]));
   if(fields.some(([k,label])=>label.includes('*')&&!values[k].trim()))return alert('请填写必填项');
   save(values);
 };
 $('dialog').showModal();
}
function edit(old){
 if(!data.projects.length&&schema[tab].includes(link))return alert('请先在项目页新增项目。');
 const [title,...fields]=schema[tab];
 dialog(title,fields.map(([k,l,t,v])=>[k,l,t,old?.[k]??v]),values=>{
   const next=structuredClone(data);
   if(tab==='settings')next.settings=values;
   else{
     const item={id:old?.id||crypto.randomUUID(),...values};
     if(tab==='tasks')item.createdAt=old?.createdAt||new Date().toISOString();
     if(tab==='projects')item.updated=today();
     if(old)next[tab][next[tab].findIndex(r=>r.id===old.id)]=item;
     else next[tab].push(item);
   }
   persist(next);
 });
}
$('#paste').onclick=()=>dialog('从表格追加项目',[['paste','按顺序复制 5 列，不含表头。项目名称、产品线、负责人、状态、计划上线日期（YYYY-MM-DD，可留空）*','textarea']],({paste})=>{
 const next=structuredClone(data);
 for(const [i,line] of paste.replaceAll('\r','').split('\n').entries()){
   if(!line.trim())continue;
   const [name,type,owner,status,date='',...more]=line.split('\t').map(s=>s.trim());
   const product=Object.keys(labels).find(k=>labels[k]===type);
   if(!name||!product||!owner||!schema.projects[4][2].includes(status)||more.length)return alert('第 '+(i+1)+' 行不符合要求。请检查列数、产品线及状态，本次未导入。');
   if(next.projects.some(p=>p.product===product&&p.name===name))return alert('同一产品线中已存在 '+name+'，本次未导入。');
   next.projects.push({id:crypto.randomUUID(),name,product,owner,status,date,updated:today()});
 }
 if(confirm('确认追加 '+(next.projects.length-data.projects.length)+' 个项目？'))persist(next);
});
$('#backup').onclick=()=>{
 const a=el('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));
 a.download='工作台备份-'+today()+'-v'+data.revision+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000);
};
$('#restore').onclick=()=>$('#file').click();
$('#file').onchange=async e=>{
 const file=e.target.files[0];if(!file)return;e.target.value='';
 try{
   const next=WB.validate(JSON.parse(await file.text()));
   if(confirm('备份包含 '+next.projects.length+' 个项目和 '+next.requirements.length+' 条需求。恢复将替换当前全部记录和设置，建议先导出当前数据。确认恢复？'))persist(next);
 }catch(err){alert('备份无效，原数据已保留。'+err.message)}
};
$('#add').onclick=()=>edit(tab==='settings'?settings:null);
$('#cancel').onclick=()=>$('dialog').close();
$('#query').oninput=draw;
window.onhashchange=()=>{$('dialog').close();navigate()};
navigate();
