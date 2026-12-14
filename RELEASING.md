# リリース

9k と同じ [Misskey Release Manager v2](https://github.com/misskey-dev/release-manager-actions/tree/527f776c07bdf83262f3b07e9b0bf5d91a2c0c93) を使う。開発ブランチは既存の **master**、安定版の取り込み先は **stable**。GitHub の安定版リリースを npm に直接公開せず、Trusted Publishing でステージし、最後は npm のメンテナーが確認・承認する。

## 初回だけ（オーナー操作）

1. [GitHub Actions の設定](https://github.com/tamaina/fever-majiang-core/settings/actions) で **Allow GitHub Actions to create and approve pull requests** をオンにする。
2. 9k で使っている Release Manager の GitHub App をこのリポジトリにもインストールする。必要なのは **Contents** と **Pull requests** の Read & write。既存 App の ID と PEM を [Fever の Actions secrets](https://github.com/tamaina/fever-majiang-core/settings/secrets/actions) にそれぞれ **RELEASE_APP_ID**、**RELEASE_APP_PRIVATE_KEY** として登録する。秘密鍵をチャットやリポジトリに貼らない。既存鍵を手元に持っていなければ、App の設定で追加の鍵を発行する（9k が使う鍵は削除しない）。
3. [ブランチの保護設定](https://github.com/tamaina/fever-majiang-core/settings/rules) で **stable** のみを対象に PR と承認1件を必須にする。Release Manager App をバイパス対象にする。開発用の **master** は対象外。上流 Release Manager はリリースPRに `APPROVED` を要求する。
4. ワークフローの変更を **master** にマージしたら、[npmのパッケージ設定](https://www.npmjs.com/package/@aqz/fever-majiang-core/access) → **Trusted publishing** → **GitHub Actions** で次を登録する。npm 権限は **stage publish のみ**でよく、直接の publish・dist-tag 管理は許可しない。
   - Organization or user: **tamaina**
   - Repository: **fever-majiang-core**
   - Workflow filename: **npm-stage.yml**
   - Environment: 空欄
5. 運用準備ができたら [Actions variables](https://github.com/tamaina/fever-majiang-core/settings/variables/actions) に **RELEASE_MANAGER_READY=true** を追加する。この変数をセットしただけでは版は公開されない。新規の npm Trusted Publisher 設定は2日以内に初回利用が必要なので、次のリリースと同じ日に登録する。

## 各リリース

1. master の `CHANGELOG.md` の **Unreleased** を更新し、[Release Manager [Dispatch]](https://github.com/tamaina/fever-majiang-core/actions/workflows/release-with-dispatch.yml) を master で **create-target**。patch 番号を進め、最初に alpha.0 と stable 向けの Draft PR を作る。試験版は GitHub Releases のみで、npm の latest に入らない。
2. Draft PR のCIを確認し、Ready for review にして承認する。必要な場合だけ **prerelease** / **release-candidate** を実行し、安定版は同じワークフローの **merge**。
3. stable への取り込み後、 **npm staged release** が固定タグで再度型・テスト・梱包を確認してステージする。npm の **Staged packages** で内容を確認して承認（2FA）するまでは一般公開されない。自動起動を逃した場合は同ワークフローを master で安定タグを入れて手動実行できる。

GitHub リリースが作られても stable のマージ前や失敗時には npm に送らない。上流が変更するのは lockfile の最上位バージョンだけなので、npm のビルド時に `packages[""].version` だけを同期する。依存バージョンは `npm ci` で固定。npm の自動ステージを止めるときは `RELEASE_MANAGER_READY` を false にする。
