using System.Diagnostics;
using System.IO;
using System.Linq;
using System.Text;
using System.Text.Json;
using System.Security.Cryptography;
using System.Windows.Automation;
using System.Runtime.InteropServices;
using System.Drawing;
using System.Drawing.Imaging;
class QA {
 [DllImport("user32.dll")] static extern bool PrintWindow(IntPtr h,IntPtr dc,uint flags);
 [DllImport("user32.dll")] static extern bool GetWindowRect(IntPtr h,out RECT r);
 [DllImport("user32.dll")] static extern bool SetWindowPos(IntPtr h,IntPtr after,int x,int y,int cx,int cy,uint flags);
 [DllImport("user32.dll")] static extern uint GetDpiForWindow(IntPtr h);
 [StructLayout(LayoutKind.Sequential)] struct RECT {public int L,T,R,B;}
 static List<string> passed=new();static Process? proc;static AutomationElement? window;static string exe="",root="",ev="";
 static void Check(string n,bool b){if(!b)throw new Exception(n);passed.Add(n);Console.WriteLine("PASS "+n);}
 static void Wait(Func<bool> f,int ms=15000){var clock=Stopwatch.StartNew();Exception? last=null;while(clock.ElapsedMilliseconds<ms){try{if(f())return;}catch(Exception e){last=e;}Thread.Sleep(60);}throw new Exception("UI wait expired",last);}
 static void Start(){var p=new ProcessStartInfo(exe){ArgumentList={root}};p.Environment.Remove("WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS");proc=Process.Start(p)!;Wait(()=>{proc.Refresh();return proc.MainWindowHandle!=IntPtr.Zero;},30000);window=AutomationElement.FromHandle(proc.MainWindowHandle);Wait(()=>Find("left")!=null);Check("actual native Wails HWND",window.Current.ProcessId==proc.Id);}
 static AutomationElement Find(string id)=>window!.FindFirst(TreeScope.Descendants,new PropertyCondition(AutomationElement.AutomationIdProperty,id))??throw new Exception("Missing "+id);
 static IEnumerable<AutomationElement> Desc(AutomationElement a)=>a.FindAll(TreeScope.Descendants,Condition.TrueCondition).Cast<AutomationElement>();
 static string Content(string id)=>string.Join(" ",Desc(Find(id)).Select(x=>x.Current.Name));
 static void Set(string id,string s)=>((ValuePattern)Find(id).GetCurrentPattern(ValuePattern.Pattern)).SetValue(s);
 static string Get(string id)=>((ValuePattern)Find(id).GetCurrentPattern(ValuePattern.Pattern)).Current.Value;
 static void Click(string id){var el=Find(id);if(el.TryGetCurrentPattern(InvokePattern.Pattern,out var invoke))((InvokePattern)invoke).Invoke();else if(el.TryGetCurrentPattern(TogglePattern.Pattern,out var toggle))((TogglePattern)toggle).Toggle();else throw new Exception("No clickable pattern "+id);}
 static void Capture(string name){var h=proc!.MainWindowHandle;GetWindowRect(h,out var r);using var b=new Bitmap(r.R-r.L,r.B-r.T);using var g=Graphics.FromImage(b);var dc=g.GetHdc();try{if(!PrintWindow(h,dc,2))throw new Exception("PrintWindow failed");}finally{g.ReleaseHdc(dc);}b.Save(Path.Combine(ev,name),ImageFormat.Png);}
 static void Close(){proc!.CloseMainWindow();if(!proc.WaitForExit(15000))throw new Exception("Close timeout");Check("owned native process exited",proc.ExitCode==0);proc.Dispose();proc=null;}
 static string[] Reports()=>Directory.GetFiles(root,"delta-*.json");
 static string Reconstruct(JsonElement data,string k)=>string.Concat(data.GetProperty("rows").EnumerateArray().Select(r=>r.GetProperty(k).GetString()));
 static void Archive(){Click("historyBtn");Wait(()=>Desc(Find("historyRows")).Any(x=>x.Current.ControlType==ControlType.Button));var button=Desc(Find("historyRows")).First(x=>x.Current.ControlType==ControlType.Button);((InvokePattern)button.GetCurrentPattern(InvokePattern.Pattern)).Invoke();}
 [STAThread] static int Main(string[] args){Console.OutputEncoding=Encoding.UTF8;exe=Path.GetFullPath(args[0]);ev=Path.GetFullPath(args[1]);root=Path.Combine(Path.GetTempPath(),"delta-qa-"+Guid.NewGuid().ToString("N"));Directory.CreateDirectory(root);
 try{
 Start();Thread.Sleep(1200);Capture("empty.png");Click("sample");Thread.Sleep(300);if(Get("left").Length<50)Click("sample");Wait(()=>Get("left").Length>50);string left=Get("left").Replace("\r\n","\n"),right=Get("right").Replace("\r\n","\n");Click("compare");Wait(()=>Find("export").Current.IsEnabled);Check("actual Go compare through native WebView UI",Content("rows").Contains("Опубликовать"));Capture("desktop.png");
 Click("changed");Wait(()=>!Content("rows").Contains("План разработки"));Check("changed-only filter excludes equal line",true);Set("search","zz-no-result");Wait(()=>Content("rows").Contains("Нет подходящих"));Check("search empty result",true);Set("search","");Click("all");
 Click("export");Wait(()=>Reports().Length==1);var file=Reports()[0];var raw=File.ReadAllBytes(file);using var doc=JsonDocument.Parse(raw);var data=doc.RootElement;Check("actual report filename equals SHA256",Path.GetFileName(file)=="delta-"+Convert.ToHexString(SHA256.HashData(raw)).ToLowerInvariant()+".json");Check("report reconstructs both texts",Reconstruct(data,"left")==left&&Reconstruct(data,"right")==right);Click("export");Thread.Sleep(250);Check("repeat export single report",Reports().Length==1);
 Set("left","Changed draft");Wait(()=>!Find("export").Current.IsEnabled);Check("dirty input disables export",true);
 Set("left","Старое\n<script>\n");Set("right","Новое\n<script>\n");Click("compare");Wait(()=>Find("export").Current.IsEnabled);Check("HTML visible as literal text",Content("rows").Contains("<script>"));
 // Actual bounded non-overlapping input, no artificial sleep in worker.
 string Large(string s)=>string.Concat(Enumerable.Range(0,6000).Select(i=>$"{s} {i:D4} {i*17}\n"));
 Set("left",Large("left"));Set("right",Large("right"));Wait(()=>!Find("export").Current.IsEnabled);Click("compare");
 Wait(()=>Find("export").Current.IsEnabled,15000);Check("large comparison rendered",Find("next").Current.IsEnabled);Capture("large.png");Click("export");Thread.Sleep(600);if(Reports().Length<2)Click("export");Wait(()=>Reports().Length==2);var largeFile=Reports().Single(x=>x!=file);using var ld=JsonDocument.Parse(File.ReadAllBytes(largeFile));Check("real 6000+6000 comparison counts",ld.RootElement.GetProperty("added").GetInt32()==6000&&ld.RootElement.GetProperty("removed").GetInt32()==6000);Check("pagination available",Find("next").Current.IsEnabled);Click("next");Wait(()=>Find("prev").Current.IsEnabled);Check("second page actual rows",true);Set("search","left 5999");Wait(()=>Content("rows").Contains("left 5999"));Check("search across entire result",true);Set("search","");
 Click("historyBtn");string archivedID=Path.GetFileNameWithoutExtension(file).Substring(6);Wait(()=>Find("open-"+archivedID).Current.IsEnabled);Capture("archive.png");Click("open-"+archivedID);Wait(()=>Get("left").Replace("\r\n","\n")==left);Check("archive restores exact earlier report",true);
 SetWindowPos(proc!.MainWindowHandle,IntPtr.Zero,0,0,820,570,0x0002|0x0004|0x0010);Thread.Sleep(500);GetWindowRect(proc.MainWindowHandle,out var r);Check("actual compact native size",r.R-r.L<=850);Capture("compact.png");var dpi=GetDpiForWindow(proc.MainWindowHandle);
 Close();Check("graceful exit removes owner lock",!File.Exists(Path.Combine(root,"owner.lock")));Start();Thread.Sleep(1200);Click("historyBtn");Wait(()=>Find("open-"+archivedID).Current.IsEnabled&&Find("open-"+Path.GetFileNameWithoutExtension(largeFile).Substring(6)).Current.IsEnabled);Check("restart sees both saved reports",true);Click("open-"+archivedID);Wait(()=>Get("left").Replace("\r\n","\n")==left);Check("restart restores exact original report",true);Close();
 File.WriteAllText(Path.Combine(ev,"ui-tests.json"),JsonSerializer.Serialize(new{passed,dpi,method="external Windows UI Automation against real Wails WebView2 HWND; PrintWindow owned HWND; no debug port or global keyboard injection"},new JsonSerializerOptions{WriteIndented=true}));return 0;
 }catch(Exception e){Console.Error.WriteLine(e);try{if(proc!=null&&!proc.HasExited)Capture("failure.png");}catch{}return 1;}finally{if(proc!=null&&!proc.HasExited){proc.CloseMainWindow();if(!proc.WaitForExit(3000)){proc.Kill();proc.WaitForExit();}}}}
}