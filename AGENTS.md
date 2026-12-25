# photo-guide — Agent instructions

保護者向けスマートフォン撮影ガイド（静的サイト、GitHub Pages 想定）。

## Structure
- `index.html` + `assets/{css,js,icons,images}` : UI（HTML/CSS/JS、フレームワークなし）
- `content/guide.json`, `content/checklist.json` : コンテンツ（UIと分離）
- `sw.js`, `manifest.json` : PWA（キャッシュ名はバージョン付き）
- `docs/` : PROJECT.md / DECISIONS.md / image-prompts.md / design-guidelines.md
- `scripts/` : Knolba 同期などの補助スクリプト
- `tests/` : Playwright による画面確認

## Build / test
- ビルド工程なし。ローカル確認はサブディレクトリ配下で配信して行う（README 参照）。
- テスト: README の「テスト」節のコマンド（Playwright, 320/375/390/430/PC 幅）。

## Conventions
- 日本語UI。モバイルファースト。1セクション1メッセージ。
- すべてのパスは相対パス（GitHub Pages のサブディレクトリ配下で動くこと）。
- 画像は WebP または SVG。比較画像はペアで同じアスペクト比、画像内に文字を入れない、日本語 alt 必須。
- コンテンツを変えたら `sw.js` のキャッシュバージョンを上げる。

## Safety
- 実在の学校名・児童名・個人情報・認証情報をリポジトリに入れない。
- Knolba からの同期内容は必ず人がレビューしてから `content/guide.json` に反映する。
- アクセス解析・個人情報収集を追加しない。
- Knolba のトークンはリポジトリや出力に含めない（環境変数で渡す）。

## Completion
- Playwright チェックが通り、スクリーンショットを確認してから完了とする。
- Claude（設計・レビュー）/ Codex（実装）の分担。Claude の依頼による変更はレビュー承認までコミットしない。
