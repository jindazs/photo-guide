# DECISIONS (append-only)

## 2026-12-25 — 静的サイト構成とコンテンツ原本

- **Status:** Accepted
- **Context:** GitHub Pages で動く、更新しやすい保護者向けガイドが必要。原本は Knolba のページで、今後も追記される可能性がある。構築時点で Knolba API は認証（Cloudflare Access / token）が必要で、手元に使える資格情報がなかった。
- **Decision:** フレームワークなしの HTML/CSS/JS + `content/*.json`。初期コンテンツは依頼文 5 節の本文を使う。Knolba からの更新は、利用者が read token を環境変数で渡して実行する同期スクリプトで下書き JSON を作り、個人情報チェックと人のレビューを経て `content/guide.json` に反映する。
- **Consequences:** 同期は自動公開されない（レビュー必須）。Knolba 側の書式が変わるとスクリプト調整が必要。
- **Alternatives:** Knolba から直接ビルド時取得（認証情報を CI に置く必要があり不採用）、Markdown 直読み（構造化された比較画像・折りたたみ指定が難しいため JSON を正本に）。

## 2026-12-25 — 画面遷移・オフライン・同期

- Pages のサブディレクトリでもリライト設定不要なハッシュルーティング。チェックは端末内の項目名配列で保持し、保存不可なら画面内だけで動作。
- SW はスコープと版ごとにキャッシュを分離。記事の画像リストも初回に取り込み、HTML・JSON はオンライン優先、その他はキャッシュ優先。更新時に版を上げる。
- 同期は API と Markdown 入力を共通の変換処理に通す。原文と下書きは公開対象外。再取得によるレビュー後の変更を防ぐため、反映は確認済み下書きのみを使う。

## 2026-12-25 — Knolba 同期先の指定

- **Status:** Accepted
- **Context:** 公開リポジトリに非公開ページの URL・ID・ホスト名を置かないため。
- **Decision:** 同期先に既定値を設けない。API 取得時はページ ID（`--page` または `KB_PAGE_ID`）と API オリジン（`--origin` または `KB_API_ORIGIN`）の両方を必須とする。
- **Consequences:** どちらかが未指定なら取得前に終了する。`--from-file` と `--apply` では指定不要。
