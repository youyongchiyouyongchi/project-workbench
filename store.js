// 本地数据模型。修改字段时同步检查管理表单和转换逻辑。
const WB = (() => {
  const key = 'personal-project-board:v1:'+location.pathname.replace(/[^/]*$/, '');
  const today = () => new Date(Date.now()+28800000).toISOString().slice(0,10);
  const defaults = {title:'项目工作台',me:'本人',first:'产品一',second:'产品二',focus:'重点'};
  const specs = {
    projects:['name','product','owner','status','date','implementation','modules','environment','nextAction','notes','extra','updated'],
    nodes:['projectId','kind','date','label'], modules:['projectId','name','stage','next'],
    requirements:['projectId','title','number','phase','owner','created','next'],
    actions:['projectId','title','requester','timeEvidence','nextAction'],
    knowledge:['projectId','title','scene','answer','requirement'],
    tasks:['title','projectId','state','planned','due','waitingFor','follow','notes','createdAt']
  };
  const empty=()=>({version:1,revision:0,settings:{...defaults},...Object.fromEntries(Object.keys(specs).map(k=>[k,[]]))});
  function validate(d){
    if(d?.version!==1||!Number.isSafeInteger(d.revision)||!d.settings) throw Error('请选择本工作台导出的完整备份');
    const clean=empty();clean.revision=d.revision;
    for(const k of Object.keys(defaults)){
      const v=d.settings[k];
      if(typeof v!=='string'||!v.trim())throw Error('请填全工作台设置');
      clean.settings[k]=v.trim();
    }
    const {first,second}=clean.settings;
    if(new Set([first,second,'全部','待确认']).size!==4)throw Error('两个产品线名称要不同，不能使用全部或待确认');
    const ids=new Set(), numbers=new Set();
    for(const [key,fields] of Object.entries(specs)){
      if(!Array.isArray(d[key]))throw Error('备份缺少 '+key);
      for(const r of d[key]){
        if(typeof r.id!=='string'||!r.id||ids.has(r.id))throw Error('记录标识无效或重复');
        ids.add(r.id);
        const row={id:r.id};
        for(const f of fields){
          const value=r[f]??'';
          if(typeof value!=='string')throw Error('字段格式有误 '+f);
          if(value&&['date','created','planned','due','follow','timeEvidence','updated'].includes(f)&&
            (!/^\d{4}-\d\d-\d\d$/.test(value)||!Number.isFinite(Date.parse(value))||new Date(value).toISOString().slice(0,10)!==value))throw Error('日期请使用 YYYY-MM-DD 格式');
          row[f]=value;
        }
        if(!row[fields[0]]?.trim()||('title' in row&&!row.title.trim())||('name' in row&&!row.name.trim()))throw Error('记录缺少必填项');
        if(row.projectId&&!clean.projects.some(p=>p.id===row.projectId))throw Error('存在未匹配的关联项目');
        if(key==='projects'&&!['lineOne','day'].includes(row.product))throw Error('产品线无效');
        if(key==='nodes'&&(!row.date||!row.kind))throw Error('节点缺少日期或类型');
        if(key==='requirements'){
          if(!row.number||numbers.has(row.number))throw Error('需求编号为空或重复');
          numbers.add(row.number);
        }
        if(key==='tasks'&&!['todo','waiting','done'].includes(row.state))throw Error('事项状态有误');
        clean[key].push(row);
      }
    }
    return clean;
  }
  function read(){const raw=localStorage.getItem(key);return raw===null?empty():validate(JSON.parse(raw));}
  let data;
  try{data=read()}catch(e){alert('无法读取工作台，请检查浏览器存储权限或恢复备份。原数据未覆盖。'+e.message);throw e;}
  function save(next){
    const current=read();
    if(current.revision!==data.revision)throw Error('其他页面已保存修改，请刷新后重试');
    const result=validate(next);result.revision=current.revision+1;
    localStorage.setItem(key,JSON.stringify(result));
    Object.assign(data,result);
    return data;
  }
  const settings=data.settings;
  const labels={lineOne:settings.first,day:settings.second};
  const mine=owner=>owner.split(/[,，、]/).some(v=>v.trim()===settings.me);
  const projects=data.projects.map((p,i)=>({...p,row:i+1,sheet:'项目台账',source:'本地记录',dateRaw:p.date,
    implementationOwner:p.implementation,modulesEvidence:p.modules,productOwnerEvidence:p.owner,
    scheduleSource:'项目台账',scheduleAsOf:p.updated,scheduleEvidence:p.date?'计划上线 '+p.date:'日期待定',
    milestoneEvidence:p.date,sourceLabel:'项目台账',dataGaps:p.date?[]:['计划上线日期'],
    milestones:[...(p.date?[{kind:'计划上线',date:p.date,label:p.modules}]:[]),...data.nodes.filter(n=>n.projectId===p.id)],
    notes:[p.notes,p.extra].filter(Boolean).join(' · ')
  }));
  const project=r=>projects.find(p=>p.id===r.projectId);
  const actions=data.actions.map(a=>({...a,projectName:project(a).name,state:'待处理',sourceSection:'项目待办',collaborationAndEvidence:a.nextAction}));
  const dynamics=projects.filter(p=>p.notes).sort((a,b)=>b.updated.localeCompare(a.updated)).slice(0,8)
    .map(p=>({projectName:p.name,summary:p.notes,source:p.updated+' 项目记录'}));
  window.PROJECT_CALENDAR_DATA={projects,source:'本地台账',importDate:today()};
  window.REQUIREMENT_BACKLOG={items:data.requirements.map(r=>({...r,id:r.number,project:labels[project(r).product],client:project(r).name,mine:mine(r.owner),state:r.phase,analyst:r.owner}))};
  window.WORKBENCH_BUNDLE={
    baseline:{sourceUpdates:projects.filter(p=>p.notes).map(p=>({projectName:p.name,product:labels[p.product],date:p.updated,text:p.notes,summary:p.notes,source:'项目台账'})),projects:projects.map(p=>({...p,environment:p.environment?{primarySystem:p.environment,relatedSystem:'—',database:'—'}:null})),actions,asOfDate:today()},
    state:{homeBrief:{actions,dynamics,source:'项目记录'},followUps:[]},workflow:{sourceFieldMappings:[],proposedFields:[]},
    knowledge:data.knowledge.map(k=>({...k,client:project(k).name,question:k.title,sources:[{current:true,generated:today(),answer:k.answer,requirement:k.requirement||'需求待关联',batch:'本地记录',source:k.scene}]}))
  };
  return {data,save,validate,labels,mine,today,settings,specs,project};
})();
