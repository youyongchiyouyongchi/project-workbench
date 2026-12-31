(function(root){
  'use strict';
  const DAY=86400000;
  function date(iso){return new Date(iso+'T00:00:00Z');}
  function shift(iso,n){return new Date(date(iso).getTime()+n*DAY).toISOString().slice(0,10);}
  function monday(iso){return shift(iso,-((date(iso).getUTCDay()+6)%7));}
  function monthWeek(iso){
    const d=date(iso), first=new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth(),1));
    const offset=(first.getUTCDay()+6)%7;
    return `${d.getUTCMonth()+1}月 W${Math.floor((d.getUTCDate()-1+offset)/7)+1}`;
  }
  function reliable(m){return m.kind!=='节点待确认'&&!m.kind.includes('待核验');}
  function family(m){return m.kind.includes('上线')?'launch':m.kind.includes('验')?'acceptance':'other';}
  function mount(target,{projects,start,kind,onOpen,onShift,onKind}){
    target.replaceChildren();
    const el=(tag,text,cls)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e;};
    const open=(p,trigger)=>{onOpen(p,trigger);};
    const weeks=Array.from({length:8},(_,i)=>shift(start,i*7));
    const matches=m=>reliable(m)&&(kind==='all'||family(m)===kind);
    const visible=projects.flatMap(p=>p.milestones.filter(m=>matches(m)&&m.date>=start&&m.date<shift(start,56)));
    const uncertain=projects.filter(p=>!p.milestones.some(m=>reliable(m)&&family(m)==='launch'));
    const stats=el('div',undefined,'support-stats');
    for(const [value,label] of [[projects.length,'当前筛选项目／事项'],[visible.filter(m=>family(m)==='launch').length,'本窗口计划上线批次'],[visible.filter(m=>family(m)==='acceptance').length,'本窗口有明确日期的验收'],[projects.filter(p=>!p.supportAssignment).length,'支持人员与时段待录入']]){
      const item=el('div');item.append(el('strong',String(value)),el('span',label));stats.append(item);
    }
    target.append(stats);
    const controls=el('div',undefined,'matrix-controls');
    const nav=el('div',undefined,'matrix-nav');
    for(const [text,n] of [['← 前8周',-56],['本周',0],['后8周 →',56]]){const b=el('button',text,'button');b.type='button';b.onclick=()=>onShift(n);nav.append(b);}
    nav.append(el('strong',start.replaceAll('-','.')+' — '+shift(start,55).replaceAll('-','.')));
    const label=el('label','节点类型 ');const select=el('select');select.setAttribute('aria-label','矩阵节点类型');
    for(const [value,text] of [['all','全部节点'],['launch','计划上线'],['acceptance','初验 / 终验']]){const o=el('option',text);o.value=value;o.selected=kind===value;select.append(o);}
    select.onchange=()=>onKind(select.value);label.append(select);controls.append(nav,label);target.append(controls);
    const legend=el('p','● 计划上线　◆ 初验／终验　◇ 演示／交付／支持／升级','matrix-legend');target.append(legend);
    const scroll=el('div',undefined,'matrix-scroll');scroll.tabIndex=0;scroll.setAttribute('aria-label','项目支持矩阵，可横向滚动查看八周及支持信息');
    const table=el('table',undefined,'support-table');const caption=el('caption','项目 × 周 · 计划节点与支持准备');caption.className='sr-only';table.append(caption);
    const head=el('thead');const hr=el('tr');const corner=el('th','项目 / 现场环境');corner.scope='col';hr.append(corner);
    weeks.forEach(w=>{const th=el('th');th.scope='col';th.title=w.slice(0,4)+'年 '+monthWeek(w)+'，每月1日所在周为W1，跨月周按周一所属月标注';th.append(el('strong',monthWeek(w)),el('small',w.slice(5)+'—'+shift(w,6).slice(5)),el('small',w.slice(0,4)));hr.append(th);});const support=el('th','支持与下一步');support.scope='col';hr.append(support);head.append(hr);table.append(head);
    const body=el('tbody');const counts=el('tr',undefined,'week-counts');counts.append(el('th','按周节点数'));
    weeks.forEach(w=>{const ms=visible.filter(m=>m.date>=w&&m.date<shift(w,7));const td=el('td');td.append(el('strong',String(ms.length)),el('small',`上线 ${ms.filter(m=>family(m)==='launch').length} · 验收 ${ms.filter(m=>family(m)==='acceptance').length}`));counts.append(td);});counts.append(el('td','节点数 ≠ 支持人天'));body.append(counts);
    projects.forEach(p=>{
      const tr=el('tr',undefined,'matrix-project');const th=el('th');th.scope='row';const b=el('button',p.name,'project-open');b.onclick=()=>open(p,b);th.append(b,el('span',{day:WB.labels.day,lineOne:WB.labels.lineOne,unknown:'产品线待确认'}[p.product],'product-label'));
      const e=p.environment||{};
      const env=el('dl',undefined,'matrix-env');for(const [label,key] of [['主系统','primarySystem'],['关联系统','relatedSystem'],['数据库','database'],['系统','server']]){const dd=el('dd',e[key]||'待补');dd.title=e[key]||'待补';env.append(el('dt',label),dd);}th.append(env);tr.append(th);
      weeks.forEach(w=>{const td=el('td');const ms=p.milestones.filter(m=>matches(m)&&m.date>=w&&m.date<shift(w,7));ms.forEach(m=>{const f=family(m);const chip=el('button',(f==='launch'?'● ':f==='acceptance'?'◆ ':'◇ ')+m.date.slice(5)+' '+m.kind,'node-chip '+f);chip.type='button';chip.title=p.name+' · '+m.date+' '+m.kind+(m.label?' · '+m.label:'')+'，'+m.evidence;chip.append(el('small',m.label||'基线计划 · 待结果回执'));chip.onclick=()=>open(p,chip);td.append(chip);});tr.append(td);});
      const last=el('td',undefined,'matrix-support');last.append(el('span','支持排期待录入','support-unknown'),el('p','实施报备：'+(p.implementationOwner||'待补')),el('p',p.nextAction),el('small','验收日期：待补，部署 / 验证 / 验收结果：待回执'));tr.append(last);body.append(tr);
    });
    table.append(body);scroll.append(table);target.append(scroll);
    if(!visible.length)target.append(el('p','本窗口没有符合条件的明确日期节点。未排期或范围日期请查看下方，可切换类型或前后8周。','matrix-empty'));
    const queue=el('section',undefined,'unscheduled');queue.append(el('h3','上线日期待确认 · '+uncertain.length+' 条'));
    const cards=el('div',undefined,'unscheduled-cards');uncertain.forEach(p=>{const b=el('button',undefined,'unscheduled-card');b.append(el('strong',p.name),el('span',p.milestoneEvidence));b.onclick=()=>open(p,b);cards.append(b);});queue.append(cards);target.append(queue);
    const note=el('details',undefined,'matrix-footnote');note.append(el('summary','数据口径'),el('p','项目基线计划节点，支持时段、人员分派和验收日期待补，不能据此判断撞期或工时。'));target.append(note);
  }
  root.SupportMatrix={mount,monday,shift,monthWeek};
})(globalThis);
