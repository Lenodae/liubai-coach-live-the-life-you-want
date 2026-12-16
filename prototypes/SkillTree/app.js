const $ = id => document.getElementById(id)
const byId = id => skills.find(s => s.id === id)
const states = {locked:'未解锁', ready:'待学习', active:'学习中', done:'已掌握'}
const stateIcons = {locked:'lock', ready:'play', active:'clock', done:'tick'}
const key = 'warm-coach.tech-tree.library.v2'
const statusOf = id => SkillTree.status(byId(id), progress)
const minutes = n => n < 60 ? n+' 分钟' : Math.floor(n/60)+' 小时' + (n%60 ? ' '+n%60+' 分' : '')
function day(offset=0) {
  const d = new Date()
  d.setDate(d.getDate()+offset)
  return [d.getFullYear(),d.getMonth()+1,d.getDate()].map(v=>String(v).padStart(2,'0')).join('-')
}
function escapeText(value) {
  const el = document.createElement('span')
  el.textContent = value
  return el.innerHTML.replaceAll('"','&quot;')
}
let startInCore=false
function loadLibrary() {
  let previous
  try {
    const stored = JSON.parse(localStorage.getItem(key))
    if (stored?.maps && stored.skills && stored.progress) return stored
    previous = JSON.parse(localStorage.getItem('warm-coach.tech-tree.demo.v1'))
  } catch {}
  const progress = previous?.entries && previous.mastered ? previous : demo(day(),day(-1))
  startInCore=true
  return {maps:exampleMaps, skills:exampleSkills, progress, mapId:'talk', selected:'chart'}
}
let db = loadLibrary()
Library.mergeDescriptions(db.skills)
Library.restoreRoots(db)
let {maps, skills, progress} = db
// Opening preferences are independent of the last edit and its undo history.
const startKey=key+'.start'
let startTree=null
try {
  startTree=localStorage.getItem(startKey)
  if (startTree && startTree!=='core' && !Object.hasOwn(maps,startTree)) {
    startTree='core'
    localStorage.setItem(startKey,startTree)
  }
} catch {}
if (startTree) {
  startInCore=startTree==='core'
  if (!startInCore && startTree!==db.mapId) {
    db.mapId=startTree
    db.selected=maps[startTree].start
  }
}
let {mapId, selected} = db
let zoom = 1, dx = 0, dy = 0, toastTimer
const viewport = $('viewport'), dialog = $('dialog'), panel = $('details')
function notify(text) {
  clearTimeout(toastTimer)
  $('toast').textContent = text
  $('toast').hidden = false
  toastTimer = setTimeout(()=> $('toast').hidden=true, 3200)
}
function startButton(id) {
  const active=startTree===id
  const label=active?'已设为默认 · 点击取消':'每次打开时直接进入此树'
  return `<button class="startTree inline" data-start-tree="${id}" aria-pressed="${active}" title="${label}">
    ${icon(active?'check':'pin',14)}${active?'默认打开':'设为默认打开'}</button>`
}
function toggleStart(id) {
  const next=id===startTree?null:id
  try {
    if (next) localStorage.setItem(startKey,next)
    else localStorage.removeItem(startKey)
  } catch {
    return notify('浏览器未能保存默认打开设置')
  }
  startTree=next
  for (const button of document.querySelectorAll('[data-start-tree]')) {
    button.outerHTML=startButton(button.dataset.startTree)
  }
  notify(next?'下次直接打开「'+(id==='core'?'核心树':maps[id].name)+'」':'已取消默认打开')
}
// Keep a single undo history across edits, including deleted practice records.
const revisions = []
let snapshot = structuredClone(db)
function remember(view=null) {
  revisions.push({data:snapshot,view})
  if (revisions.length > 30) revisions.shift()
}
function save(text, record=true, refresh=true) {
  db.mapId = mapId
  db.selected = selected
  if (record) remember()
  snapshot = structuredClone(db)
  $('undo').disabled = revisions.length === 0
  try { localStorage.setItem(key, JSON.stringify(db)) }
  catch { text += '（仅本次页面有效）' }
  if (refresh) render()
  if (text) notify(text)
}
function undo() {
  if (!revisions.length || dialog.open) return
  const {data,view}=revisions.pop()
  db = data
  if (view) ({zoom,dx,dy}=view)
  ;({maps, skills, progress, mapId, selected} = db)
  save('已撤销', false)
  if (!view) reveal()
}
$('undo').onclick = undo
function relationship(skill, compact=false) {
  const state = statusOf(skill.id)
  const glyph = stateIcons[state]
  return `<button data-select="${skill.id}" class="${state} ${compact?'':'row'}">
     <span class="type">${icon(glyph,compact?15:17)}</span>${escapeText(skill.name)}
     ${compact?'':icon('right',15)}</button>`
}
function learningStatus(state,remaining) {
  return `<section class="learningStatus" aria-label="学习状态">
    <ol>${Object.entries(states).map(([key,label])=>{
      return `<li class="${key}" ${key===state?'aria-current="step"':''}>
        <button type="button" data-status="${key}" aria-pressed="${key===state}">
          <span>${icon(stateIcons[key],15)}</span>${label}
        </button></li>`
    }).join('')}
    </ol>
    <small>点击图标或文字切换状态，保留练习记录</small>
    ${state==='locked' && remaining?`<div class="unlockChoice"><small>可直接选「已掌握」</small>
      <button id="unlock">${icon('unlock',16)}直接解锁</button></div>`:''}
  </section>`
}
function renderDetails() {
  panel.hidden = !selected
  if (!selected) {
    panel.replaceChildren()
    return
  }
  const skill = byId(selected), state=statusOf(selected)
  // A missing practice helper must not prevent the tree from being drawn.
  const hasPractice = typeof Practice !== 'undefined'
  const {total, today, history} = hasPractice
    ? Practice.summary(progress.entries,selected,day())
    : {total:0, today:0, history:[]}
  const items = history.filter(entry=>entry.note)
  const isRoot=maps[mapId].root===selected
  const next = SkillTree.next(Library.members(db,mapId),selected)
  const peers=(maps[mapId].peers || []).filter(p=>p.from===selected || p.to===selected)
  const locked = state==='locked'
  const requires=isRoot?[]:skill.requires
  const missing = requires.map(byId).filter(s=>statusOf(s.id)!=='done')
  panel.innerHTML = `
    <div class="line">
      <div class="nodeActions">
        <button class="inline" id="editNode">${icon('pen',16)}编辑节点</button>
        ${isRoot?`<button class="inline" data-map="${maps[mapId].parent}" data-focus="${selected}">${icon('back',16)}返回上层</button>`:
          `<button class="inline danger" id="deleteNode">${icon('trash',16)}删除节点</button>`}
      </div>
      <span class="pill ${state}">${states[state]}</span>
    </div>
    <div class="title"><span class="symbol ${state}">${icon(skill.icon,26)}</span>
      <h1><button id="renameNode" title="点击修改节点名称">${escapeText(skill.name)}</button></h1>
    </div>
    ${learningStatus(state,missing.length)}
    <div class="line"><label for="inlineUsage"><strong>用途说明</strong></label>
      <button class="inline" id="writeUsage">${icon('spark',16)}<span></span></button></div>
    <textarea id="inlineUsage" class="skillDescription" rows="3" maxlength="1100" placeholder="这个技能能用来做什么？"></textarea>
    <small id="usageStatus" role="status" hidden></small>
    ${Branches.controls(skill)}
    ${hasPractice ? '' : '<p role="alert">未能加载练习统计脚本 practice.js。请检查原型文件是否完整。</p>'}
    <div class="tally" ${hasPractice?'':'hidden'}>
      <div><small>预计掌握</small><b>${skill.estimate?minutes(skill.estimate):'未设置'}</b></div>
      <div><small>累计练习</small><b>${minutes(total)}</b></div>
      <div><small>今日投入</small><b>${minutes(today)}</b></div>
    </div>
    <div class="meter" ${hasPractice && skill.estimate?'':'hidden'} title="练习用时占预估时间的比例，掌握情况由你确认"><div style="width:${Math.min(100,total*100/(skill.estimate||1))}%"></div></div>
    <div class="${state==='done'?'':'cta'}">
      <button class="primary" id="start" ${hasPractice?"":"hidden"}>${icon('play',16)}${state==='active'?'继续练习':state==='done'?'再次练习':'开始练习'}</button>
      ${state==='done'?'':`<button class="secondary" id="master">${icon('tick',17)}标记掌握</button>`}
    </div>
    ${requires.length ? `<section class="section"><div class="line"><h3>${selected==='reports'?'组合技能':'前驱技能'}</h3><small>${requires.length-missing.length} / ${requires.length} 已掌握</small></div>
      <div class="chips">${requires.map(id=>relationship(byId(id),true)).join('')}</div></section>`:''}
    ${peers.length ? `<section class="section"><div class="line"><h3>平级关联</h3><small>不影响解锁</small></div>
      ${peers.map(p=>{
        const other=p.from===selected?p.to:p.from
        return `<button class="row peerRow" data-peer="${other}">↔ ${escapeText(byId(other).name)}<small>${escapeText(p.kind || '平级关联')}</small></button>`
      }).join('')}</section>`:''}
    ${next.length ? `<section class="section"><div class="line"><h3>后续技能</h3></div>${next.map(s=>relationship(s)).join('')}</section>`:''}
    ${locked || !hasPractice?'':`<section class="section">
      <div class="line"><h3>练习成果</h3><button class="inline" id="add">${icon('plus',16)}添加成果</button></div>
      <div class="items">${items.map(e=>`<div class="item">${icon(e.icon||'file',18)}<span>${escapeText(e.note)}</span><small>${e.day===day()?'今天':e.day.slice(5)}</small></div>`).join('')||'<p class="sub">还没有成果，练习后记下第一条吧。</p>'}</div>
    </section>`}`
  $('renameNode').onclick = () => inlineName(selected, {inspector:true})
  SkillLab.bindInlineUsage(skill)
  $('editNode').onclick = () => editNode(selected)
  if (!isRoot) $('deleteNode').onclick = () => deleteNode(selected)
  for (const button of panel.querySelectorAll('[data-peer]')) {
    button.onclick=()=>openPeer(selected,button.dataset.peer)
  }
  function chooseStatus(target,event) {
    if (target===state) return
    let message='已切换为「'+states[target]+'」'
    if (target==='done') {
      const opened=SkillTree.master(skills,progress,skill.id)
      if (opened.length) message+=' · 已解锁'+opened.length+'项后续技能'
    } else {
      SkillTree.setStatus(skill,progress,target)
    }
    save(message+' · 可撤销')
    if (event.detail===0) panel.querySelector('[data-status][aria-pressed=true]').focus({preventScroll:true})
  }
  for (const button of panel.querySelectorAll('[data-status]')) {
    button.onclick=event=>chooseStatus(button.dataset.status,event)
  }
  if ($('unlock')) $('unlock').onclick=()=>{
    if (SkillTree.unlock(skill,progress)) save('已解锁「'+skill.name+'」 · 可撤销')
  }
  if (hasPractice) $('start').onclick = () => practice(true)
  if ($('add')) $('add').onclick = () => practice(false)
  if ($('master')) $('master').onclick=event=>chooseStatus('done',event)
}
function render() {
  CoreTree.hide()
  NodeSelection.reset()
  const map = maps[mapId], ids = map ? Library.canvasRows(map).flat() : []
  const name = map?.name || '我的科技树'
  $('choose').innerHTML = '<span>'+escapeText(name)+'</span>'+icon('down',19)
  $('choose').title = name
  Branches.navigation()
  $('count').innerHTML = map ? `<span>本层已掌握 <b>${ids.filter(id=>statusOf(id)==='done').length}</b> / ${ids.length} 个节点</span>${startButton(mapId)}` : ''
  if (map?.why) {
    const description=document.createElement('span')
    description.textContent=map.why
    description.title=map.why
    $('count').append(description)
  }
  $('editTree').hidden = $('deleteTree').hidden = $('newNode').disabled = !map
  $('skillLab').disabled=!ids.length
  $('coach').hidden = !selected || selected===map?.root || selected.startsWith('node-')
  $('canvasHelp').hidden = document.querySelector('.legend').hidden = !ids.length
  $('tools').hidden = !ids.length && !revisions.length
  for (const button of $('tools').children) {
    if (button.id !== 'undo') button.hidden = !ids.length
  }
  $('empty').hidden = !!ids.length
  $('empty').innerHTML = ids.length ? '' : `
    <span class="emptyIcon">${icon('tree',38)}</span>
    <h2>${map?'这棵树还没有节点':'还没有科技树'}</h2>
    <p>${map?'双击空白处新建节点，拖动节点上的 ＋ 连线。':'新建一棵空树，再添加你想练习的节点。'}</p>
    <button class="primary" id="first">${icon('plus')}${map?'新建第一个节点':'新建第一棵树'}</button>`
  if (!ids.length) $('first').onclick=()=>map?quickAdd():editTree()
  renderDetails()
  drawMap()
}
function reveal() {
  const target = document.querySelector('.node[aria-pressed=true]')
  if (!target) return
  const bounds = target.getBoundingClientRect(), area = viewport.getBoundingClientRect()
  if (bounds.top < area.top+100 || bounds.bottom > area.bottom-90 || bounds.left < area.left+35 || bounds.right > area.right-35) {
    dx += area.left + area.width/2 - bounds.left - bounds.width/2
    dy += area.top + area.height/2 - bounds.top - bounds.height/2
    transform()
  }
}
function select(id, keepView=false) {
  const owner = !CoreTree.active && maps[mapId]?.root===id ? mapId :
    Object.keys(maps).find(k=>maps[k].rows.flat().includes(id))
  if (!keepView && (owner!==mapId || !viewport.contains(document.activeElement))) {
    zoom = 1
    dx = dy = 0
  }
  mapId=owner
  selected=id
  snapshot.mapId=mapId
  snapshot.selected=selected
  render()
  if (!keepView) reveal()
  panel.scrollTop=0
}
function switchMap(id,focus=maps[id]?.start ?? null) {
  mapId=id
  selected=focus
  if(snapshot.maps[id]) { snapshot.mapId=id; snapshot.selected=focus }
  render()
  fit()
  panel.scrollTop=0
}
function menu(open) {
  $('menu').hidden=!open
  $('choose').setAttribute('aria-expanded',String(open))
}
$('choose').onclick=()=>menu($('menu').hidden)
Branches.init()
$('home').onclick=CoreTree.show
$('multiSelect').onclick=()=>NodeSelection.active ? NodeSelection.close() : NodeSelection.replace([])
$('skillLab').onclick=()=>NodeSelection.inLab ? NodeSelection.close() : NodeSelection.openLab()
document.addEventListener('click',e=>{
  if (!e.target.closest('#choose,#home')) menu(false)
  const btn=e.target.closest('button')
  if (btn?.dataset.startTree) return toggleStart(btn.dataset.startTree)
  if (btn?.dataset.select) {
    if (viewport.contains(btn) && (NodeSelection.active || addsToSelection(e))) {
      return NodeSelection.toggle(btn.dataset.select)
    }
    if (dialog.open) dialog.close()
    if (e.target.closest('.label')) {
      if (selected !== btn.dataset.select) select(btn.dataset.select, true)
      return inlineName(selected)
    }
    select(btn.dataset.select)
    if (e.detail===0) document.querySelector('.node[aria-pressed=true]').focus()
  }
  if (btn?.dataset.map) {
    if (dialog.open) dialog.close()
    switchMap(btn.dataset.map,btn.dataset.focus)
  }
  if (btn?.hasAttribute('data-core')) CoreTree.show()
})
document.addEventListener('keydown',e=>{
  if(e.key==='Escape' && !dialog.open) {
    menu(false)
  }
})
function modal(title,content) {
  dialog.innerHTML=`<div class="line"><h2 id="dialogTitle">${escapeText(title)}</h2><button id="close" class="square" aria-label="关闭">${icon('close',21)}</button></div>${content}`
  $('close').onclick=()=>dialog.close()
  dialog.showModal()
}
function practice(timed) {
  const skill=byId(selected)
  modal(skill.name,`<form id="practice">
    ${timed?`<p>${escapeText(skill.why)}</p>
      <div class="timer" id="timer">00:00</div>
      <button class="secondary" type="button" id="pause">暂停计时</button>
      <label>练习时长（分钟，可手动填写）
        <input id="duration" type="number" min="1" max="1440" step="1" required value="1"></label>`:''}
    <label>${timed?'练习成果（选填）':'添加练习成果'}
      <textarea id="note" rows="3" maxlength="300" ${timed?'':'required'} placeholder="记下这次做到了什么，或下次从哪里继续"></textarea></label>
    <small>示例进度仅保存在此浏览器。${timed?'不足一分钟按一分钟计。':''}</small>
    <button class="primary" type="submit">${timed?'结束并保存':'保存成果'}</button>
  </form>`)
  if (timed) {
    let start=Date.now(), elapsed=0, manual=false, paused=false
    const tick=()=>{
      const seconds=Math.floor((elapsed+(paused?0:Date.now()-start))/1000)
      $('timer').textContent=[Math.floor(seconds/60),seconds%60].map(n=>String(n).padStart(2,'0')).join(':')
      if(!manual) $('duration').value=Math.max(1,Math.round(seconds/60))
    }
    $('duration').oninput=()=>manual=true
    $('pause').onclick=()=>{
      if(paused) start=Date.now()
      else elapsed+=Date.now()-start
      paused=!paused
      $('pause').textContent=paused?'继续计时':'暂停计时'
      tick()
    }
    const interval=setInterval(tick,250)
    dialog.addEventListener('close',()=>clearInterval(interval),{once:true})
  }
  $('note').oninput=()=>$('note').setCustomValidity('')
  $('practice').onsubmit=e=>{
    e.preventDefault()
    const note=$('note').value.trim()
    if (!note && !timed) {
      $('note').setCustomValidity('请填写成果内容')
      $('note').reportValidity()
      return
    }
    const time=timed?Number($('duration').value):0
    Practice.record(progress.entries,selected,day(),time,note)
    if (timed && statusOf(selected)!=='done') SkillTree.setStatus(skill,progress,'active')
    dialog.close()
    save(time?'已记录 '+minutes(time)+'练习':'已添加成果')
  }
}

