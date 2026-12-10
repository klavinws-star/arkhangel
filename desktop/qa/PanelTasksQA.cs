// External professional acceptance check; no global mouse/keyboard injection.
using System;
using System.IO;
using System.Diagnostics;
using System.Threading;
using System.Windows.Automation;
using System.Drawing;
using System.Drawing.Imaging;
using System.Runtime.InteropServices;
using System.Collections.Generic;
class PanelTasksQA {
 [DllImport("user32.dll")] static extern bool PrintWindow(IntPtr hwnd,IntPtr dc,uint flags);
 [DllImport("user32.dll")] static extern bool GetWindowRect(IntPtr hwnd,out Rect r);
 [StructLayout(LayoutKind.Sequential)] struct Rect {public int L,T,R,B;}
 static Process proc;static AutomationElement window;
 static int checks;
 static void Check(bool ok,string name){if(!ok)throw new IOException(name);checks++;Console.WriteLine("PASS "+name);}
 static void Wait(Func<bool> f,string name){var s=Stopwatch.StartNew();while(s.ElapsedMilliseconds<12000){try{if(f())return;}catch(ElementNotAvailableException){}Thread.Sleep(100);}throw new IOException("Timeout: "+name);}
 static AutomationElement Find(string name){
  var e=window.FindFirst(TreeScope.Descendants,new AndCondition(new PropertyCondition(AutomationElement.NameProperty,name),new PropertyCondition(AutomationElement.ControlTypeProperty,ControlType.Button)));
  if(e==null)throw new IOException("Missing button: "+name);
  if(e.Current.ProcessId!=proc.Id)throw new IOException("Wrong control owner");
  return e;
 }
 static bool Enabled(string name){return Find(name).Current.IsEnabled;}
 static void Click(string name){
  var e=Find(name);object p;
  if(!e.Current.IsEnabled||!e.TryGetCurrentPattern(InvokePattern.Pattern,out p))throw new IOException("Invoke unavailable: "+name);
  ((InvokePattern)p).Invoke();
 }
 static void Capture(string dest){
  Rect r;if(!GetWindowRect(proc.MainWindowHandle,out r)||r.R-r.L<300||r.B-r.T<300)throw new IOException("Invalid window bounds");
  using(var b=new Bitmap(r.R-r.L,r.B-r.T))using(var g=Graphics.FromImage(b)){
   IntPtr dc=g.GetHdc();try{if(!PrintWindow(proc.MainWindowHandle,dc,2))throw new IOException("PrintWindow failed");}finally{g.ReleaseHdc(dc);}
   b.Save(dest,ImageFormat.Png);
  }
 }
 [STAThread] static int Main(string[] a){
  if(a.Length!=3||File.Exists(a[2]))return 2;
  try{
   proc=Process.Start(new ProcessStartInfo(a[0],"--task-qa \""+a[1]+"\""){UseShellExecute=false});
   Wait(()=>{proc.Refresh();return !proc.HasExited&&proc.MainWindowHandle!=IntPtr.Zero;},"owned window");
   window=AutomationElement.FromHandle(proc.MainWindowHandle);
   Check(window.Current.ProcessId==proc.Id,"owned native window");
   Check(Enabled("Запустить задачи")&&!Enabled("Подключить клиент")&&!Enabled("Проверить файлы"),"initial controls deny unconnected actions");
   Click("Запустить задачи");Wait(()=>Enabled("Подключить клиент"),"manager ready");
   Check(!Enabled("Запустить задачи")&&Enabled("Остановить"),"manager lifecycle controls");
   Click("Подключить клиент");Wait(()=>Enabled("Проверить файлы"),"scoped client ready");
   Check(Enabled("Отозвать доступ"),"owner grant available");
   Click("Проверить файлы");Wait(()=>Enabled("Проверить файлы"),"inventory accepted");
   // Let the real lightweight native operation settle; independently verify the DB later.
   Thread.Sleep(1800);
   Click("Пауза очереди");Wait(()=>Enabled("Продолжить"),"pause response");
   Click("Проверить файлы");Wait(()=>Enabled("Проверить файлы"),"queued client work");
   Click("Отозвать доступ");Wait(()=>!Enabled("Проверить файлы")&&Enabled("Остановить"),"revocation response");
   Check(!Enabled("Проверить файлы")&&!Enabled("Подключить клиент")&&!Enabled("Отозвать доступ"),"revoked client cannot submit or reconnect");
   Capture(a[2]);Check(File.Exists(a[2]),"owned window screenshot");
   Click("Остановить");Wait(()=>Enabled("Запустить задачи"),"stopped manager");
   Check(!Enabled("Проверить файлы")&&!Enabled("Остановить"),"stopped controls");
   ((WindowPattern)window.GetCurrentPattern(WindowPattern.Pattern)).Close();
   Check(proc.WaitForExit(5000)&&proc.ExitCode==0,"graceful panel close");
   Console.WriteLine("PASS external UIA checks "+checks);return 0;
  }catch(Exception e){
   Console.Error.WriteLine(e.Message);
   // Try normal owner stop/close only; do not terminate unrelated processes.
   try{if(proc!=null&&!proc.HasExited&&window!=null){
    if(Enabled("Остановить")){Click("Остановить");Wait(()=>Enabled("Запустить задачи"),"cleanup stop");}
    ((WindowPattern)window.GetCurrentPattern(WindowPattern.Pattern)).Close();proc.WaitForExit(5000);
   }}catch{Console.Error.WriteLine("Cleanup unconfirmed; owned panel PID "+proc.Id);}
   return 1;
  }
 }
}
