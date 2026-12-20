using System;
using System.Drawing;
using System.Linq;
using System.Windows.Forms;
using System.Collections.Generic;
using System.Threading;
using System.Threading.Tasks;
using System.Diagnostics;
using System.IO;
using Microsoft.Win32;
namespace LiveShield {
 internal class MonitorWindow : Form {
  readonly bool fixture; readonly Reader reader;
  readonly CancellationTokenSource stop=new CancellationTokenSource();
  readonly System.Windows.Forms.Timer timer=new System.Windows.Forms.Timer{Interval=1000};
  readonly NotifyIcon tray=new NotifyIcon(); readonly ContextMenuStrip menu=new ContextMenuStrip();
  readonly Label status=new Label(),headline=new Label(),meta=new Label(),note=new Label();
  readonly CheckBox pinned=new CheckBox(), notify=new CheckBox(),startup=new CheckBox();
  readonly Button official=new Button(),hide=new Button();
  readonly ToolStripMenuItem notifyMenu=new ToolStripMenuItem("新着通知"),pinMenu=new ToolStripMenuItem("最前面");
  const string Home="https://www.jma.go.jp/bosai/", Key=@"Software\Microsoft\Windows\CurrentVersion\Run", Value="Aprobo.LiveShield.Desktop";
  readonly string cfg=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"LiveShieldDesktop","preferences.txt");
  bool exit=false,busy=false,closed=false,ready=false;
  public event Action TestViewReady;
  internal string StatusText {get{return status.Text;}}
  internal string TitleText {get{return headline.Text;}}
  internal bool NotifyOn {get{return notify.Checked;}}
  internal MonitorWindow(Reader r,bool test){
   reader=r;fixture=test;
   Text="LiveShield｜防災ミニモニター";Icon=SystemIcons.Information; AutoScaleMode=AutoScaleMode.Dpi;
   ClientSize=new Size(500,334);MinimumSize=new Size(485,365);StartPosition=FormStartPosition.CenterScreen;
   Font=new Font("Yu Gothic UI",10);BackColor=Color.FromArgb(243,247,248);
   var layout=new TableLayoutPanel{Dock=DockStyle.Fill,ColumnCount=1,RowCount=7,Padding=new Padding(14,10,14,10)};
   Controls.Add(layout);
   foreach(int height in new[]{28,28,0,37,41,30,42})layout.RowStyles.Add(height==0?new RowStyle(SizeType.Percent,100):new RowStyle(SizeType.Absolute,height));
   var brand=new Label{Text="LiveShield  /  防災ミニモニター",Font=new Font(Font.FontFamily,13,FontStyle.Bold),ForeColor=Color.FromArgb(19,58,68),Dock=DockStyle.Fill};
   layout.Controls.Add(brand,0,0);
   status.Dock=DockStyle.Fill;status.Font=new Font(Font.FontFamily,10,FontStyle.Bold);layout.Controls.Add(status,0,1);
   headline.Dock=DockStyle.Fill;headline.BackColor=Color.White;headline.ForeColor=Color.FromArgb(23,45,57);headline.Padding=new Padding(9,4,9,2);headline.AutoEllipsis=true;headline.Font=new Font(Font.FontFamily,12,FontStyle.Bold);layout.Controls.Add(headline,0,2);
   meta.Dock=DockStyle.Fill;meta.Font=new Font(Font.FontFamily,9);meta.ForeColor=Color.FromArgb(54,73,82);layout.Controls.Add(meta,0,3);
   note.Dock=DockStyle.Fill;note.Font=new Font(Font.FontFamily,9);note.Text="出典：気象庁 防災情報XML（全国・対象見出しのみ）\n補助表示です。緊急地震速報には対応しません。";layout.Controls.Add(note,0,4);
   var opts=new FlowLayoutPanel{Dock=DockStyle.Fill,WrapContents=false};layout.Controls.Add(opts,0,5);
   foreach(var b in new[]{pinned,notify,startup}){b.AutoSize=true;b.Margin=new Padding(0,2,14,0);opts.Controls.Add(b);}
   pinned.Text="最前面";notify.Text="新着通知";startup.Text="サインイン時に起動";
   pinned.Checked=true;startup.Checked=!test&&IsStartup();
   if(!test){try{if(File.Exists(cfg)){var vals=File.ReadAllLines(cfg);pinned.Checked=vals.Contains("top=true");notify.Checked=vals.Contains("notify=true");}}catch{}}
   TopMost=!test&&pinned.Checked;
   var actions=new FlowLayoutPanel{Dock=DockStyle.Fill,WrapContents=false};layout.Controls.Add(actions,0,6);
   official.Text="気象庁の防災情報 ↗";hide.Text="通知領域にしまう";
   foreach(var b in new[]{official,hide}){b.AutoSize=true;b.Height=32;b.Padding=new Padding(5,1,5,1);actions.Controls.Add(b);}
   official.Click+=(o,e)=>OpenOfficial();hide.Click+=(o,e)=>HideWindow();
   menu.Items.Add("ウィンドウを開く",null,(o,e)=>Restore());menu.Items.Add(pinMenu);menu.Items.Add(notifyMenu);
   menu.Items.Add("気象庁の防災情報",null,(o,e)=>OpenOfficial());menu.Items.Add(new ToolStripSeparator());menu.Items.Add("常駐を終了",null,(o,e)=>Quit());
   tray.Icon=SystemIcons.Information;tray.Text="LiveShield 防災ミニモニター";tray.ContextMenuStrip=menu;
   tray.DoubleClick+=(o,e)=>Restore();
   pinMenu.Click+=(o,e)=>pinned.Checked=!pinned.Checked;notifyMenu.Click+=(o,e)=>notify.Checked=!notify.Checked;
   pinned.CheckedChanged+=(o,e)=>{TopMost=!fixture&&pinned.Checked;SyncPrefs();};
   notify.CheckedChanged+=(o,e)=>SyncPrefs(); startup.CheckedChanged+=(o,e)=>SetStartup();
   ready=true;Render(DateTimeOffset.Now);pinMenu.Checked=pinned.Checked;notifyMenu.Checked=notify.Checked;
   Shown+=async(o,e)=>{tray.Visible=!fixture;await RefreshState();if(closed)return;timer.Start();if(fixture&&TestViewReady!=null)TestViewReady();};
   timer.Tick+=async(o,e)=>await RefreshState();
   Resize+=(o,e)=>{if(WindowState==FormWindowState.Minimized&&!fixture)HideWindow();};
   FormClosing+=(o,e)=>{if(!exit&&!fixture&&e.CloseReason==CloseReason.UserClosing){e.Cancel=true;HideWindow();return;}closed=true;stop.Cancel();timer.Stop();tray.Visible=false;};
   FormClosed+=(o,e)=>{tray.Dispose();menu.Dispose();timer.Dispose();reader.Dispose();stop.Dispose();};
  }
  void Restore(){Show();WindowState=FormWindowState.Normal;Activate();}
  void HideWindow(){if(!fixture)Hide();}
  public void Quit(){exit=true;Close();}
  bool IsStartup(){try{using(var k=Registry.CurrentUser.OpenSubKey(Key)){return k!=null&&String.Equals(k.GetValue(Value) as string,"\""+Application.ExecutablePath+"\"",StringComparison.OrdinalIgnoreCase);}}catch{return false;}}
  void SetStartup(){if(fixture||!ready)return;try{using(var k=Registry.CurrentUser.CreateSubKey(Key)){if(startup.Checked)k.SetValue(Value,"\""+Application.ExecutablePath+"\"");else k.DeleteValue(Value,false);}}
   catch{ready=false;startup.Checked=IsStartup();ready=true;MessageBox.Show(this,"サインイン時の起動設定を変更できませんでした。");}}
  void SyncPrefs(){pinMenu.Checked=pinned.Checked;notifyMenu.Checked=notify.Checked;if(!ready||fixture)return;try{Directory.CreateDirectory(Path.GetDirectoryName(cfg));File.WriteAllLines(cfg,new[]{"top="+(pinned.Checked?"true":"false"),"notify="+(notify.Checked?"true":"false")});}catch{MessageBox.Show(this,"設定を保存できません。この起動中のみ適用します。");}}
  void OpenOfficial(){if(fixture)return;try{Process.Start(new ProcessStartInfo(Home){UseShellExecute=true});}catch{MessageBox.Show(this,Home,"気象庁 防災情報");}}
  async Task RefreshState(){
   if(busy||closed)return;busy=true;
   try{var n=DateTimeOffset.Now;Render(n);var rows=await reader.Tick(n,stop.Token);if(closed)return;Render(DateTimeOffset.Now);
    if(rows.Count>0&&notify.Checked&&!fixture){tray.BalloonTipTitle="LiveShield｜気象庁の新着見出し";tray.BalloonTipText=rows[0].Title+(rows.Count>1?" ほか"+(rows.Count-1)+"件":"");tray.ShowBalloonTip(4000);}
   }catch(OperationCanceledException){}finally{busy=false;}
  }
  static string Clock(DateTimeOffset t){return t==DateTimeOffset.MinValue?"未取得":t.ToLocalTime().ToString("MM/dd HH:mm:ss");}
  void Render(DateTimeOffset n){
   string badge=fixture?"【動作確認・架空】":"";var ss=reader.Sources;
   int ok=ss.Count(s=>s.Errors==0&&s.LastGood!=DateTimeOffset.MinValue&&n>=s.LastGood&&n-s.LastGood<TimeSpan.FromMinutes(3));
   status.Text=badge+(ss.All(s=>s.Checked==DateTimeOffset.MinValue)?"接続確認中":ok==2?"監視中":ok==1?"一部の情報を取得できません":"接続を確認できません");
   status.ForeColor=ok==2?Color.FromArgb(0,98,93):Color.FromArgb(145,80,8);
   var recent=reader.Recent(n).Take(2).ToList();
   headline.Text=recent.Count==0?(ok==2?"直近10分に対象の新着見出しはありません。\n現在の警報の有無を示すものではありません。":"最新情報は未確認です。\n気象庁の防災情報をご確認ください。"):
     String.Join("\n",recent.Select(x=>x.At.ToLocalTime().ToString("HH:mm")+"  "+x.Title+(x.Office.Length==0?"":"（"+x.Office+"）")));
   meta.Text=String.Join("\n",ss.Select(s=>s.Label+"：最終確認 "+Clock(s.Checked)+" ／ 取得成功 "+Clock(s.LastGood)));
  }
 }
}
