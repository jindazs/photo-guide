# DECISIONS (append-only)

## 2026-12-25 — 静的サイト構成とコンテンツ原本

- **Status:** Accepted
- **Context:** GitHub Pages で動く、更新しやすい保護者向けガイドが必要。原本は Knolba のページで、今後も追記される可能性がある。構築時点で Knolba ローカル API（127.0.0.1:3001）は認証（Cloudflare Access / token）が必要で、手元に使える資格情報がなかった。
- **Decision:** フレームワークなしの HTML/CSS/JS + `content/*.json`。初期コンテンツは依頼文 5 節の本文を使う。Knolba からの更新は、利用者が read token を環境変数で渡して実行する同期スクリプトで下書き JSON を作り、個人情報チェックと人のレビューを経て `content/guide.json` に反映する。
- **Consequences:** 同期は自動公開されない（レビュー必須）。Knolba 側の書式が変わるとスクリプト調整が必要。
- **Alternatives:** Knolba から直接ビルド時取得（認証情報を CI に置く必要があり不採用）、Markdown 直読み（構造化された比較画像・折りたたみ指定が難しいため JSON を正本に）。
