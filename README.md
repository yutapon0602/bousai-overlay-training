# LiveShield 配信防災オーバーレイ / Broadcast Disaster Overlay

## 実配信用オーバーレイ

**[実配用のソースと起動手順](live/README.md)**。実際の配信に導入したLiveShieldから、気象庁の公開XMLを取得し、最近の防災情報の見出しを配信画面に出す機能を切り出しました。通常時は透明です。既存の配信サービスの非公開設定・鍵・他機能は含みません。

気象情報の補助表示です。緊急地震速報は対象外で、公式の警報・避難情報に代わるものではありません。

下のオフライン版は、実配信を始める前に表示の位置や文字の見え方を試したい人向けです。実配信用の利用に必須ではありません。

## Windows常駐版

**[Windows版のソースとビルド手順](windows/README.md)**。配信もOBSも不要です。画面の端に固定でき、通知のオン・オフ、接続状態、最終確認時刻を表示します。起動時に自動で開始するかは利用者が選べます。

**[Windows desktop companion](windows/README.md)**: a lightweight viewer with tray notifications and connection status. It does not require OBS.

## なぜこのツールが必要か

ヘッドホンを着けたり、ゲームや配信に集中したりしていると、テレビや周囲から伝わる地震・津波などの速報に気づきにくいことがあります。配信者と視聴者が、いま見ている配信画面の中で防災情報に気づけるように、LiveShieldの防災オーバーレイを作りました。無料・登録不要で、運営者自身の実配信にも導入しています。公式の警報や避難情報を置き換えるものではありません。

[公開時の告知（X）](https://x.com/LiveShield_jp/status/2069182817477726565) · [LiveShieldの案内](https://www.lc-os.cloud/bosai-obs) · [実配信用ブラウザソース](https://www.lc-os.cloud/obs/emergency)（速報がないときは透明）

**下記のオフライン動作確認用の範囲：** 配信者が実際の速報を待たず、録画やローカルプレビューで表示位置・読みやすさ・表示の切り替わりを確認するための練習用コンポーネントをMITライセンスで公開しています。下記の練習用ページは架空のデータだけを使うもので、LiveShield本体の実データ連携や本番設定は含みません。実配信への導入実績は本体についてのもので、この公開デモの利用実績とは区別しています。

## Why this exists

Streamers and viewers wearing headphones or concentrating on a stream may miss important disaster information from TV or their surroundings. LiveShield offers a free, no-signup overlay to help them notice that information on the screen they are already watching. The operator has used the live overlay in their own broadcasts. It is supplementary, not a replacement for official warnings or evacuation guidance.

The offline rehearsal tool in this repository uses synthetic events so streamers can check placement, legibility, updates, and removal before going live. The rehearsal tool does not use the live feed. The production-derived public XML overlay is available separately in [live/](live/README.md); neither part contains the hosted service configuration.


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
