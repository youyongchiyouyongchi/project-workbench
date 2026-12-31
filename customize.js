(() => {
 const {title,me,first,second}=WB.settings;
 document.title=title;
 document.querySelector('.sidebar-brand-copy strong').textContent=title;
 document.querySelector('.sidebar-brand-copy small').textContent=me+' · 本地工作台';
 for(const [id,text] of Object.entries(WB.labels))document.querySelector('.filters [data-product="'+id+'"]').textContent=text;
 const add=document.createElement('a');
 add.className='button';add.id='manage-data';
 function update(){
   const route=location.hash.slice(1);
   const [key,name]=({projects:['projects','维护项目'],backlog:['requirements','维护需求'],verification:['requirements','维护需求'],knowledge:['knowledge','维护知识'],upcoming:['nodes','维护节点'],actions:['actions','维护待办'],'module-progress':['modules','维护模块']})[route]||['projects','数据管理'];
   add.href='manage.html#'+key;add.textContent=name;
 }
 document.querySelector('.heading-actions').prepend(add);update();window.addEventListener('hashchange',update);
 const body=document.getElementById('modules');
 for(const m of WB.data.modules){
   const tr=body.insertRow();
   for(const t of [WB.project(m).name+' · '+m.name,m.stage,m.next])tr.insertCell().textContent=t;
 }
 if(!body.rows.length)body.insertRow().insertCell().textContent='暂无记录，请从数据管理中添加模块。';
 window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()});
})();
