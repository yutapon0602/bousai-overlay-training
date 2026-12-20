using System;
using System.IO;
using System.Net;
using System.Linq;
using System.Threading;
using System.Threading.Tasks;
using System.Windows.Forms;
using System.Drawing;
using System.Drawing.Imaging;
using System.Xml.Linq;
using System.Collections.Generic;
using System.Reflection;
[assembly:AssemblyTitle("LiveShield 防災ミニモニター")]
[assembly:AssemblyProduct("LiveShield Desktop")]
[assembly:AssemblyVersion("1.0.0.0")]
namespace LiveShield{
 internal static class Program{
  [STAThread]static int Main(string[] args){
   Application.EnableVisualStyles();Application.SetCompatibleTextRenderingDefault(false);
   if(args.Length==2&&args[0]=="--self-test")return SelfTest.Run(args[1]);
   if(args.Length!=0){MessageBox.Show("このアプリは引数なしで起動してください。");return 2;}
   bool primary;using(var one=new Mutex(true,@"Local\Aprobo.LiveShield.Desktop.v1",out primary)){
    if(!primary){MessageBox.Show("すでに起動しています。通知領域の LiveShield アイコンをダブルクリックしてください。","LiveShield");return 0;}
    ServicePointManager.SecurityProtocol|=SecurityProtocolType.Tls12;
    using(var f=new MonitorWindow(new Reader(),false))Application.Run(f);return 0;
   }
  }
 }
 internal static class SelfTest{
  static List<string> results=new List<string>();
  static void Check(bool v,string key){if(!v)throw new InvalidOperationException(key);results.Add("PASS "+key);}
  static string F(DateTimeOffset n,string title,string id,string content="fixture"){
   XNamespace a="http://www.w3.org/2005/Atom";return new XElement(a+"feed",new XElement(a+"entry",new XElement(a+"title",title),new XElement(a+"id",id),new XElement(a+"updated",n.ToString("o")),new XElement(a+"content",content),new XElement(a+"author",new XElement(a+"name","架空の発表元")))).ToString();
  }
  static async Task Core(){
   var n=new DateTimeOffset(2020,1,1,9,0,0,TimeSpan.FromHours(9));
   var title="地震情報（架空サンプル）";
   Check(Reader.Read(F(n,"緊急地震速報","e")).Count==0,"EEW excluded");
   Check(Reader.Read(F(n,title,"a","これは訓練です")).Count==0,"drill excluded from atom content");
   Check(Reader.Read(F(n,"定期のお知らせ","a")).Count==0,"irrelevant title excluded");
   bool rejected=false;try{Reader.Read("<!DOCTYPE root><root/>");}catch{rejected=true;}Check(rejected,"unsafe XML rejected");
   rejected=false;try{Reader.Read("<html/>");}catch{rejected=true;}Check(rejected,"non-Atom rejected");
   var t=Reader.Read(F(n,title,"a"))[0];Check(!Reader.Fresh(t,n.AddMinutes(10))&&!Reader.Fresh(t,n.AddSeconds(-1))&&Reader.Fresh(t,n.AddSeconds(599)),"ten minute boundary and future timestamp");
   int mode=0,count=0;using(var r=new Reader((s,ct)=>{
    count++;if(mode==2)return Task.FromResult(new Packet{Same=true});
    if(mode==3&&s.Label=="気象"||mode==4)throw new IOException("fixture failure");
    return Task.FromResult(new Packet{Xml=F(n.AddSeconds(mode==0?0:65),title,mode==0?"a":"b"),Tag="\"x\""});
   })){
    var c=CancellationToken.None;
    Check((await r.Tick(n,c)).Count==0&&count==2&&r.Recent(n).Count()==1,"initial baseline quiet; two feeds deduplicated");
    await r.Tick(n.AddSeconds(64),c);Check(count==2,"no early fetch");
    mode=1;Check((await r.Tick(n.AddSeconds(65),c)).Count==1,"new event emitted only once");
    mode=2;Check((await r.Tick(n.AddSeconds(130),c)).Count==0&&r.Recent(n.AddSeconds(130)).Count()==1,"HTTP 304 preserves good baseline, no duplicate");
    mode=3;await r.Tick(n.AddSeconds(195),c);Check(r.Sources[0].Errors==1&&r.Sources[1].Errors==0,"partial failure distinguished");
    mode=4;await r.Tick(n.AddSeconds(260),c);Check(r.Sources.All(s=>s.Errors>0)&&!r.Recent(n.AddSeconds(260)).Any(),"disconnected state cannot claim current reports");
    Check((r.Sources[0].Next-n.AddSeconds(260)).TotalSeconds==130,"exponential backoff");
    mode=1;Check(!(await r.Tick(n.AddSeconds(390),c)).Any(),"recovery suppresses catch-up notifications");
   }
  }
  internal static int Run(string path){
   Directory.CreateDirectory(path);try{
    Core().GetAwaiter().GetResult();
    var instant=DateTimeOffset.Now.AddSeconds(-3);
    var r=new Reader((s,ct)=>Task.FromResult(new Packet{Xml=F(instant,"地震情報（架空サンプル）","fixture")}));
    using(var f=new MonitorWindow(r,true)){
     f.Opacity=0;f.ShowInTaskbar=false;Exception failure=null;
     f.TestViewReady+=()=>f.BeginInvoke(new Action(()=>{
      try{Check(f.IsHandleCreated&&f.Visible&&f.StatusText.Contains("動作確認")&&f.TitleText.Contains("架空サンプル")&&!f.NotifyOn,"actual WinForms entry: fixture, no push");
       using(var b=new Bitmap(f.ClientSize.Width,f.ClientSize.Height)){using(var frame=new Bitmap(f.Width,f.Height)){f.DrawToBitmap(frame,f.ClientRectangle.Size==frame.Size?f.ClientRectangle:new Rectangle(0,0,frame.Width,frame.Height));frame.Save(Path.Combine(path,"desktop-demo.png"),ImageFormat.Png);}}
      }catch(Exception ex){failure=ex;}finally{f.Quit();}
     }));Application.Run(f);if(failure!=null)throw failure;
     Check(!f.Visible,"test instance closed");
    }
    File.WriteAllLines(Path.Combine(path,"self-test.txt"),results);return 0;
   }catch(Exception ex){File.WriteAllText(Path.Combine(path,"self-test.txt"),string.Join("\r\n",results)+"\r\nFAIL: "+ex);return 1;}
  }
 }
}
