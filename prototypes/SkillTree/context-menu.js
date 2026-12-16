// Keep native browser menus outside nodes, especially inside text fields.
{
  const popup = $('nodeMenu')
  const core = $('coreTree')
  let items = []
  let card = null
  let target = null

  function closeMenu(refocus = false) {
    if (popup.hidden) return
    popup.hidden = true
    target = null
    viewport.classList.remove('menuOpen')
    if (refocus) (card || viewport.querySelector('.current .node'))?.focus({preventScroll:true})
    card?.removeAttribute('data-menu-open')
    card = null
  }

  function openMenu(point, clientY, keyboard = false) {
    if (NodeSelection.active) return
    menu(false)
    target = point.dataset.id
    if (target !== selected) select(target, true)
    const node = viewport.querySelector('.current .node')
    const isRoot=maps[mapId].root===target
    for (const button of $('skillCommands').querySelectorAll('[data-command]')) {
      button.hidden=isRoot && !['edit','after'].includes(button.dataset.command)
    }
    $('skillCommands').querySelector('[role=separator]').hidden=isRoot
    $('skillCommands').querySelector('[data-command=level] span').textContent=byId(target).branch?'进入子树':'新建下一层'
    viewport.classList.add('menuOpen')
    place(node,byId(target).name,clientY,keyboard)
  }

  function place(anchor,title,clientY,keyboard) {
    const rect = anchor.getBoundingClientRect()
    $('nodeMenuTitle').textContent = title
    $('skillCommands').hidden=!!card
    $('coreCommands').hidden=!card
    popup.classList.toggle('coreMenu',!!card)
    items=[...(card?$('coreCommands'):$('skillCommands')).querySelectorAll('[role="menuitem"]:not([hidden])')]
    popup.hidden = false
    // Anchor beside the node, flipping left or up near the edge of the window.
    const gap = 25, margin = 8
    const x = rect.right + gap + popup.offsetWidth <= innerWidth - margin
      ? rect.right + gap : rect.left - gap - popup.offsetWidth
    const y = clientY || rect.top + rect.height/2
    popup.style.left = Math.max(margin, Math.min(x,innerWidth-popup.offsetWidth-margin)) + 'px'
    popup.style.top = Math.max(margin, Math.min(y - 20, innerHeight-popup.offsetHeight-margin)) + 'px'
    if (keyboard) items[0].focus({preventScroll:true})
    else popup.focus({preventScroll:true})
  }

  function openCard(anchor,clientY,keyboard=false) {
    closeMenu()
    card=anchor
    card.setAttribute('data-menu-open','')
    const id=card.dataset.preview
    const actions=id ? [
      ['subtree','layers','新建下一层','以本层技能为根节点'],
      ['skill','plus','在本层添加技能','在当前画布放一个新节点'],
      ['open','right','进入此层'],
      ['editTree','pen','编辑树信息']
    ] : [['module','plus','添加模块','在核心树下创建一个新模块']]
    $('coreCommands').innerHTML=actions.map(([key,glyph,label,hint])=>
      `<button role="menuitem" tabindex="-1" data-command="${key}">${icon(glyph,17)}<span>${label}${hint?`<small>${hint}</small>`:''}</span></button>`
    ).join('')
    place(card,id?maps[id].name:'核心树',clientY,keyboard)
  }
  function cardFor(element) {
    return element.closest('.coreModule')?.querySelector('[data-preview]') ||
      element.closest('.coreRoot')?.querySelector('#addModule')
  }
  function cardContext(event) {
    const anchor=cardFor(event.target)
    if (!anchor) return
    event.preventDefault()
    if (anchor!==card) openCard(anchor,event.clientY)
  }
  core.addEventListener('contextmenu',cardContext)
  core.addEventListener('pointerdown',event=>{
    if (event.button===2 || (macCanvas && event.button===0 && event.ctrlKey)) cardContext(event)
  })
  core.addEventListener('click',event=>{
    if (event.ctrlKey && card) {
      event.preventDefault()
      event.stopImmediatePropagation()
    } else if (event.target.closest('.coreMore')) {
      openCard(cardFor(event.target),event.clientY,event.detail===0)
    }
  },true)

  viewport.addEventListener('click', event => {
    if (event.ctrlKey && !popup.hidden && event.target.closest('.point')) {
      event.preventDefault()
      event.stopImmediatePropagation()
    }
  }, true)
  viewport.addEventListener('click', event => {
    const more = event.target.closest('[data-action="more"]')
    if (more) openMenu(more.closest('.point'), event.clientY, event.detail === 0)
  })

  function nodeContext(event) {
    const point = event.target.closest('.point')
    if (!point || event.target.closest('input,textarea')) return
    event.preventDefault()
    if (gesture?.active) return
    finish(null, true)
    if (target !== point.dataset.id) openMenu(point, event.clientY)
  }
  viewport.addEventListener('contextmenu', nodeContext)
  viewport.addEventListener('pointerdown', event => {
    if (event.button === 2 || (macCanvas && event.button === 0 && event.ctrlKey)) nodeContext(event)
  })

  popup.addEventListener('click', event => {
    const command = event.target.closest('[data-command]')?.dataset.command
    if (card && command) {
      const parent=card.dataset.preview
      closeMenu(true)
      if (command==='module') return editTree()
      if (command==='subtree') return CoreTree.createLevel(parent)
      if (command==='editTree') return editTree(parent)
      switchMap(parent)
      if (command==='skill') quickAdd()
      return
    }
    if (!command || !target) return
    const id = target
    closeMenu(true)
    if (command === 'edit') editNode(id)
    else if (command === 'level') Branches.openLevel(id)
    else if (command === 'child') Branches.add(id)
    else if (command === 'delete') deleteNode(id)
    else if (command === 'copy') {
      const {x,y} = points[id]
      quickAdd(id,'copy',{x:x+170,y})
    } else quickAdd(id, command)
  })

  document.addEventListener('keydown', event => {
    if (popup.hidden) {
      if (event.key !== 'ContextMenu' && !(event.shiftKey && event.key === 'F10')) return
      const anchor=cardFor(event.target)
      if (anchor) {
        event.preventDefault()
        return openCard(anchor,null,true)
      }
      const point = event.target.closest('.point')
      if (!point || event.target.matches('input,textarea') || gesture) return
      event.preventDefault()
      openMenu(point, null, true)
      return
    }
    event.stopPropagation()
    if (event.metaKey || event.ctrlKey || event.altKey) return closeMenu()
    if (event.key === 'Tab') return closeMenu(true)
    event.preventDefault()
    const index = items.indexOf(document.activeElement)
    switch (event.key) {
      case 'Escape': closeMenu(true); break
      case 'ArrowDown': items[(index+1)%items.length].focus(); break
      case 'ArrowUp': items[index<=0 ? items.length-1 : index-1].focus(); break
      case 'Home': items[0].focus(); break
      case 'End': items[items.length-1].focus(); break
      case 'Enter':
      case ' ': items[index]?.click(); break
    }
  }, true)

  document.addEventListener('pointerdown', event => {
    if (!popup.contains(event.target)) closeMenu()
  }, true)
  popup.addEventListener('contextmenu', event => event.preventDefault())
  window.addEventListener('resize', () => closeMenu())
  window.addEventListener('blur', () => closeMenu())
  document.addEventListener('scroll', event => {
    if (!popup.contains(event.target)) closeMenu()
  }, true)
}
