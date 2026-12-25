import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile, mkdtemp, mkdir, writeFile, rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {resolve} from 'node:path'
import {execFileSync, spawnSync} from 'node:child_process'
import {convert, warnings, download} from '../scripts/sync-knolba.mjs'

const fixture = resolve('tests/fixtures/page.md')
const live = await readFile('content/guide.json', 'utf8')

test('markdown structure and matching media', async () => {
  const old = JSON.parse(live)
  const [intro, chapter] = convert(await readFile(fixture,'utf8'), old)
  assert.equal(intro.cards[0].message, '思い出を残そう。')
  assert.deepEqual(intro.cards[0].items, ['撮ってみよう'])
  assert.deepEqual(chapter.cards[0].pairs, old[2].cards[0].pairs)
  assert.deepEqual(chapter.cards[0].diagram, old[2].cards[0].diagram)
  assert.equal(chapter.cards[1].pairs, undefined)
})
test('privacy locations', () => {
  const hits = warnings('架空例小学校 架空例学園\n例くん 例ちゃん 例さん 例様 x@example.invalid 000-0000-0000')
  assert.equal(hits.length,8)
  assert.match(hits[2], /^2行 1列/)
})
test('apply uses only staged draft', async t => {
  const cwd = await mkdtemp(tmpdir()+'/photo-guide-')
  t.after(() => rm(cwd,{recursive:true}))
  await mkdir(cwd+'/content')
  const target = cwd+'/content/guide.json'
  await writeFile(target,live)
  const run = (...args) => execFileSync(process.execPath,[resolve('scripts/sync-knolba.mjs'),...args],{cwd,env:{PATH:process.env.PATH},stdio:'pipe'})
  run('--from-file',fixture)
  assert.equal(await readFile(target,'utf8'),live)
  const draft = await readFile(cwd+'/.knolba-sync/guide.draft.json','utf8')
  assert.notEqual(draft, live)
  run('--apply')
  assert.equal(await readFile(target,'utf8'),draft)
})

test('inherit detail only for the same chapter, card and paragraph', () => {
  const detail = {summary:'補足', text:'元の説明です。'}
  const old = [{id:'02', cards:[{title:'例',detail}]}]
  const [chapter, other] = convert('## 02. 章\n### 例\n本文\n元の説明です。\n### 別\n元の説明です。\n## 03. 章\n### 例\n元の説明です。\n### ブレ\nシャッターの説明', old)
  assert.deepEqual(chapter.cards[0].detail,detail)
  assert.deepEqual(chapter.cards[0].text,['本文'])
  for (const card of [chapter.cards[1],...other.cards]) assert.equal(card.detail,undefined)
  const [changed] = convert('## 02. 章\n### 例\n元の説明です。追記',old)
  assert.equal(changed.cards[0].detail,undefined)
})

test('explicit details support inline and multiline blocks', () => {
  for (const gap of ['', '\n']) {
    const [chapter] = convert(['## 03. 例\n本文\n<details>','<summary>補足</summary>','説明','</details>'].join(gap))
    assert.deepEqual(chapter.cards[0].detail,{summary:'補足',text:'説明'})
    assert.deepEqual(chapter.cards[0].text,['本文'])
  }
})

test('trouble icons match issue regardless of order', () => {
  const old = JSON.parse(live)
  const [chapter] = convert('## 04. '+old[4].title+'\n- 容量不足：別の対策\n- 新規：確認\n- 電池切れ：充電',old)
  assert.deepEqual(chapter.cards[0].trouble.map(t=>t.icon),['💾','💡','🔋'])
})

const api = {
  KB_API_TOKEN: 'dummy',
  KB_PAGE_ID: '0'.repeat(26),
  KB_API_ORIGIN: 'http://127.0.0.1:9'
}

test('API target comes from environment or overriding options', async () => {
  const urls = []
  const stub = async url => {
    urls.push(url)
    return Response.json({markdown:'body'})
  }
  const id = '7' + 'Z'.repeat(25)
  await download(stub,api)
  await download(stub,api,['--origin','http://127.0.0.1:8/','--page',id])
  assert.deepEqual(urls,[
    api.KB_API_ORIGIN + '/api/v1/pages/' + api.KB_PAGE_ID,
    'http://127.0.0.1:8/api/v1/pages/' + id
  ])
})

test('invalid targets are rejected before fetching', async () => {
  const stub = () => assert.fail('unexpected fetch')
  for (const id of ['0'.repeat(25),'0'.repeat(27),'8'.repeat(26), ...[...'ILOU/'].map(c=>'0'.repeat(25)+c)]) {
    await assert.rejects(download(stub,{...api,KB_PAGE_ID:id}),/ULID/)
  }
  await assert.rejects(download(stub,api,['--origin','file:///']),/オリジン/)
})

test('CLI reports distinct errors with exit code 1', async t => {
  const cwd = await mkdtemp(tmpdir()+'/photo-guide-')
  t.after(() => rm(cwd,{recursive:true}))
  await mkdir(cwd+'/content')
  await writeFile(cwd+'/content/guide.json',live)
  await writeFile(cwd+'/empty.md','# 見出しのみ')
  function failure(args, expected, env = {}) {
    const result = spawnSync(process.execPath,[resolve('scripts/sync-knolba.mjs'),...args],{
      cwd,env:{PATH:process.env.PATH,...env},encoding:'utf8'
    })
    assert.equal(result.status,1)
    assert.match(result.stderr,expected)
  }
  failure([],/KB_API_TOKEN が設定されていません/)
  failure([],/KB_PAGE_ID/,{KB_API_TOKEN:'dummy'})
  failure(['--page',api.KB_PAGE_ID],/KB_API_ORIGIN/,{KB_API_TOKEN:'dummy'})
  failure(['--page'],/引数が不正/,api)
  failure(['--page','../invalid'],/ULID/,api)
  failure(['--from-file'],/引数が不正/)
  failure(['--from-file','empty.md'],/章が見つかりません/)
  failure(['--apply'],/下書きが空/)
  assert.equal(await readFile(cwd+'/content/guide.json','utf8'),live)
})

test('API errors exclude response bodies, headers and underlying exceptions', async () => {
  const stub = async (_, options) => {
    assert.equal(options.redirect,'error')
    return new Response('private response',{status:403})
  }
  await assert.rejects(download(stub,api),{message:'Knolba の取得に失敗しました（HTTP 403）。'})
  await assert.rejects(download(async()=>Response.json({data:{}}),api),/応答形式が想定外/)
  await assert.rejects(download(async()=>new Response('invalid'),api),/JSON ではありません/)
  await assert.rejects(download(async()=>{throw Error('private')},api),{message:'Knolba に接続できません。接続先とリダイレクトの有無を確認してください。'})
})
