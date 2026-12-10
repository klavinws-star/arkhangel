using System;
using System.IO;
using System.Diagnostics;
using System.Threading;
using System.Windows.Automation;
class LocalPluginPanelQA {
 static Process proc;static AutomationElement window;
 static void Wait(Func<bool> f){var sw=Stopwatch.StartNew();while(sw.ElapsedMilliseconds<12000){try{if(f())return;}catch(ElementNotAvailableException){}Thread.Sleep(100);}throw new IOException("Owner panel readiness unconfirmed");}
 static AutomationElement Find(string name){
  var e=window.FindFirst(TreeScope.Descendants,new AndCondition(new PropertyCondition(AutomationElement.NameProperty,name),new PropertyCondition(AutomationElement.ControlTypeProperty,ControlType.Button)));
  if(e==null||e.Current.ProcessId!=proc.Id)throw new IOException("Owned button unavailable: "+name);
  return e;
 }
 static bool Enabled(string name){return Find(name).Current.IsEnabled;}
 static void Click(string name){var e=Find(name);object p;if(!e.Current.IsEnabled||!e.TryGetCurrentPattern(InvokePattern.Pattern,out p))throw new IOException("Button unavailable");((InvokePattern)p).Invoke();}
 [STAThread] static int Main(string[] a){
  try{
   if(a.Length!=3)return 2;
   if(a[0]=="start")proc=Process.Start(new ProcessStartInfo(a[1],"--task-qa \""+a[2]+"\""){UseShellExecute=false});
   else{proc=Process.GetProcessById(Int32.Parse(a[2]));if(!String.Equals(proc.MainModule.FileName,a[1],StringComparison.OrdinalIgnoreCase))throw new IOException("Wrong owned process");}
   Wait(()=>{proc.Refresh();return !proc.HasExited&&proc.MainWindowHandle!=IntPtr.Zero;});
   window=AutomationElement.FromHandle(proc.MainWindowHandle);if(window.Current.ProcessId!=proc.Id)throw new IOException("Wrong window");
   if(a[0]=="start"){
    Click("Запустить задачи");Wait(()=>Enabled("Подключить клиент"));
    Click("Подключить клиент");Wait(()=>Enabled("Отозвать доступ"));
    Console.WriteLine("PASS owner controls started and issued local grant; PID="+proc.Id);
   }else if(a[0]=="pause"){Click("Пауза очереди");Wait(()=>Enabled("Продолжить"));}
   else if(a[0]=="resume"){Click("Продолжить");Wait(()=>Enabled("Пауза очереди"));}
   else if(a[0]=="stop"){Click("Остановить");Wait(()=>Enabled("Запустить задачи"));((WindowPattern)window.GetCurrentPattern(WindowPattern.Pattern)).Close();if(!proc.WaitForExit(5000))throw new IOException("Panel close unconfirmed");}
   else return 2;
   return 0;
  }catch(Exception e){Console.Error.WriteLine(e.Message);if(proc!=null)Console.Error.WriteLine("Owned panel PID="+proc.Id);return 1;}
 }
}
