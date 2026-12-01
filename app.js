const $ = (s, root=document) => root.querySelector(s);
const $$ = (s, root=document) => [...root.querySelectorAll(s)];
const today = new Date();
const iso = d => d.toISOString().slice(0,10);
const fmtDate = d => new Intl.DateTimeFormat('zh-CN',{month:'short',day:'numeric',weekday:'short'}).format(new Date(d));
const kg = n => `${Math.round(n).toLocaleString()} kg`;
const uid = () => crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2,10)}`;
const baseExercises = [
 {id:'bench',name:'杠铃卧推',muscle:'胸部',equipment:'杠铃',icon:'🏋️',media:true,previous:'65 kg × 8 × 3'},
 {id:'row',name:'坐姿划船',muscle:'背部',equipment:'器械',icon:'🚣',media:true,previous:'52 kg × 10 × 3'},
 {id:'press',name:'哑铃肩推',muscle:'肩部',equipment:'哑铃',icon:'🏋️',media:true,previous:'20 kg × 10 × 3'},
 {id:'squat',name:'深蹲',muscle:'腿部',equipment:'杠铃',icon:'🦵',media:true,previous:'80 kg × 8 × 3'},
 {id:'curl',name:'哑铃弯举',muscle:'二头肌',equipment:'哑铃',icon:'💪',media:false,previous:'12 kg × 12 × 3'},
 {id:'pushdown',name:'绳索下压',muscle:'三头肌',equipment:'器械',icon:'⬇️',media:true,previous:'32 kg × 12 × 3'},
 {id:'plank',name:'平板支撑',muscle:'核心',equipment:'自重',icon:'◈',media:false,previous:'60 秒 × 3'}
].map(exercise => ({ ...exercise, isDefault: true }));
const defaultExerciseIds = new Set(baseExercises.map(exercise => exercise.id));
const hiddenDefaultsKey = 'fitlog-hidden-defaults';
const hiddenDefaults = new Set(JSON.parse(localStorage.getItem(hiddenDefaultsKey) || '[]'));
function initialState(savedState) {
  const defaults = baseExercises.filter(exercise => !hiddenDefaults.has(exercise.id)).map(exercise => ({ ...exercise }));
  if (!savedState) return { exercises: defaults, history: [], draft: null, unit: 'kg' };
  const customExercises = (savedState.exercises || []).filter(exercise => !defaultExerciseIds.has(exercise.id)).map(exercise => ({ ...exercise, isDefault: false }));
  return { exercises: [...defaults, ...customExercises], history: savedState.history || [], draft: savedState.draft || null, unit: savedState.unit || 'kg' };
}
let saved = JSON.parse(localStorage.getItem('fitlog-v1-data')||'null');
let state = initialState(saved);
let currentFilter='全部', historyFilter='全部';
const save = () => {
  localStorage.setItem('fitlog-v1-data',JSON.stringify(state));
  window.FitLogRemote?.scheduleSync(state);
};
const LB_TO_KG = 0.45359237;
const setKg = s => (s.unit === 'lb' ? (+s.weight || 0) * LB_TO_KG : (+s.weight || 0));
const vol = sets => sets.reduce((sum,s)=>sum+setKg(s)*(+s.reps||0),0);
const setUnit = s => s.unit === 'lb' ? 'lb' : 'kg';
const kgText = n => `${Math.round(n*10)/10} kg`;
const workoutVolume = w => w.exercises.reduce((n,e)=>n+vol(e.sets),0);
const setCount = w => w.exercises.reduce((n,e)=>n+e.sets.length,0);
function notify(text){const t=$('#toast');t.textContent=text;t.classList.add('show');setTimeout(()=>t.classList.remove('show'),2200)}
function nav(view){$$('.view').forEach(x=>x.classList.toggle('active',x.id===view));$$('.nav-item').forEach(x=>x.classList.toggle('active',x.dataset.view===view)); if(view==='dashboard')renderDashboard();if(view==='library')renderLibrary();if(view==='workout')renderWorkout();if(view==='history')renderHistory();window.scrollTo({top:0,behavior:'smooth'})}
function weekHistory(){const floor=+today-86400000*7;return state.history.filter(w=>+new Date(w.date)>=floor)}
function stats(){const all=state.history, wk=weekHistory();return {all,wk,sets:all.reduce((n,w)=>n+setCount(w),0),volume:all.reduce((n,w)=>n+workoutVolume(w),0)}}
function trendBars(){
  const days=[];
  for(let i=6;i>=0;i--){const d=new Date(today);d.setDate(today.getDate()-i);days.push(d)}
  const rows=days.map(d=>({label:new Intl.DateTimeFormat('zh-CN',{weekday:'narrow'}).format(d),volume:state.history.filter(w=>w.date===iso(d)).reduce((n,w)=>n+workoutVolume(w),0)}));
  const max=Math.max(...rows.map(r=>r.volume),0);
  return rows.map((r,i)=>({...r,active:i===rows.length-1,height:max?Math.max(6,Math.round(r.volume/max*160)):0}));
}
function exerciseMaxes(){
  const map=new Map();
  state.history.forEach(w=>w.exercises.forEach(e=>e.sets.forEach(s=>{
    const weight=setKg(s);
    if(!(weight>0))return;
    const current=map.get(e.name);
    if(!current||weight>current.kg)map.set(e.name,{name:e.name,kg:weight});
  })));
  return [...map.values()].sort((a,b)=>b.kg-a.kg);
}
function renderDashboard(){const s=stats();const bars=trendBars();const maxes=exerciseMaxes();$('#dashboard').innerHTML=`
 <div class="header-row"><div><div class="eyebrow">${new Intl.DateTimeFormat('zh-CN',{weekday:'long',month:'long',day:'numeric'}).format(today)}</div><h1 class="page-title">你好，雷霆 ⚡</h1><p class="sub">今天也为更强的自己，留下一组记录。</p></div><button class="primary-btn" onclick="nav('workout')">＋ 记录一次训练</button></div>
 <div class="metrics"><div class="metric"><div class="metric-label">累计训练</div><div class="metric-value">${s.all.length}</div><div class="metric-detail">次已完成训练</div></div><div class="metric"><div class="metric-label">本周训练</div><div class="metric-value">${s.wk.length}<span style="font-size:12px;color:var(--muted)"> / 4</span></div><div class="metric-detail">距离本周目标还差 ${Math.max(0,4-s.wk.length)} 次</div></div><div class="metric"><div class="metric-label">累计组数</div><div class="metric-value">${s.sets}</div><div class="metric-detail">组有效训练</div></div><div class="metric"><div class="metric-label">累计训练量</div><div class="metric-value">${kg(s.volume)}</div><div class="metric-detail">重量 × 次数（kg）</div></div></div>
 <div class="dashboard-grid"><div class="card"><div class="card-head"><h2 class="card-title">过去 7 天训练趋势</h2><span class="eyebrow">本周 ${s.wk.length} 次</span></div><div class="trend">${bars.map(b=>`<div class="bar-wrap ${b.active?'active':''}"><div class="bar" style="height:${b.height}px${b.height?'':';opacity:0'}"></div><span class="x-label">${b.label}</span></div>`).join('')}</div><p class="trend-caption">本周训练量 <b style="color:var(--text)">${kg(s.wk.reduce((n,w)=>n+workoutVolume(w),0))}</b> · 继续保持节奏。</p></div>
 <div class="card"><div class="card-head"><h2 class="card-title">最近训练</h2><button class="tiny-link" onclick="nav('history')">查看全部 →</button></div><div class="recent-list">${state.history.slice(0,3).map(w=>`<div class="recent" onclick="openWorkoutDetail('${w.id}')"><div class="date-box"><strong>${new Date(w.date).getDate()}</strong>${new Intl.DateTimeFormat('zh-CN',{month:'short'}).format(new Date(w.date))}</div><div><div class="recent-name">${w.name}</div><div class="recent-meta">${w.exercises.length} 个动作 · ${setCount(w)} 组</div></div><div class="volume">${kg(workoutVolume(w))}</div></div>`).join('')}</div></div></div>
 <div class="card max-card"><div class="card-head"><h2 class="card-title">动作最大重量</h2><span class="eyebrow">${maxes.length} 个动作</span></div>${maxes.length?`<div class="max-list">${maxes.map((m,i)=>`<div class="max-item"><span class="max-rank">${i+1}</span><span class="max-name">${m.name}</span><span class="max-value">${kgText(m.kg)}</span></div>`).join('')}</div>`:`<div class="empty"><strong>还没有重量记录</strong>完成一次训练后，这里会按动作显示你的最大重量。</div>`}</div>`}
function renderLibrary(){const muscles=['全部','胸部','背部','肩部','腿部','二头肌','三头肌','核心'];let list=state.exercises.filter(e=>(currentFilter==='全部'||e.muscle===currentFilter)&&(!window.librarySearch||e.name.includes(window.librarySearch)||e.equipment.includes(window.librarySearch)));$('#library').innerHTML=`<div class="header-row"><div><div class="eyebrow">Exercise Library</div><h1 class="page-title">动作库</h1><p class="sub">创建自己的动作清单，选择后可快速记录。</p></div><button class="primary-btn" onclick="openExerciseForm()">＋ 新建动作</button></div><div class="toolbar"><input class="search" value="${window.librarySearch||''}" oninput="window.librarySearch=this.value;renderLibrary()" placeholder="搜索动作、器械…" />${muscles.map(m=>`<button class="filter ${m===currentFilter?'active':''}" onclick="currentFilter='${m}';renderLibrary()">${m}</button>`).join('')}</div><div class="exercise-grid">${list.length?list.map(e=>`<article class="exercise-card" onclick="openExerciseDetail('${e.id}')"><div class="exercise-media">${e.media?`<span class="figure">${e.icon}</span>`:'<span class="no-media">暂无动作预览</span>'}</div><div class="exercise-info"><h3>${e.name}</h3><div class="tags"><span class="tag green">${e.muscle}</span><span class="tag">${e.equipment}</span></div></div></article>`).join(''):`<div class="empty">⌕<strong>没有找到匹配的动作</strong>换个关键词或新建一个动作吧。</div>`}</div>`}
function freshDraft(){return {id:uid(),date:iso(today),name:'今日训练',exercises:[]}}
function ensureDraft(){if(!state.draft)state.draft=freshDraft();return state.draft}
function findExercise(id){return state.exercises.find(e=>e.id===id)}
function renderWorkout(){let d=ensureDraft();$('#workout').innerHTML=`<div class="header-row"><div><div class="eyebrow">Continuous entry</div><h1 class="page-title">记录训练</h1><p class="sub">持续录入模式 · 不用切换页面。</p></div></div><div class="workout-top"><div><b>${d.name}</b><span class="autosave">　● 已自动保存为本地草稿</span></div><button class="secondary-btn" onclick="renameWorkout()">编辑名称</button></div><div class="workout-stack">${d.exercises.length?d.exercises.map((e,ei)=>workoutExercise(e,ei)).join(''):`<div class="card empty">＋<strong>从动作库添加第一个动作</strong>每一组都需要重量与次数；RPE 可选。</div>`}</div><div style="margin-top:14px"><button class="secondary-btn" onclick="openAddExercise()">＋ 添加动作</button></div><div class="workout-footer"><button class="secondary-btn" onclick="discardDraft()">清除草稿</button><button class="primary-btn" onclick="saveWorkout()">保存本次训练</button></div>`}
function workoutExercise(e,ei){let ex=findExercise(e.exerciseId)||{previous:'暂无历史记录'};return `<article class="workout-exercise"><div class="workout-exercise-head"><span class="exercise-number">${ei+1}</span><div><div class="workout-exercise-title">${e.name}</div></div><span class="previous">上次：${ex.previous||'暂无历史记录'}</span><button class="icon-btn remove-exercise" onclick="removeExercise(${ei})">×</button></div><div class="previous-line">上次训练参考：<b>${ex.previous||'暂无历史记录'}</b></div><div class="set-header"><span>组</span><span>重量 *</span><span>次数 *</span><span>RPE (选填)</span><span></span></div>${e.sets.map((s,si)=>`<div class="set-row"><span class="set-pill">${si+1}</span><div class="weight-cell"><input class="set-input" type="number" min="0" value="${s.weight}" oninput="updateSet(${ei},${si},'weight',this.value)" /><button class="unit-chip" title="点击切换 kg / lb" onclick="toggleSetUnit(${ei},${si})">${setUnit(s)}</button></div><input class="set-input" type="number" min="1" value="${s.reps}" oninput="updateSet(${ei},${si},'reps',this.value)" /><input class="set-input" type="number" min="1" max="10" placeholder="—" value="${s.rpe||''}" oninput="updateSet(${ei},${si},'rpe',this.value)" /><button class="icon-btn remove-exercise" onclick="deleteSet(${ei},${si})">×</button></div>`).join('')}<div class="set-actions"><button class="tiny-link" onclick="addSet(${ei})">＋ 添加一组（继承上组重量与单位）</button><span class="eyebrow">${kg(vol(e.sets))}</span></div></article>`}
function openModal(html){const m=$('#modal');m.innerHTML=html;m.showModal()};function closeModal(){$('#modal').close()}
function openAddExercise(){let d=ensureDraft(), chosen=new Set(d.exercises.map(e=>e.exerciseId));openModal(`<div class="modal-content"><div class="modal-head"><div><h2 class="modal-title">添加动作</h2><p class="sub">选中动作后，直接继续录入组数。</p></div><button class="icon-btn close" onclick="closeModal()">×</button></div><div class="exercise-grid">${state.exercises.length?state.exercises.map(e=>`<article class="exercise-card" onclick="addExercise('${e.id}')"><div class="exercise-media"><span class="figure">${e.icon}</span></div><div class="exercise-info"><h3>${chosen.has(e.id)?'✓ ':''}${e.name}</h3><div class="tags"><span class="tag green">${e.muscle}</span></div></div></article>`).join(''):`<div class="empty"><strong>动作库是空的</strong>先去动作库新建一个动作吧。</div>`}</div></div>`) }
function addExercise(id){let d=ensureDraft(),ex=findExercise(id);if(d.exercises.some(x=>x.exerciseId===id)){closeModal();notify('该动作已经在本次训练中')}else{d.exercises.push({exerciseId:id,name:ex.name,sets:[{weight:0,reps:12,rpe:'',unit:'kg'}]});save();closeModal();renderWorkout();notify(`已添加 ${ex.name}`)}}
function updateSet(e,s,k,v){state.draft.exercises[e].sets[s][k]=v===''?'':+v;save()}
function toggleSetUnit(e,s){let set=state.draft.exercises[e].sets[s];set.unit=setUnit(set)==='lb'?'kg':'lb';save();renderWorkout()}
function addSet(e){let sets=state.draft.exercises[e].sets,prev=sets.at(-1)||{weight:0,reps:12,rpe:'',unit:'kg'};sets.push({weight:prev.weight,reps:prev.reps,rpe:'',unit:setUnit(prev)});save();renderWorkout()}
function deleteSet(e,s){let sets=state.draft.exercises[e].sets;if(sets.length===1)return notify('每个动作至少保留一组');sets.splice(s,1);save();renderWorkout()}
function removeExercise(i){state.draft.exercises.splice(i,1);save();renderWorkout();notify('已移除动作')}
function renameWorkout(){let d=ensureDraft();openModal(`<div class="modal-content"><div class="modal-head"><h2 class="modal-title">训练名称</h2><button class="icon-btn close" onclick="closeModal()">×</button></div><label class="field-label">名称<input id="workout-name" value="${d.name}" style="border:1px solid #30434c;background:#0c151c;color:white;border-radius:7px;padding:10px;font:13px Manrope"></label><div class="modal-actions"><button class="primary-btn" onclick="state.draft.name=$('#workout-name').value||'今日训练';save();closeModal();renderWorkout()">确定</button></div></div>`) }
function discardDraft(){state.draft=freshDraft();save();renderWorkout();notify('已建立新的空白草稿')}
function saveWorkout(){let d=ensureDraft();if(!d.exercises.length)return notify('请先添加至少一个动作');for(const e of d.exercises)for(const s of e.sets){if(s.weight===''||s.reps===''||+s.reps<1)return notify('请补全每组的重量和次数')}state.history.unshift({...d,id:uid()});state.draft=freshDraft();save();renderWorkout();notify('训练已保存到本地历史')}
function renderHistory(){let list=state.history.filter(w=>{let age=(+today-+new Date(w.date))/86400000;return historyFilter==='全部'||(historyFilter==='7天'&&age<=7)||(historyFilter==='30天'&&age<=30)});let s=stats();$('#history').innerHTML=`<div class="header-row"><div><div class="eyebrow">Workout History</div><h1 class="page-title">训练历史</h1><p class="sub">每次训练的动作与组数都在这里。</p></div></div><div class="history-summary">${[['累计训练',s.all.length+' 次'],['本月训练',state.history.filter(w=>new Date(w.date).getMonth()===today.getMonth()).length+' 次'],['累计组数',s.sets+' 组'],['累计训练量',kg(s.volume)]].map(x=>`<div class="metric"><div class="metric-label">${x[0]}</div><div class="metric-value">${x[1]}</div></div>`).join('')}</div><div class="toolbar"><button class="filter ${historyFilter==='全部'?'active':''}" onclick="historyFilter='全部';renderHistory()">全部</button><button class="filter ${historyFilter==='7天'?'active':''}" onclick="historyFilter='7天';renderHistory()">近 7 天</button><button class="filter ${historyFilter==='30天'?'active':''}" onclick="historyFilter='30天';renderHistory()">近 30 天</button><input class="search" type="date" style="max-width:190px" onchange="filterCustom(this.value)" /></div><div class="history-list">${list.length?list.map(w=>`<article class="history-card" onclick="openWorkoutDetail('${w.id}')"><div class="history-date"><strong>${new Date(w.date).getDate()}</strong>${new Intl.DateTimeFormat('zh-CN',{month:'short'}).format(new Date(w.date))}</div><div><div class="history-name">${w.name}</div><div class="history-meta">${w.exercises.map(e=>e.name).join(' · ')}</div></div><div class="history-volume">${kg(workoutVolume(w))}<small>${setCount(w)} 组 · 查看详情 →</small></div></article>`).join(''):`<div class="card empty"><strong>这个时间范围还没有训练记录</strong></div>`}</div>`}
function filterCustom(date){if(!date)return;historyFilter='自定义';const w=state.history.filter(x=>x.date===date);$('#history .history-list').innerHTML=w.length?w.map(x=>`<article class="history-card" onclick="openWorkoutDetail('${x.id}')"><div class="history-date"><strong>${new Date(x.date).getDate()}</strong>${new Intl.DateTimeFormat('zh-CN',{month:'short'}).format(new Date(x.date))}</div><div><div class="history-name">${x.name}</div><div class="history-meta">${x.exercises.map(e=>e.name).join(' · ')}</div></div><div class="history-volume">${kg(workoutVolume(x))}<small>${setCount(x)} 组 · 查看详情 →</small></div></article>`).join(''):'<div class="card empty"><strong>所选日期没有训练记录</strong></div>'}
function openWorkoutDetail(id){let w=state.history.find(x=>x.id===id);openModal(`<div class="modal-content"><div class="modal-head"><div><div class="eyebrow">${fmtDate(w.date)}</div><h2 class="modal-title">${w.name}</h2><p class="sub">${w.exercises.length} 个动作 · ${setCount(w)} 组 · ${kg(workoutVolume(w))}</p></div><div><button class="icon-btn" onclick="editHistory('${w.id}')">编辑</button> <button class="icon-btn remove-exercise" onclick="deleteHistory('${w.id}')">删除</button> <button class="icon-btn close" onclick="closeModal()">×</button></div></div>${w.exercises.map(e=>`<div style="margin-top:18px"><b>${e.name}</b><table class="detail-sets"><thead><tr><th>组</th><th>重量</th><th>次数</th><th>RPE</th></tr></thead><tbody>${e.sets.map((s,i)=>`<tr><td>${i+1}</td><td>${s.weight||'—'} ${setUnit(s)}${setUnit(s)==='lb'?` <small style="color:var(--muted)">≈ ${kgText(setKg(s))}</small>`:''}</td><td>${s.reps}</td><td>${s.rpe||'—'}</td></tr>`).join('')}</tbody></table></div>`).join('')}</div>`) }
function editHistory(id){let w=state.history.find(x=>x.id===id);state.draft=JSON.parse(JSON.stringify(w));closeModal();nav('workout');notify('已复制到训练草稿，可继续编辑')}
function deleteHistory(id){if(confirm('删除这条本地训练记录？')){state.history=state.history.filter(x=>x.id!==id);save();closeModal();renderHistory();notify('训练记录已删除')}}
function openExerciseDetail(id){let e=findExercise(id);openModal(`<div class="modal-content"><div class="modal-head"><div><div class="exercise-media" style="height:155px;border-radius:9px;margin-bottom:15px"><span class="figure">${e.icon}</span></div><h2 class="modal-title">${e.name}</h2><div class="tags" style="margin-top:8px"><span class="tag green">${e.muscle}</span><span class="tag">${e.equipment}</span>${e.isDefault?'<span class="tag">内置动作</span>':''}</div></div><button class="icon-btn close" onclick="closeModal()">×</button></div><p class="sub">${e.previous?'最近一次：'+e.previous:'还没有记录。'} ${e.media?'该卡片使用内置演示预览图。':'尚未添加媒体预览。'}</p><div class="modal-actions">${e.isDefault?'':`<button class="secondary-btn" onclick="openExerciseForm('${e.id}')">编辑</button>`}<button class="secondary-btn" style="color:#ff9d9d" onclick="deleteExercise('${e.id}')">删除动作</button><button class="primary-btn" onclick="closeModal();nav('workout');addExercise('${e.id}')">记录这个动作</button></div></div>`) }
function openExerciseForm(id){let e=id?findExercise(id):{name:'',muscle:'胸部',equipment:'哑铃',media:false,icon:'🏋️'};openModal(`<div class="modal-content"><div class="modal-head"><div><h2 class="modal-title">${id?'编辑':'新建'}动作</h2><p class="sub">媒体预览为演示占位，原型不上传文件。</p></div><button class="icon-btn close" onclick="closeModal()">×</button></div><div class="form-grid"><label>动作名称<input id="ex-name" value="${e.name}" placeholder="例如：上斜哑铃卧推"></label><label>目标肌群<select id="ex-muscle">${['胸部','背部','肩部','腿部','二头肌','三头肌','核心'].map(x=>`<option ${x===e.muscle?'selected':''}>${x}</option>`).join('')}</select></label><label>器械<select id="ex-equip">${['杠铃','哑铃','器械','自重','壶铃'].map(x=>`<option ${x===e.equipment?'selected':''}>${x}</option>`).join('')}</select></label><label>预览状态<select id="ex-media"><option value="true" ${e.media?'selected':''}>内置演示预览</option><option value="false" ${!e.media?'selected':''}>暂无媒体（占位）</option></select></label></div><div class="modal-actions">${id?`<button class="secondary-btn" style="color:#ff9d9d" onclick="deleteExercise('${id}')">删除动作</button>`:''}<button class="primary-btn" onclick="submitExercise('${id||''}')">保存动作</button></div></div>`) }
function submitExercise(id){let name=$('#ex-name').value.trim();if(!name)return notify('请输入动作名称');let obj={id:id||uid(),name,muscle:$('#ex-muscle').value,equipment:$('#ex-equip').value,media:$('#ex-media').value==='true',icon:'🏋️',previous:'',isDefault:false};if(id)Object.assign(findExercise(id),obj);else state.exercises.push(obj);save();closeModal();renderLibrary();notify('动作已保存')}
function deleteExercise(id){if(!confirm('删除这个动作？既有训练历史不会被删除。'))return;state.exercises=state.exercises.filter(x=>x.id!==id);if(defaultExerciseIds.has(id)){hiddenDefaults.add(id);localStorage.setItem(hiddenDefaultsKey,JSON.stringify([...hiddenDefaults]))}save();closeModal();renderLibrary();notify('动作已删除')}
document.addEventListener('click',e=>{let b=e.target.closest('[data-view]');if(b)nav(b.dataset.view)});
function setConnectionStatus(mode, text) {
  const badge = $('#connection-status');
  if (!badge) return;
  badge.className = `local-badge ${mode || ''}`;
  badge.textContent = text;
}
async function openAccount() {
  const remote = window.FitLogRemote;
  if (!remote) return;
  try {
    const account = await remote.getAccount();
    if (account.mode !== 'remote') {
      openModal(`<div class="modal-content"><div class="modal-head"><div><h2 class="modal-title">账户</h2><p class="sub">请先配置并连接 Supabase，才能启用邮箱登录。</p></div><button class="icon-btn close" onclick="closeModal()">×</button></div></div>`);
      return;
    }
    if (!account.isAnonymous) {
      openModal(`<div class="modal-content"><div class="modal-head"><div><div class="eyebrow">已登录</div><h2 class="modal-title">${account.email || '已绑定邮箱'}</h2><p class="sub">你的训练记录会按此账户同步。</p></div><button class="icon-btn close" onclick="closeModal()">×</button></div></div>`);
      return;
    }
    openModal(`<div class="modal-content"><div class="modal-head"><div><div class="eyebrow">当前为匿名账户</div><h2 class="modal-title">用邮箱保护训练数据</h2><p class="sub">绑定后，当前训练数据会保留；以后可在其他设备通过邮箱链接登录。</p></div><button class="icon-btn close" onclick="closeModal()">×</button></div><label class="field-label">邮箱地址<input id="account-email" type="email" placeholder="name@example.com" style="border:1px solid #30434c;background:#0c151c;color:white;border-radius:7px;padding:10px;font:13px Manrope"></label><div class="modal-actions"><button class="secondary-btn" onclick="openEmailLogin()">登录已有账户</button><button class="primary-btn" onclick="bindEmail()">绑定邮箱</button></div></div>`);
  } catch (error) { notify(`账户读取失败：${error.message || error}`); }
}
async function bindEmail() {
  const email = $('#account-email')?.value.trim();
  if (!email) return notify('请输入邮箱地址');
  try {
    await window.FitLogRemote.linkEmail(email);
    closeModal();
    notify('验证邮件已发送；打开邮件中的链接即可完成绑定');
  } catch (error) { notify(`发送失败：${error.message || error}`); }
}
function openEmailLogin() {
  openModal(`<div class="modal-content"><div class="modal-head"><div><h2 class="modal-title">登录已有账户</h2><p class="sub">会向邮箱发送一次性登录链接。当前匿名账户的数据不会自动合并。</p></div><button class="icon-btn close" onclick="closeModal()">×</button></div><label class="field-label">邮箱地址<input id="login-email" type="email" placeholder="name@example.com" style="border:1px solid #30434c;background:#0c151c;color:white;border-radius:7px;padding:10px;font:13px Manrope"></label><div class="modal-actions"><button class="primary-btn" onclick="sendEmailLogin()">发送登录链接</button></div></div>`);
}
async function sendEmailLogin() {
  const email = $('#login-email')?.value.trim();
  if (!email) return notify('请输入邮箱地址');
  try {
    await window.FitLogRemote.sendLoginLink(email);
    closeModal();
    notify('登录链接已发送，请在邮箱中打开');
  } catch (error) { notify(`发送失败：${error.message || error}`); }
}
(async function boot(){
  try {
    const remote = await window.FitLogRemote?.start();
    if (remote?.mode === 'remote') {
      window.FitLogRemote.onSync(({ status, error }) => {
        if (status === 'syncing') setConnectionStatus('remote', '◌ 正在同步到 Supabase…');
        if (status === 'synced') setConnectionStatus('remote', '● 已同步 Supabase');
        if (status === 'error') {
          console.warn('Supabase 同步失败：', error);
          setConnectionStatus('error', 'Supabase 同步失败（查看控制台）');
        }
      });
      // 只有浏览器里存在用户自己的数据时才迁移；默认动作与空统计不算，避免匿名访客一进来就写库。
      const hasLocalContent = state.exercises.some(e => !e.isDefault) || state.history.length > 0 || Boolean(state.draft?.exercises?.length);
      if (remote.empty && hasLocalContent) {
        window.FitLogRemote.prepareLocalState(state);
        localStorage.setItem('fitlog-v1-data', JSON.stringify(state));
        window.FitLogRemote.scheduleSync(state);
        notify('已连接 Supabase：正在迁移此浏览器的本地数据');
      } else {
        state = initialState(remote.state || {});
        localStorage.setItem('fitlog-v1-data', JSON.stringify(state));
      }
      setConnectionStatus('remote', '● Supabase 已连接');
    } else {
      setConnectionStatus('', '本地演示数据');
    }
  } catch (error) {
    console.warn('Supabase 不可用，继续使用本地模式。', error);
    setConnectionStatus('error', 'Supabase 未连接（查看控制台）');
  }
  renderDashboard();
})();
