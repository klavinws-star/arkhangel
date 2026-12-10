using System;
using System.IO;
using System.Diagnostics;
using System.Security.Cryptography;
using System.Text.RegularExpressions;
using System.Threading;
using System.Net;
using System.Collections.Generic;
using System.Web.Script.Serialization;

namespace Arkhangel.QA {
 // Local owner-shell candidate. Owns only the process it explicitly starts.
 internal sealed partial class QaManagerSession : IDisposable {
  readonly object gate=new object();
  readonly List<FileStream> held=new List<FileStream>();
  Process child; string url,code,ownerConfigPath; bool ready,started;
  static string Absolute(string s){
   if(String.IsNullOrEmpty(s)||!Path.IsPathRooted(s)||s.IndexOf('"')>=0||Path.GetFullPath(s)!=s)throw new IOException("Exact absolute path required");
   return s;
  }
  static string Q(string s){return "\""+s+"\"";}
  void Hold(string path,string pin){
   var f=new FileStream(path,FileMode.Open,FileAccess.Read,FileShare.Read);
   try{
    if(pin!=null){using(var h=SHA256.Create()){if(BitConverter.ToString(h.ComputeHash(f)).Replace("-","").ToLowerInvariant()!=pin)throw new IOException("Reviewed SHA-256 mismatch");}}
    held.Add(f);
   }catch{f.Dispose();throw;}
  }
  void Release(){foreach(var f in held)f.Dispose();held.Clear();}
  internal bool Running {get{return child!=null&&started&&!child.HasExited;}}
  internal string Url {get{lock(gate)return ready?url:null;}}
  internal string Code {get{lock(gate)return ready?code:null;}}
  internal void Start(string config,bool localOwner=false){
   if(Running)throw new IOException("Manager already owned");ResetClient();
   if(child!=null){child.Dispose();child=null;}started=false;Release();
   lock(gate){url=code=null;ready=false;}
   var c=new JavaScriptSerializer().Deserialize<Dictionary<string,string>>(File.ReadAllText(Absolute(config)));
      if(c==null||!(c.Count==5||c.Count==8||c.Count==9)||(localOwner&&c.Count!=5))throw new IOException("Invalid owner configuration");
   foreach(string k in new[]{"node","nodeSha256","launcher","launcherSha256","managerConfig"})if(!c.ContainsKey(k))throw new IOException("Missing configuration");
   if(c.Count>=8)foreach(string k in new[]{"desktop","desktopSha256","desktopHome"})if(!c.ContainsKey(k))throw new IOException("Missing local link configuration");
   if(c.Count==9&&(!c.ContainsKey("pluginPipe")||!Regex.IsMatch(c["pluginPipe"],"^arkhangel-task-[a-f0-9]{32}$")))throw new IOException("Invalid plugin configuration");ownerConfig=c;ownerConfigPath=config;
   string node=Absolute(c["node"]),launcher=Absolute(c["launcher"]),manager=Absolute(c["managerConfig"]);
   if(!Regex.IsMatch(c["nodeSha256"],"^[a-f0-9]{64}$")||!Regex.IsMatch(c["launcherSha256"],"^[a-f0-9]{64}$"))throw new IOException("Reviewed pins required");
   try{
    Hold(node,c["nodeSha256"]);Hold(launcher,c["launcherSha256"]);Hold(manager,null);
    if(localOwner)ValidateLocalManagerConfig(manager);
    var p=new ProcessStartInfo(node,Q(launcher)+" "+Q(manager)+" --managed-stdio"){UseShellExecute=false,CreateNoWindow=true,RedirectStandardInput=true,RedirectStandardOutput=true,RedirectStandardError=true,WorkingDirectory=Path.GetDirectoryName(launcher)};
    p.EnvironmentVariables.Clear();
    foreach(string k in new[]{"SystemRoot","WINDIR","SystemDrive","TEMP","TMP","OS","PROCESSOR_ARCHITECTURE","NUMBER_OF_PROCESSORS","USERPROFILE","LOCALAPPDATA","APPDATA"}){var v=Environment.GetEnvironmentVariable(k);if(v!=null)p.EnvironmentVariables[k]=v;}
    child=new Process{StartInfo=p};
    child.OutputDataReceived+=delegate(object sender,DataReceivedEventArgs e){
     if(e.Data==null)return;lock(gate){
      var m=Regex.Match(e.Data,@"^ARKHANGEL local QA: (http://127\.0\.0\.1:[0-9]{1,5})$");
      if(m.Success){Uri u;if(Uri.TryCreate(m.Groups[1].Value,UriKind.Absolute,out u)&&u.Port>0&&u.Port<=65535)url=u.GetLeftPart(UriPartial.Authority);}
      m=Regex.Match(e.Data,@"^Owner session code \(local only\): ([a-f0-9]{64})$");
      if(m.Success)code=m.Groups[1].Value;ready=url!=null&&code!=null;
     }
    };
    child.ErrorDataReceived+=delegate{}; // Drain; never publish session output.
    if(!child.Start())throw new IOException("Manager launch failed");started=true;
    child.BeginOutputReadLine();child.BeginErrorReadLine();
   }catch{if(!Running){if(child!=null)child.Dispose();child=null;started=false;Release();}throw;}
  }
  internal void WaitReady(int ms){
   var sw=Stopwatch.StartNew();
   while(sw.ElapsedMilliseconds<ms){if(!Running)throw new IOException("Manager exited");if(Url!=null)return;Thread.Sleep(40);}
   throw new IOException("Manager readiness unconfirmed");
  }
  internal string Status(){
   string u=Url,s=Code;if(!Running||u==null||s==null)throw new IOException("Not connected");
   var r=(HttpWebRequest)WebRequest.Create(u+"/api/tasks");r.Proxy=null;r.AllowAutoRedirect=false;r.Timeout=3000;r.ReadWriteTimeout=3000;r.Headers[HttpRequestHeader.Authorization]="Bearer "+s;
   using(var response=(HttpWebResponse)r.GetResponse())using(var stream=response.GetResponseStream())using(var reader=new StreamReader(stream)){
    char[] buffer=new char[4096];var raw=new System.Text.StringBuilder();int n;
    while((n=reader.Read(buffer,0,buffer.Length))>0){if(raw.Length+n>2097152)throw new IOException("Status too large");raw.Append(buffer,0,n);}
    var d=new JavaScriptSerializer().Deserialize<Dictionary<string,object>>(raw.ToString());
    var h=(Dictionary<string,object>)d["health"];var a=(Dictionary<string,object>)h["admission"];
    return "Connected | owned: "+h["activeOwned"]+" | review: "+h["reviewRequired"]+" | free MiB: "+a["freeMiB"]+" | cap: "+a["limit"];
   }
  }
  internal bool Stop(bool eof=false){
   try{RevokeClient();}catch{} // Manager shutdown remains the authoritative fallback.
   if(child==null||!started){if(child!=null)child.Dispose();child=null;started=false;Release();return true;}
   if(Running){
    try{if(eof)child.StandardInput.Close();else{child.StandardInput.WriteLine("quit");child.StandardInput.Flush();}}catch(IOException){}catch(InvalidOperationException){}
    if(!child.WaitForExit(20000))return false;
   }
   child.WaitForExit();bool ok=child.ExitCode==0;child.Dispose();child=null;started=false;Release();
   lock(gate){url=code=null;ready=false;}
   try{RevokeClient();}catch{return false;}return ok;
  }
  public void Dispose(){if(ClientRunning)throw new IOException("Owned client still running");if(Running)throw new IOException("Owned manager still running; stop explicitly");ResetClient();if(child!=null)child.Dispose();Release();}
 }
}
