using System;
using System.IO;
using Microsoft.Win32;
namespace Arkhangel {
internal static class PanelStartup {
 const string RunKey=@"Software\Microsoft\Windows\CurrentVersion\Run";
 const string ValueName="Arkhangel Device Panel";
 internal static string Command(string dir){return "\""+Path.Combine(dir,"ArkhangelPanel.exe")+"\"";}
 internal static bool Enabled(string dir){
  using(var key=Registry.CurrentUser.OpenSubKey(RunKey)){
   return key!=null&&String.Equals(key.GetValue(ValueName) as string,Command(dir),StringComparison.OrdinalIgnoreCase);
  }
 }
 internal static void Set(string dir,bool enabled){
  using(var key=Registry.CurrentUser.CreateSubKey(RunKey)){
   var current=key.GetValue(ValueName);
   if(current!=null&&!String.Equals(current as string,Command(dir),StringComparison.OrdinalIgnoreCase)){
    if(enabled)throw new IOException("Автозапуск уже настроен для другой установки.");
    return;
   }
   if(enabled)key.SetValue(ValueName,Command(dir),RegistryValueKind.String);
   else if(current!=null)key.DeleteValue(ValueName,false);
  }
 }
}
}