$('history').onclick=()=>{
  modal('练习记录',!progress.entries.length ? '<p>还没有练习记录。</p>' : progress.entries.map(e=>`<button class="option" data-select="${e.id}">
    <span>${escapeText(byId(e.id).name)} · ${e.minutes?minutes(e.minutes):'添加成果'}</span>
    <small>${e.day} ${escapeText(e.note)}</small></button>`).join(''))
}
$('reset').onclick=()=>{
  modal('重置示例进度？',`<p>仅重置示例节点的学习状态和练习记录。保留你创建的树、节点和编辑内容。</p><button id="confirm" class="primary">重置示例进度</button>`)
  $('confirm').onclick=()=>{
    const initial=demo(day(),day(-1))
    const custom=id=>id.startsWith('node-')
    if (progress.unlocked) progress.unlocked=progress.unlocked.filter(custom)
    for (const id of Object.keys(progress.manualStates || {})) {
      if (!custom(id)) delete progress.manualStates[id]
    }
    progress.mastered=[...progress.mastered.filter(custom),...initial.mastered.filter(byId)]
    progress.entries=[...progress.entries.filter(e=>custom(e.id)),...initial.entries.filter(e=>byId(e.id))]
    dialog.close()
    if (maps.talk) switchMap('talk')
    save('已重置示例进度')
  }
}
$('coach').onclick=()=>{
  const target = statusOf(selected)==='locked' ?
    maps[mapId].rows.flat().find(id=>statusOf(id)==='active') ||
    maps[mapId].rows.flat().find(id=>statusOf(id)==='ready') : selected
  const skill=byId(target)
  const shared=SkillTree.next(skills,target).length>1
  const ideas=target==='chart'?
    ['不看稿讲一分钟，请听众复述结论，再问他从哪里看出来的。','只写一句话，说明这两组数据的差别。写完就可以收工。']:
    [skill.why,'只练五分钟，记下最容易卡住的一步就可以收工。']
  ideas.push('今天先休息吧。下次从「'+skill.name+'」接着练。')
  modal('教练建议',`<p>今天的精力怎么样？</p>
    <div class="choice">${['充足','一般','很累'].map((n,i)=>`<button class="secondary" data-i="${i}">${n}</button>`).join('')}</div>
    <h3>${escapeText(skill.name)}</h3><p id="idea"></p>
    <div class="section sub">${shared?'这项能力能用在两条分支上，值得优先练。':target===selected?'根据你选中的技能调整今天的练习分量。':'先从当前分支里可以练习的技能开始。'}</div>
    <button class="primary" id="go">查看技能</button>`)
  const buttons=[...dialog.querySelectorAll('[data-i]')]
  function choose(i) {
    buttons.forEach((b,j)=>b.setAttribute('aria-pressed',String(i===j)))
    $('idea').textContent=ideas[i]
    $('go').textContent=i===2?'今天就到这里':'查看技能'
    $('go').onclick=()=>{ dialog.close(); if(i!==2) select(target) }
  }
  buttons.forEach((b,i)=>b.onclick=()=>choose(i))
  choose(1)
}

document.querySelector('.legend').innerHTML=Object.entries(states).map(([key,label])=>
  `<span class="${key}">${label}</span>`).join('')
for(const button of document.querySelectorAll('[data-icon]')) {
  button.insertAdjacentHTML('afterbegin',icon(button.dataset.icon))
}
initCanvas()
render()
if (maps[mapId]?.positions) reveal()
else fit()
if (startInCore) CoreTree.show()
new ResizeObserver(()=>{
  drawLandscape($('landscape'))
  if (!document.querySelector('.quickName')) drawMap()
}).observe(viewport)
