# 配信防災オーバーレイ / Disaster Overlay Practice

自分の録画やローカルプレビューで、防災テロップを置く大きさと流れを練習するツールです。**すべて架空の訓練表示です。実際の警報情報は表示しません。避難・防災・災害対応の判断に使わないでください。**

## 使い方

1. ZIPから展開した **index.html** を Chrome / Edgeなどのブラウザで開きます。ログイン・インストール・通信は不要です。
2. **一連を再生** を押すと、およそ9秒で「架空の発報 → 更新 → 取消 → 別の架空警報が期限切れ」を確認できます。
3. 手動で確認する場合は「発報（合成）」「更新」「取消」を使います。「リセット」で最初に戻せます。
4. 「映像だけ表示」で操作部を隠せます。Escか「操作画面へ戻る」で復帰します。架空の警報がないときも注意表示は残ります。録画では注意表示を切り取らないでください。

日本語と英語を切り替えられます。同じ警報が取消・失効したあとに、古いイベントで再表示されないようにしています。公式データへの接続、外部URLの入力、秘密鍵、画像やフォントの取得、利用の記録はありません。

OBS Studio® のブラウザソースで使う場合は、ローカルファイルを指定し、まず配信・録画を開始していないテストシーンで確認してください。本ツールは OBS Project の公式製品ではありません。OBS Studio 実機での操作・透明表示は未確認です。ブラウザプレビューと、実OBSでの確認を区別しています。

## 開発者向け

Node.js 24（依存インストールなし）で実行できます。

    node --test
    node tools/build.mjs
    node tools/build.mjs --check

src/ は変更用の元コードです。生成した index.html は1ファイルで動作します。時刻や訓練イベントはページ内の合成テスト専用で、実災害データ形式への変換機能は含みません。

## English

Open index.html locally, then choose English and Play rehearsal. This recording and local-preview aid demonstrates a synthetic issue, update, cancellation and expiry. Every frame in overlay mode is labeled as a drill. It does not retrieve live alerts or provide guidance for emergencies. Do not crop out the disclaimer. OBS Studio is named only to identify a possible browser-source host; this is not an OBS Project product, and the OBS Studio application has not yet been verified.
