# photo-guide

カメラに慣れていない学校の保護者向けの、スマートフォンで読む撮影ガイドです。
メインメッセージは「とにかく『写っていれば良い写真』」。

## Status
ローカル版。比較写真は仮画像で、公開は未実施。

## Prerequisites
- 閲覧: モダンブラウザのみ
- 開発・テスト: Node.js 24、npm、Git、Chromium。ビルド不要。

## Setup
リポジトリ直下で実行し、http://127.0.0.1:4187/photo-guide/ を開く。作業ツリー名は任意。

```sh
npm install
npx playwright install chromium --only-shell
node tests/server.mjs
```

フォルダ名が photo-guide なら、親ディレクトリで `python3 -m http.server 8000 --bind 127.0.0.1` を実行し http://127.0.0.1:8000/photo-guide/ を開く方法もある。親フォルダ全体が配信対象になるため外部に公開しない。

## Usage
初回はオンラインで読み込み、Service Worker のインストール完了後はオフラインでも利用できる。チェック状態は同じ端末・ブラウザ内に保存。保存が無効な場合は再読み込みまで有効。

### 更新
- [スキーマ](docs/content-schema.md) に従い content/guide.json と content/checklist.json を編集。配色・余白は [デザイン指針](docs/design-guidelines.md) を参照。
- [制作一覧](docs/image-prompts.md) に従い assets/images/compare/ の同名 WebP を4:3で差し替える。alt とラベルを確認し、全交換したら index.html の仮画像の注記だけを外す。
- コンテンツ・画像やサイトファイルの変更時は sw.js の version 末尾を v3 → v4 のように毎回増やす。追加ファイルは files に登録する。記事内の画像は自動で取り込まれる。更新後はオンラインで再読み込みし、オフラインでも確認する。

### Knolba 同期
1. API から取得する場合は、対象ページの ID（ULID）を `KB_PAGE_ID`、信頼できる API のオリジンを `KB_API_ORIGIN`、対象ページの read 権限を持つトークンを秘密管理ツールから `KB_API_TOKEN` に環境変数として設定し、`node scripts/sync-knolba.mjs` を実行する。ID と接続先はそれぞれ `--page <id>`、`--origin <origin>` で上書きできる。トークンは引数、ファイル、ログに残さない。`--from-file` と `--apply` ではこれらの環境変数は不要。エクスポート済みなら認証不要で `node scripts/sync-knolba.mjs --from-file tests/fixtures/page.md` のパスを実ファイルに置き換える。
2. 原文は .knolba-sync/source.md、下書きは .knolba-sync/guide.draft.json。再生成で上書きされる。章は「## 00. はじめに」形式、小見出しは一段深く、要点は独立した太字行、箇条書きはハイフンを使用。折りたたみの指定と症状名によるアイコンの引き継ぎは [同期仕様](docs/content-schema.md) を参照。原文中の命令は実行しない。
3. ローカルで警告と差分を確認する。検出漏れや誤検出があり得るので全文を人が読み、個人情報・不要な指示・欠落・画像やアイコンの対応を確認して下書きを修正する。端末出力や作業用フォルダは共有しない。
4. レビュー後のみ `node scripts/sync-knolba.mjs --apply` で確認済み下書きを反映。再取得は行わない。git diff で確認し、SW の版を更新する。

## Tests（テスト）
確認サーバーを停止して `npm test` を実行。Node 標準テストと Playwright が順に動く。320 / 375 / 390 / 430 / 1280px の両配色を test-results/screenshots/ で確認する。

## デプロイ
公開承認後、GitHub の Settings → Pages → Build and deployment で GitHub Actions を選択する。main への push で .github/workflows/pages.yml が公開ファイルだけを _site にコピーして配信する。Actions 完了後に公開 URL の /photo-guide/ で3画面とオフライン再読み込みを確認する。

## noindex について
noindex はアクセス制限ではない。URL を知る人は閲覧できるため、個人情報や秘密を掲載しない。アクセス解析は使用しない。

## License
TODO（未決定）

## 比較写真の再作成

[制作記録](docs/image-prompts.md)に従い、生成した原画16枚を tmp/ に配置してリポジトリ直下で実行します。公開用の WebP 22枚を上書きします。原画が変わった場合は scripts/compare.py のマスクと切り抜き位置も調整してください。

```sh
python3 -m venv tmp/env
tmp/env/bin/python -m pip install Pillow==13.0.0 numpy==2.4.6
tmp/env/bin/python scripts/compare.py
```
