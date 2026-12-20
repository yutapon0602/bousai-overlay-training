# LiveShield｜防災ミニモニター（Windows）

ゲームや作業中、配信していないPCでも、気象庁発表の新着見出しに気づくための小さな常駐アプリです。既存の実配信用LiveShieldを出発点に、同じ公開XML配信を使うWindows向け表示器を新たに実装しました。OBS Studio、ユーザー登録、管理者権限は不要です。

## ビルドと起動
Windows 10/11の .NET Framework 4.8 を想定しています。外部パッケージやAPIキーは使用しません。このディレクトリでPowerShellを開き、次を実行してください。

```powershell
$cs = "$env:WINDIR\Microsoft.NET\Framework64\v4.0.30319\csc.exe"
& $cs /nologo /target:winexe /platform:anycpu /optimize+ /codepage:65001 /r:System.Windows.Forms.dll /r:System.Drawing.dll /r:System.Xml.Linq.dll /r:System.Net.Http.dll /out:LiveShield-Desktop.exe Reader.cs Window.cs Program.cs
.\LiveShield-Desktop.exe
```

通常起動は気象庁の随時・地震火山の実フィードを使います。閉じると通知領域にしまい、ダブルクリックで再表示、右クリック→「常駐を終了」で停止します。「最前面」の初期値はオン、「新着通知」「サインイン時に起動」はオフ。自動起動は本人の明示操作がある場合だけ登録します。

## 表示の意味
- 対象の新着見出しを全国・直近10分から最大2件表示。「最終確認」と「取得成功」を別々に表示し、一部または全接続の失敗を明示します。表示なしは安全宣言ではなく、現在有効な警報の一覧でもありません。
- 緊急地震速報（警報・予報）には対応しません。配信・通信の遅延、PCスリープ中の取りこぼしがあり得ます。公式警報・避難情報の代わりにはなりません。
- 気象庁の公開XMLを単一プロセスで定期取得し、条件付きHTTP・重複抑制・失敗時の待機延長を使います。個人のPC単体を想定し、組織への大量導入では配信元の負荷を考慮した設計が別途必要です。
- 出典：[気象庁の公開XML配信](https://xml.kishou.go.jp/xmlpull.html)。判断は[気象庁防災情報](https://www.jma.go.jp/bosai/)と自治体の公式発表を確認してください。

## 自動試験
```powershell
Start-Process '.\LiveShield-Desktop.exe' -ArgumentList @('--self-test','qa-local') -Wait
Get-Content 'qa-local\self-test.txt'
```

このモードのみ架空データです。通信・実通知・自動起動登録はしません。取得失敗、復旧、重複、新着期限、GUIの起動と終了など16項目をチェックします。通常の取得処理は実際の公式2フィードへの接続・解析も別途確認しています。Windowsのデスクトップ通知の到達は端末の通知設定に依存します。

ソースコードはリポジトリルートの[MITライセンス](../LICENSE)です。気象庁が作成・推奨したアプリではなく、気象庁公開データには[気象庁の利用条件](https://www.jma.go.jp/jma/kishou/info/coment.html)が別途適用されます。
