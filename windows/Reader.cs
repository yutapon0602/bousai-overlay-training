using System;
using System.Net;
using System.Net.Http;
using System.Threading;
using System.Threading.Tasks;
using System.Linq;
using System.Xml;
using System.Xml.Linq;
using System.Text.RegularExpressions;
using System.Collections.Generic;
using System.IO;

namespace LiveShield {
 internal class Head {
  public string Id, Title, Office;
  public DateTimeOffset At;
 }
 internal class Packet {
  public bool Same; public string Xml, Tag; public DateTimeOffset? Modified;
 }
 internal class Source {
  public readonly string Label,Url;
  public DateTimeOffset Next=DateTimeOffset.MinValue, Checked=DateTimeOffset.MinValue, LastGood=DateTimeOffset.MinValue;
  public List<Head> Items=new List<Head>();
  public int Errors; public string Tag; public DateTimeOffset? Modified;
  public Source(string label,string fn){ Label=label; Url="https://www.data.jma.go.jp/developer/xml/feed/"+fn+".xml"; }
 }
 internal class Reader : IDisposable {
  public Source[] Sources={new Source("気象","extra"),new Source("地震・火山","eqvol")};
  HttpClient http;
  readonly Func<Source,CancellationToken,Task<Packet>> fetch;
  internal Reader(Func<Source,CancellationToken,Task<Packet>> custom=null){
   if(custom!=null){fetch=custom;return;}
   http=new HttpClient(new HttpClientHandler{AllowAutoRedirect=false,UseCookies=false,AutomaticDecompression=DecompressionMethods.GZip|DecompressionMethods.Deflate});
   http.Timeout=TimeSpan.FromSeconds(12);http.MaxResponseContentBufferSize=2*1024*1024;
   http.DefaultRequestHeaders.UserAgent.ParseAdd("LiveShield-Desktop/1.0");fetch=Internet;
  }
  async Task<Packet> Internet(Source s,CancellationToken ct){
   using(var req=new HttpRequestMessage(HttpMethod.Get,s.Url)){
    if(s.Tag!=null) req.Headers.TryAddWithoutValidation("If-None-Match",s.Tag);
    if(s.Modified.HasValue) req.Headers.IfModifiedSince=s.Modified;
    using(var res=await http.SendAsync(req,ct)){
     if(res.StatusCode==HttpStatusCode.NotModified)return new Packet{Same=true};
     res.EnsureSuccessStatusCode();return new Packet{Xml=await res.Content.ReadAsStringAsync(),Tag=res.Headers.ETag==null?null:res.Headers.ETag.ToString(),Modified=res.Content.Headers.LastModified};
    }
   }
  }
  static readonly XNamespace atom="http://www.w3.org/2005/Atom";
  static string Small(string x,int n){x=Regex.Replace(x??"","[\\p{C}\\s]+"," ").Trim();return x.Length>n?x.Substring(0,n):x;}
  public static List<Head> Read(string x){
   var settings=new XmlReaderSettings{DtdProcessing=DtdProcessing.Prohibit,XmlResolver=null,MaxCharactersInDocument=2*1024*1024};
   XDocument doc;using(var r=XmlReader.Create(new StringReader(x),settings))doc=XDocument.Load(r);
   if(doc.Root==null||doc.Root.Name!=atom+"feed")throw new InvalidDataException("Atom feed required");
   var rows=new List<Head>();
   foreach(var e in doc.Root.Elements(atom+"entry")){
    DateTimeOffset t;string title=Small((string)e.Element(atom+"title"),160),id=Small((string)e.Element(atom+"id"),1000);
    string content=(string)e.Element(atom+"content")??"",summary=(string)e.Element(atom+"summary")??"";
    if(id.Length==0||!DateTimeOffset.TryParse((string)e.Element(atom+"updated"),System.Globalization.CultureInfo.InvariantCulture,System.Globalization.DateTimeStyles.AssumeUniversal,out t))continue;
    if(Regex.IsMatch(title+" "+content+" "+summary,"緊急地震速報|訓練|試験|テスト"))continue;
    if(!Regex.IsMatch(title,"震度速報|震源|地震情報|津波|気象警報|特別警報|気象防災速報|土砂災害警戒情報|噴火警報"))continue;
    rows.Add(new Head{Id=id,Title=title,At=t,Office=Small((string)e.Elements(atom+"author").Elements(atom+"name").FirstOrDefault(),60)});
   }
   return rows.OrderByDescending(h=>h.At).Take(256).ToList();
  }
  public static bool Fresh(Head x,DateTimeOffset n){return n>=x.At && n-x.At<TimeSpan.FromMinutes(10);}
  public IEnumerable<Head> Recent(DateTimeOffset n){return Sources.Where(s=>s.Errors==0&&s.LastGood!=DateTimeOffset.MinValue&&(n-s.LastGood).TotalMinutes<3).SelectMany(s=>s.Items).Where(h=>Fresh(h,n)).GroupBy(h=>h.Id).Select(g=>g.OrderByDescending(h=>h.At).First()).OrderByDescending(h=>h.At);}
  public async Task<List<Head>> Tick(DateTimeOffset now,CancellationToken ct){
   var news=new List<Head>();
   foreach(var s in Sources){
    ct.ThrowIfCancellationRequested();
    if(now<s.Next && now>=s.Checked)continue;
    bool established=s.LastGood!=DateTimeOffset.MinValue&&s.Errors==0&&now>=s.LastGood&&(now-s.LastGood).TotalMinutes<3;
    s.Checked=now;
    try{
     Packet p=await fetch(s,ct);ct.ThrowIfCancellationRequested();
     if(p.Same){if(s.LastGood==DateTimeOffset.MinValue)throw new InvalidDataException("No baseline");}
     else{var rows=Read(p.Xml);var known=new HashSet<string>(s.Items.Select(i=>i.Id+"|"+i.At.UtcTicks));
      if(established)news.AddRange(rows.Where(h=>Fresh(h,now)&&!known.Contains(h.Id+"|"+h.At.UtcTicks)));
      s.Items=rows;s.Tag=p.Tag;s.Modified=p.Modified;}
     s.Errors=0;s.LastGood=now;s.Next=now.AddSeconds(65);
    }catch(Exception){ct.ThrowIfCancellationRequested();s.Errors=Math.Min(s.Errors+1,6);s.Next=now.AddSeconds(Math.Min(900,65*(1<<(s.Errors-1))));}
   }
   return news.GroupBy(h=>h.Id).Select(g=>g.First()).OrderByDescending(h=>h.At).ToList();
  }
  public void Dispose(){if(http!=null)http.Dispose();}
 }
}
