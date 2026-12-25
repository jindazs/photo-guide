const find = selector => document.querySelector(selector)
const reading = find('#reading')

function add(parent, tag, text = '', className = '') {
  const node = document.createElement(tag)
  node.textContent = text
  node.className = className
  parent.append(node)
  return node
}

function photo(parent, {src, alt}, diagram = false) {
  Object.assign(add(parent, 'img'), {
    loading: 'lazy', width: diagram ? 480 : 640, height: diagram ? 160 : 480, alt, src
  })
}

function renderGuide(sections) {
  const chapters = find('#chapters')
  for (const section of sections) {
    const title = add(chapters, 'h2')
    add(title, 'span', section.id)
    title.append(section.title)
    for (const card of section.cards) {
      const box = add(chapters, 'article')
      if (card.title !== section.title) add(box, 'h3', card.title, 'tag')
      if (card.message) add(box, 'p', card.message, 'message')
      if (card.items) {
        const list = add(box, 'ul')
        for (const item of card.items) add(list, 'li', item)
      }
      for (const text of card.text ?? []) add(box, 'p', text)
      for (const {icon, issue, answer} of card.trouble ?? []) {
        const row = add(box, 'div', '', 'issue')
        add(row, 'span', icon)
        const content = add(row, 'div')
        add(content, 'strong', issue)
        add(content, 'div', answer)
      }
      if (card.detail) {
        const detail = add(box, 'details')
        add(detail, 'summary', card.detail.summary)
        add(detail, 'p', card.detail.text)
      }
      if (card.diagram) {
        const figure = add(box, 'figure')
        photo(figure, card.diagram, true)
        const labels = add(figure, 'figcaption', '', 'pair')
        for (const label of card.diagram.labels) add(labels, 'span', label)
      }
      for (const pair of card.pairs ?? []) {
        const grid = add(box, 'div', '', 'pair photos')
        for (const item of pair) {
          const figure = add(grid, 'figure')
          photo(figure, item)
          add(figure, 'figcaption', item.label)
        }
      }
    }
  }
  measure()
}

function checklist(items) {
  const key = 'photo-guide.checked'
  let saved = []
  try {
    const data = JSON.parse(localStorage.getItem(key))
    if (Array.isArray(data)) saved = data
  } catch {}
  const inputs = items.map(item => {
    const label = add(find('#tasks'), 'label')
    const input = add(label, 'input')
    Object.assign(input, {type: 'checkbox', value: item, checked: saved.includes(item)})
    label.append(item)
    return input
  })
  function update() {
    const checked = inputs.filter(i => i.checked).map(i => i.value)
    const done = checked.length === items.length
    find('#status').textContent = checked.length + ' / ' + items.length + (done ? '　準備完了！' : '　確認済み')
    Object.assign(find('#count'), {max: items.length, value: checked.length})
    find('#reset').disabled = !checked.length
    try { localStorage.setItem(key, JSON.stringify(checked)) } catch {}
  }
  find('#tasks').onchange = update
  find('#reset').onclick = () => {
    if (!confirm('すべてのチェックを外しますか？')) return
    inputs.forEach(input => { input.checked = false })
    update()
  }
  update()
}

function measure() {
  if (!reading.hidden) reading.value = scrollY / Math.max(1, document.documentElement.scrollHeight - innerHeight)
}

function route() {
  const name = ['#guide', '#checklist'].includes(location.hash) ? location.hash.slice(1) : 'home'
  for (const section of document.querySelectorAll('[data-route]')) section.hidden = section.dataset.route !== name
  for (const link of document.querySelectorAll('nav a')) {
    if (link.hash === '#' + name) link.setAttribute('aria-current', 'page')
    else link.removeAttribute('aria-current')
  }
  reading.hidden = name !== 'guide'
  document.title = name === 'home' ? '保護者のための撮影ガイド' : find('section:not([hidden]) h1').textContent
  scrollTo(0, 0)
  measure()
}

addEventListener('hashchange', route)
addEventListener('scroll', measure)
new ResizeObserver(measure).observe(document.body)
route()
for (const [file, render] of [['guide', renderGuide], ['checklist', checklist]]) {
  fetch('content/' + file + '.json').then(response => response.json()).then(render)
    .catch(() => { find('#error').hidden = false })
}
if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js')
