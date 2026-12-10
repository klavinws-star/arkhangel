using System;
using System.IO;
using System.Diagnostics;
using System.Security.Cryptography;
using System.Text;
using System.Text.RegularExpressions;
using System.Threading;
using System.Net;
using System.Collections.Generic;
using System.Web.Script.Serialization;

namespace Arkhangel.QA {
 internal sealed partial class QaManagerSession {
  Process ai; FileStream aiFile; int aiSeq; bool aiStarted,grantIssued,grantRevoked,clientFault;
  Dictionary<string,string> ownerConfig;
  string inventoryRequestId; bool inventoryDedupe;
  internal bool ClientRunning {get{return ai!=null&&aiStarted&&!ai.HasExited;}}
  internal bool ClientGrantIssued {get{return grantIssued;}}
  internal bool ClientGrantRevoked {get{return grantRevoked;}}
  internal bool ClientUsable {get{return ClientRunning&&!clientFault;}}
  internal bool ClientConfigured {get{return ownerConfig!=null&&ownerConfig.ContainsKey("desktop");}}
  internal bool CanAttach {get{return ClientConfigured&&Running&&!grantIssued&&!ClientRunning;}}
  static Dictionary<string,object> Dict(object value){var d=value as Dictionary<string,object>;if(d==null)throw new IOException("Invalid response");return d;}
  static string Field(Dictionary<string,object> value,string key){var s=value[key] as string;if(String.IsNullOrEmpty(s))throw new IOException("Missing response field");return s;}
  static string HashFile(string file){using(var f=File.OpenRead(file))using(var h=SHA256.Create()){return BitConverter.ToString(h.ComputeHash(f)).Replace("-","").ToLowerInvariant();}}
  static JavaScriptSerializer Serializer(){return new JavaScriptSerializer{MaxJsonLength=2097152};}
  internal Dictionary<string,object> OwnerRequest(string route,Dictionary<string,object> body=null){
   string u=Url,s=Code;if(!Running||u==null||s==null)throw new IOException("Owner not connected");
   var r=(HttpWebRequest)WebRequest.Create(u+route);r.Proxy=null;r.AllowAutoRedirect=false;r.Timeout=3000;r.ReadWriteTimeout=3000;r.Headers[HttpRequestHeader.Authorization]="Bearer "+s;
   if(body!=null){var b=Encoding.UTF8.GetBytes(Serializer().Serialize(body));r.Method="POST";r.ContentType="application/json";r.Headers["Origin"]=u;r.ContentLength=b.Length;using(var w=r.GetRequestStream())w.Write(b,0,b.Length);}
   using(var response=(HttpWebResponse)r.GetResponse())using(var stream=response.GetResponseStream())using(var reader=new StreamReader(stream)){
    char[] buffer=new char[4096];var raw=new StringBuilder();int n;
    while((n=reader.Read(buffer,0,buffer.Length))>0){if(raw.Length+n>2097152)throw new IOException("Response too large");raw.Append(buffer,0,n);}
    return Serializer().Deserialize<Dictionary<string,object>>(raw.ToString());
   }
  }
  static Dictionary<string,object> Empty(){return new Dictionary<string,object>();}
  Dictionary<string,object> Rpc(string method,object parameters){
   if(!ClientUsable)throw new IOException("Local client unavailable");
   int id=++aiSeq;
   var msg=new Dictionary<string,object>{{"jsonrpc","2.0"},{"id",id},{"method",method},{"params",parameters}};
   ai.StandardInput.WriteLine(Serializer().Serialize(msg));ai.StandardInput.Flush();
   var pending=ai.StandardOutput.ReadLineAsync();
   if(!pending.Wait(6500)||pending.Result==null||pending.Result.Length>2097152){clientFault=true;throw new IOException("Local client response unconfirmed");}
   var d=Serializer().Deserialize<Dictionary<string,object>>(pending.Result);
   if(Convert.ToInt32(d["id"])!=id||d.ContainsKey("error"))throw new IOException("Local client rejected request");
   return Dict(d["result"]);
  }
  internal Dictionary<string,object> ClientCall(string name,Dictionary<string,object> args=null){
   var d=Rpc("tools/call",new Dictionary<string,object>{{"name",name},{"arguments",args??Empty()}});
   if(Convert.ToBoolean(d["isError"]))throw new IOException("Local client operation denied");
   var a=d["content"] as System.Collections.IList;
   if(a==null||a.Count!=1)throw new IOException("Invalid client response");
   return Serializer().Deserialize<Dictionary<string,object>>(Field(Dict(a[0]),"text"));
  }
  internal string AttachClient(){
   if(!CanAttach)throw new IOException("Restart or use explicit owner grant");
   string exe=Absolute(ownerConfig["desktop"]),home=Absolute(ownerConfig["desktopHome"]),pin=ownerConfig["desktopSha256"];
   if(!Regex.IsMatch(pin,"^[a-f0-9]{64}$")||!Directory.Exists(home))throw new IOException("Reviewed client configuration required");
   aiFile=new FileStream(exe,FileMode.Open,FileAccess.Read,FileShare.Read);
   try{
    using(var h=SHA256.Create())if(BitConverter.ToString(h.ComputeHash(aiFile)).Replace("-","").ToLowerInvariant()!=pin)throw new IOException("Client digest mismatch");
    // Only the explicit owner action obtains this one-shot grant.
    grantIssued=true;var grant=OwnerRequest("/api/client/issue",Empty());
    var binding=Dict(grant["binding"]);string root=Field(binding,"root"),rootPin=Field(binding,"rootPin"),token=Field(grant,"token");
    var p=new ProcessStartInfo(exe,"mcp-qa-link"){UseShellExecute=false,CreateNoWindow=true,RedirectStandardInput=true,RedirectStandardOutput=true,RedirectStandardError=true,WorkingDirectory=Path.GetDirectoryName(exe)};
    p.EnvironmentVariables.Clear();
    foreach(string k in new[]{"SystemRoot","WINDIR","SystemDrive","TEMP","TMP"}){var v=Environment.GetEnvironmentVariable(k);if(v!=null)p.EnvironmentVariables[k]=v;}
    p.EnvironmentVariables["USERPROFILE"]=home;
    p.EnvironmentVariables["ARK_QA_LINK_ORIGIN"]=Url;p.EnvironmentVariables["ARK_QA_LINK_TOKEN"]=token;
    p.EnvironmentVariables["ARK_QA_LINK_ROOT"]=root;p.EnvironmentVariables["ARK_QA_LINK_ROOT_PIN"]=rootPin;p.EnvironmentVariables["ARK_QA_LINK_GRANT_HASH"]=Field(binding,"grantHash");
    ai=new Process{StartInfo=p};ai.ErrorDataReceived+=delegate{};
    if(!ai.Start())throw new IOException("Client launch unconfirmed");aiStarted=true;ai.BeginErrorReadLine();
    // Drop the copy held by ProcessStartInfo after launch. No token in logs.
    p.EnvironmentVariables.Remove("ARK_QA_LINK_TOKEN");
    aiSeq=0;clientFault=false;Rpc("initialize",new Dictionary<string,object>{{"protocolVersion","2025-11-25"}});
    var list=Rpc("tools/list",Empty())["tools"] as System.Collections.IList;
    if(list==null||list.Count!=5)throw new IOException("Unexpected tool scope");
    var expected=new HashSet<string>{"qa_status","qa_tasks","qa_inventory","qa_cancel","qa_stop"};
        inventoryDedupe=false;
    foreach(var item in list){
     var tool=Dict(item);string name=Field(tool,"name");
     if(!expected.Remove(name))throw new IOException("Unexpected tool");
     if(name=="qa_inventory"){
      var schema=Dict(tool["inputSchema"]);var properties=Dict(schema["properties"]);
      inventoryDedupe=properties.ContainsKey("requestId");
     }
    }
    ClientCall("qa_status");return "Local QA client connected: five scoped commands (not ChatGPT)";
   }catch{try{RevokeClient();}catch{}throw;}
  }
  internal string QueueInventory(){
      if(!inventoryDedupe)return Field(ClientCall("qa_inventory"),"id");
   if(inventoryRequestId==null)inventoryRequestId=Guid.NewGuid().ToString("N");
   string id=Field(ClientCall("qa_inventory",new Dictionary<string,object>{{"requestId",inventoryRequestId}}),"id");
   inventoryRequestId=null;return id;
  }
  internal void RevokeClient(){
   // Revoke on the manager first, before waiting for the local process.
   Exception revokeError=null;try{if(grantIssued&&!grantRevoked&&Running){OwnerRequest("/api/client/revoke",Empty());grantRevoked=true;}}catch(Exception e){revokeError=e;}
   ClosePluginGrant();
   if(ClientRunning){try{ai.StandardInput.Close();}catch(IOException){}if(!ai.WaitForExit(10000))throw new IOException("Client exit unconfirmed");}
   if(ai!=null){ai.Dispose();ai=null;}aiStarted=false;if(aiFile!=null){aiFile.Dispose();aiFile=null;}if(revokeError!=null)throw new IOException("Owner revocation unconfirmed",revokeError);
  }
  internal void ResetClient(){
   ClosePluginGrant();
   if(ClientRunning)throw new IOException("Stop client before restart");
   if(ai!=null){ai.Dispose();ai=null;}aiStarted=false;
   if(aiFile!=null){aiFile.Dispose();aiFile=null;}grantIssued=false;grantRevoked=false;clientFault=false;ownerConfig=null;inventoryRequestId=null;inventoryDedupe=false;
  }
  internal void TestClientLifecycle(){
   AttachClient();
   var config=Serializer().Deserialize<Dictionary<string,object>>(File.ReadAllText(ownerConfig["managerConfig"]));
   var inv=Dict(config["inventory"]);string root=Field(inv,"root"),pin=Field(inv,"rootPin");
   string id=QueueInventory();var sw=Stopwatch.StartNew();Dictionary<string,object> receipt=null;
   while(sw.ElapsedMilliseconds<12000){
    var d=ClientCall("qa_tasks");var rows=d["tasks"] as System.Collections.IList;
    foreach(var raw in rows){var task=Dict(raw);if(Field(task,"id")!=id)continue;
     string state=Field(task,"state");if(state=="succeeded"){receipt=Dict(task["receipt"]);break;}
     if(Convert.ToBoolean(task["needsReview"])||state=="failed"||state=="cancelled")throw new IOException("Inventory unconfirmed");
    }
    if(receipt!=null)break;Thread.Sleep(100);
   }
   if(receipt==null||Field(receipt,"rootPin")!=pin||!Convert.ToBoolean(receipt["executionStopped"]))throw new IOException("Inventory receipt missing");
   var files=receipt["files"] as System.Collections.IList;if(files==null||files.Count==0)throw new IOException("Missing file evidence");
   foreach(var raw in files){var f=Dict(raw);string name=Field(f,"name");if(name.IndexOfAny(new[]{'/','\\'})>=0||HashFile(Path.Combine(root,name))!=Field(f,"sha256"))throw new IOException("Independent readback mismatch");}
   OwnerRequest("/api/stop",Empty());string queued=QueueInventory();
   RevokeClient();var status=OwnerRequest("/api/tasks");bool cancelled=false;
   foreach(var raw in (System.Collections.IList)status["tasks"]){var task=Dict(raw);if(Field(task,"id")==queued)cancelled=Field(task,"state")=="cancelled";}
   if(!cancelled||ClientRunning)throw new IOException("Revocation unconfirmed");
   Console.WriteLine("PASS owner-issued scoped Go client, "+files.Count+" independent file hashes, paused task revoked");
   string originalConfig=ownerConfigPath;
   OwnerRequest("/api/resume",Empty());
   string native=Field(OwnerRequest("/api/tasks",new Dictionary<string,object>{{"kind","native-cancel"}}),"id");
   sw.Restart();bool running=false;
   while(sw.ElapsedMilliseconds<8000){
    var snapshot=OwnerRequest("/api/tasks");
    foreach(var raw in (System.Collections.IList)snapshot["tasks"]){var task=Dict(raw);if(Field(task,"id")==native&&Field(task,"state")=="running")running=true;}
    if(running)break;Thread.Sleep(100);
   }
   if(!running)throw new IOException("Active owned task not observed");
   Thread.Sleep(250);
   if(!Stop())throw new IOException("Manager shutdown unconfirmed");
   Start(originalConfig);WaitReady(10000);
   bool stopped=false;
   foreach(var raw in (System.Collections.IList)OwnerRequest("/api/tasks")["tasks"]){
    var task=Dict(raw);if(Field(task,"id")!=native)continue;
    if(Field(task,"state")!="cancelled"||Convert.ToBoolean(task["needsReview"]))throw new IOException("Active cancellation unconfirmed");
    var proof=Dict(task["receipt"]);stopped=Convert.ToBoolean(proof["executionStopped"])&&Field(proof,"outcome")=="cancelled";
   }
   if(!stopped)throw new IOException("Durable stop evidence missing");
   Console.WriteLine("PASS active native task stopped by C# owner lifecycle; durable cancelled receipt verified after restart");
  }
 }
}
