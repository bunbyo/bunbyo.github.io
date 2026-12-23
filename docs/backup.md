# ウェブサイトの手動バックアップ

## 事務担当者の操作

1. Pages CMS で変更を保存し、対象のブランチが `main` であることを確認します。
2. サイドバーの「バックアップを作成」を押し、「作成する」で確定します。
3. ボタン横の「⋮」で実行状況を確認します。成功したら、管理担当者に実行日時を伝え、ファイルの受け渡しを依頼します。失敗した場合は、失敗した日時を伝えてください。

[無料プランの招待ユーザーも実行できます](https://pagescms.org/docs/guides/actions/)。Pages CMS には成果物のダウンロード機能がありません。事務担当者の GitHub アカウントや追加のソフトは不要です。

## 管理担当者の操作

1. 既存の閲覧権限で GitHub にログインし、対象リポジトリの Actions → Website backup で該当する成功済みの実行を開きます。
2. Artifacts の `bunbyo-backup-実行ID-試行番号` をダウンロードします。保存期間は30日です。実行履歴を削除すると成果物も消えるため、作成後すぐに学内の保管先へ保存してください。
3. 外側の ZIP を展開し、`manifest.json` のコミット、作成日時（日本時間）、両ファイルの SHA-256 を照合します。原本は GitHub から独立した保管先に保管し、学内の認証付きファイル共有で指定した担当者だけに受け渡します。公開リンクは使用しません。

[GitHub の成果物](https://docs.github.com/en/actions/how-tos/manage-workflow-runs/download-workflow-artifacts)はログイン済みのリポジトリ閲覧者が取得できます。公開リポジトリの場合、履歴を含む成果物の取得者を学内関係者に限定できません。

## 復元の確認（管理担当者用）

外側の ZIP を展開した場所で、以下の日時部分を実際のファイル名に置き換えます。新しい空の作業場所を使います。

```powershell
Get-FileHash -Algorithm SHA256 -Path *.bundle, *.zip
git clone --mirror bunbyo_source_YYYYMMDD_HHMMSS.bundle recovered.git
git -C recovered.git fsck --full
git -C recovered.git rev-parse HEAD
git clone recovered.git recovered-site
Expand-Archive -LiteralPath bunbyo_website_YYYYMMDD_HHMMSS.zip -DestinationPath restored-website
```

- ハッシュと HEAD が記録と一致し、Git の整合性確認が成功することを確認します。ミラーには取得済みの全ブランチ・タグの履歴が含まれます。ほかのブランチは `refs/remotes/origin/` も確認してください。
- `recovered-site` は編集用のソース一式です。`restored-website` には公開用の静的ファイルが入っています。ルートと `en/` の両方で `index.html` を確認します。復元確認だけでは公開されません。
- 未保存の編集、GitHub や Pages CMS のサービス側の設定・権限・シークレットは対象外です。バックアップをサイトの公開フォルダーに置かないでください。
