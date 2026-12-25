import { readFile, writeFile, mkdir } from 'node:fs/promises'
import { spawnSync } from 'node:child_process'
import { pathToFileURL } from 'node:url'

const live = 'content/guide.json'
const draft = '.knolba-sync/guide.draft.json'
class SyncError extends Error {}

export function convert(markdown, previous = []) {
  const sections = []
  let section, card, level
  // Keep a complete details block together even when its body spans lines.
  const blocks = markdown.split(/(<details>\s*<summary>[\s\S]*?<\/summary>[\s\S]*?<\/details>)/i)
  for (const raw of blocks.flatMap((part, i) => i % 2 ? [part] : part.split('\n'))) {
    const line = raw.trim()
    if (!line) continue
    const heading = line.match(/^(#{1,6})\s+(.+)/)
    if (heading) {
      const title = heading[2].replaceAll('**', '')
      const chapter = title.match(/^(0[0-6])[.．、:：\s]+(.+)/)
      if (chapter) {
        level = heading[1].length
        section = { id: chapter[1], title: chapter[2], cards: [] }
        sections.push(section)
        card = null
        continue
      }
      if (!section || heading[1].length <= level) {
        section = null
        continue
      }
      card = { title }
      section.cards.push(card)
      continue
    }
    if (!section) continue
    if (!card) {
      card = { title: section.title }
      section.cards.push(card)
    }
    const detail = line.match(/^<details>\s*<summary>([\s\S]*?)<\/summary>([\s\S]*?)<\/details>$/i)
    if (detail) {
      if (card.detail) throw new SyncError('折りたたみは1カードにつき1件までです。')
      card.detail = { summary: detail[1].trim(), text: detail[2].trim() }
      continue
    }
    const bullet = line.match(/^[-*+]\s+(.+)/)
    const bold = line.match(/^\*\*(.+)\*\*$/)
    if (bold && !card.message) card.message = bold[1]
    else if (bullet && section.id === '04' && bullet[1].includes('：')) {
      const [issue, ...answer] = bullet[1].split('：')
      const list = card.trouble ??= []
      list.push({ issue: issue.trim(), answer: answer.join('：').trim() })
    } else if (bullet) (card.items ??= []).push(bullet[1])
    else (card.text ??= []).push(line)
  }
  for (const { id, cards } of sections) {
    for (const item of cards) {
      const old = previous.find(s => s.id === id)?.cards.find(c => c.title === item.title)
      for (const row of item.trouble ?? []) {
        row.icon = old?.trouble?.find(t => t.issue === row.issue)?.icon ?? '💡'
      }
      if (!item.detail && old?.detail && item.text?.includes(old.detail.text)) {
        item.detail = { ...old.detail }
        item.text.splice(item.text.indexOf(old.detail.text), 1)
        if (!item.text.length) delete item.text
      }
      if (old?.pairs) item.pairs = old.pairs
      if (old?.diagram) item.diagram = old.diagram
    }
  }
  return sections
}

export function warnings(markdown) {
  const pattern = /[一-龠々ァ-ヶぁ-んA-Za-z0-9]+(?:小学校|中学校|高校|高等学校|学園|幼稚園|くん|ちゃん|さん|様)|[\w.+-]+@[\w.-]+\.[a-z]+|(?:\+81|0)(?:[- ()ー]?\d){9,10}/gi
  return markdown.split('\n').flatMap((line, i) =>
    Array.from(line.matchAll(pattern), m => `${i+1}行 ${m.index+1}列 ${m[0]}`))
}

export async function download(request = fetch, env = process.env, args = []) {
  const options = new Map()
  for (let i = 0; i < args.length; i += 2) {
    const key = args[i]
    const value = args[i + 1]
    if (!['--page', '--origin'].includes(key) || options.has(key) || !value || value.startsWith('--')) {
      throw new SyncError('引数が不正です。API 取得には --page <id> と --origin <origin>、ローカル処理には --from-file <Markdown> または --apply を指定してください。')
    }
    options.set(key, value)
  }
  const token = env.KB_API_TOKEN
  const id = options.get('--page') ?? env.KB_PAGE_ID
  const origin = options.get('--origin') ?? env.KB_API_ORIGIN
  if (!token) throw new SyncError('環境変数 KB_API_TOKEN が設定されていません。')
  if (!id) throw new SyncError('KB_PAGE_ID または --page を指定してください。')
  if (!/^[0-7][0-9A-HJKMNP-TV-Z]{25}$/i.test(id)) throw new SyncError('ページ ID は ULID 形式で指定してください。')
  if (!origin) throw new SyncError('KB_API_ORIGIN または --origin を指定してください。')
  let url
  try {
    url = new URL(origin)
    if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password ||
        url.pathname !== '/' || url.search || url.hash) throw new Error()
  } catch {
    throw new SyncError('API のオリジンが不正です。')
  }
  let response
  try {
    response = await request(url.origin + '/api/v1/pages/' + id, {
      headers: { Authorization: 'Bearer ' + token }, redirect: 'error'
    })
  } catch {
    throw new SyncError('Knolba に接続できません。接続先とリダイレクトの有無を確認してください。')
  }
  if (!response.ok) throw new SyncError(`Knolba の取得に失敗しました（HTTP ${response.status}）。`)
  const json = await response.json().catch(() => {
    throw new SyncError('Knolba の応答が JSON ではありません。')
  })
  const page = json?.data?.page ?? json?.page ?? json?.data ?? json
  const body = page?.markdown ?? page?.content ?? page?.body
  if (typeof body !== 'string') throw new SyncError('Knolba の応答形式が想定外です。Markdown 本文がありません。')
  return body
}

function checkSource(text) {
  const token = process.env.KB_API_TOKEN
  if (token && text.includes(token)) throw new SyncError('入力に認証情報が含まれるため処理を中止しました。')
  return text
}

async function read(path, label) {
  const data = await readFile(path, 'utf8').catch(() => {
    throw new SyncError(label + 'を読み込めません。ファイルと権限を確認してください。')
  })
  return checkSource(data)
}

function parseGuide(data, label) {
  let sections
  try {
    sections = JSON.parse(data)
  } catch {
    throw new SyncError(label + 'の JSON が不正です。')
  }
  if (!Array.isArray(sections) || sections.some(s => !Array.isArray(s?.cards))) {
    throw new SyncError(label + 'の章またはカードの形式が不正です。')
  }
  return sections
}

async function main(args) {
  if (args.length === 1 && args[0] === '--apply') {
    const data = await read(draft, '下書き')
    if (!data.trim() || !parseGuide(data, '下書き').some(s => s.cards.length)) {
      throw new SyncError('下書きが空です。カードを含む下書きを確認してください。')
    }
    await writeFile(live, data)
    console.log('反映しました。sw.js の版を更新してください。')
    return
  }
  const fromFile = args.length === 2 && args[0] === '--from-file' && !args[1].startsWith('--')
  const md = fromFile ? await read(args[1], 'Markdown') : checkSource(await download(fetch, process.env, args))
  await mkdir('.knolba-sync', { recursive: true })
  await writeFile('.knolba-sync/source.md', md)
  const hits = warnings(md)
  console.warn('個人情報の候補', hits.length, '件', hits.join('\n'))
  const sections = convert(md, parseGuide(await read(live, '公開用ガイド'), '公開用ガイド'))
  await writeFile(draft, JSON.stringify(sections, null, 2) + '\n')
  if (!sections.length) throw new SyncError('章が見つかりません。00〜06 の見出しを確認してください。')
  const diff = spawnSync('git', ['diff','--no-index','--', live, draft], {
    stdio: 'inherit', env: { PATH: process.env.PATH }
  })
  if (![0,1].includes(diff.status)) throw new SyncError('差分を表示できません。Git の設定を確認してください。')
  console.log('原文・警告・差分を確認後に --apply で反映してください。')
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main(process.argv.slice(2)).catch(err => {
    // Network, filesystem and parse errors can contain arbitrary input.
    console.error(err instanceof SyncError ? err.message : '同期に失敗しました。保存先と書き込み権限を確認してください。')
    process.exitCode = 1
  })
}
