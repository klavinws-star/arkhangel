using System.Diagnostics;
using System.IO;
using System.Text.Json;
using System.Windows.Automation;
using System.Runtime.InteropServices;
using System.Drawing;
using System.Drawing.Imaging;
class QA {
 [DllImport("user32.dll")] static extern bool PrintWindow(IntPtr h,IntPtr dc,uint flags);
 [DllImport("user32.dll")] static extern bool GetWindowRect(IntPtr h,out RECT r);
 [DllImport("user32.dll")] static extern uint GetDpiForWindow(IntPtr h);
 [StructLayout(LayoutKind.Sequential)] struct RECT {public int L,T,R,B;}
 static List<string> passed=new();static Process? proc;static AutomationElement? window;static string exe="",root="",ev="";
 static void Check(string n,bool b){if(!b)throw new Exception(n);passed.Add(n);Console.WriteLine("PASS "+n);}
 static void Wait(Func<bool> f){for(int i=0;i<100;i++){if(f())return;Thread.Sleep(100);}throw new Exception("UI wait expired");}
 static void Start(){proc=Process.Start(new ProcessStartInfo(exe){ArgumentList={root}})!;Wait(()=>{proc.Refresh();return proc.MainWindowHandle!=IntPtr.Zero;});window=AutomationElement.FromHandle(proc.MainWindowHandle);}
 static AutomationElement Find(string id)=>window!.FindFirst(TreeScope.Descendants,new PropertyCondition(AutomationElement.AutomationIdProperty,id))??throw new Exception("Missing "+id);
 static void Set(string id,string s)=>((ValuePattern)Find(id).GetCurrentPattern(ValuePattern.Pattern)).SetValue(s);
 static string Get(string id)=>((ValuePattern)Find(id).GetCurrentPattern(ValuePattern.Pattern)).Current.Value;
 static void Click(string id){((InvokePattern)Find(id).GetCurrentPattern(InvokePattern.Pattern)).Invoke();Thread.Sleep(250);}
 static void Capture(string name){var h=proc!.MainWindowHandle;GetWindowRect(h,out var r);using var b=new Bitmap(r.R-r.L,r.B-r.T);using var g=Graphics.FromImage(b);var dc=g.GetHdc();try{if(!PrintWindow(h,dc,2))throw new Exception("PrintWindow failed");}finally{g.ReleaseHdc(dc);}b.Save(Path.Combine(ev,name),ImageFormat.Png);}
 static JsonElement[] Rows()=>JsonSerializer.Deserialize<JsonElement[]>(File.ReadAllText(Path.Combine(root,"notes.json")))!;
 static void Close(){((WindowPattern)window!.GetCurrentPattern(WindowPattern.Pattern)).Close();if(!proc!.WaitForExit(5000))throw new Exception("Close timeout");}
 [STAThread] static int Main(string[] args){exe=Path.GetFullPath(args[0]);ev=Path.GetFullPath(args[1]);root=Path.Combine(Path.GetTempPath(),"desknotes-ui-"+Guid.NewGuid().ToString("N"));Directory.CreateDirectory(root);
 try{
 var start=new ProcessStartInfo(exe);start.ArgumentList.Add("--selftest");start.ArgumentList.Add(root);using(var p=Process.Start(start)!){p.WaitForExit();Check("store selftest process exit",p.ExitCode==0);}File.Copy(Path.Combine(root,"store-results.json"),Path.Combine(ev,"store-results.json"),true);
 Start();Check("native HWND and WPF automation",window!.Current.ProcessId==proc!.Id);
 Set("TitleBox","План мастерской");Set("BodyBox","Проверить материалы и подготовить образцы.\r\n\r\n1. Составить список задач.\r\n2. Согласовать следующий этап.");Click("SaveNote");Wait(()=>File.Exists(Path.Combine(root,"notes.json")));Check("UI save persisted actual file",Rows().Length==1);
 Click("NewNote");Set("TitleBox","Идеи интерфейса");Set("BodyBox","Светлый редактор, ясная типографика, минимальное число действий.");Click("SaveNote");Check("second UI note persisted",Rows().Length==2);
 Set("Search","nonexistent");Thread.Sleep(200);Check("search filters actual list",Find("Notes").FindAll(TreeScope.Children,Condition.TrueCondition).Count==0);Set("Search","");
 Click("ExportNote");Check("native export actual txt",Directory.GetFiles(root,"note-*.txt").Length==1);
 Set("BodyBox","Updated synthetic body");Click("NewNote");Check("unsaved edit not discarded",Get("BodyBox")=="Updated synthetic body");
 Click("SaveNote");Set("TitleBox"," ");Click("SaveNote");Check("invalid save retains previous disk state",Rows().Any(x=>x.GetProperty("Title").GetString()=="Идеи интерфейса"));Click("Discard");Check("explicit discard restores saved title",Get("TitleBox")=="Идеи интерфейса");
 Capture("desktop.png");var transform=(TransformPattern)window.GetCurrentPattern(TransformPattern.Pattern);transform.Resize(760,520);Thread.Sleep(350);Check("native resize",window.Current.BoundingRectangle.Width<=810);Check("compact editor usable height",Find("BodyBox").Current.BoundingRectangle.Height>=100);Capture("compact.png");
 var dpi=GetDpiForWindow(proc.MainWindowHandle);Close();Check("graceful close releases process",proc.HasExited);
 Start();Check("reopen saved content",Get("BodyBox")=="Updated synthetic body");Close();
 File.WriteAllText(Path.Combine(ev,"ui-results.json"),JsonSerializer.Serialize(new{passed,dpi,method="external Windows UI Automation; PrintWindow owned HWND; no global clipboard or physical keyboard injection"},new JsonSerializerOptions{WriteIndented=true}));return 0;
 }catch(Exception e){Console.Error.WriteLine(e);return 1;}finally{if(proc!=null&&!proc.HasExited){proc.Kill();proc.WaitForExit();}}}
}