const key = 'warm-coach.tech-tree.library.v2'

function day(offset=0) {
  const d = new Date()
  d.setDate(d.getDate()+offset)
  return [d.getFullYear(),d.getMonth()+1,d.getDate()].map(v=>String(v).padStart(2,'0')).join('-')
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
