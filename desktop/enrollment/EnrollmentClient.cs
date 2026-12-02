using System;
using System.IO;
using System.Net;
using System.Text;
using System.Web.Script.Serialization;
using System.Collections.Generic;
using System.Security.Cryptography;
namespace Arkhangel {
internal static class EnrollmentClient {
 static readonly JavaScriptSerializer Json=new JavaScriptSerializer();
 internal static Dictionary<string,object> Request(Uri endpoint,string path,Dictionary<string,object> payload,string credential){
  if((endpoint.Scheme!="https" && !(endpoint.Scheme=="http" && endpoint.Host=="127.0.0.1")) || endpoint.AbsolutePath!="/" || endpoint.UserInfo!="" || endpoint.Query!="" || endpoint.Fragment!="")throw new ArgumentException("Invalid relay origin");
  var req=(HttpWebRequest)WebRequest.Create(new Uri(endpoint,path));if(endpoint.IsLoopback)req.Proxy=null;req.AllowAutoRedirect=false;req.Timeout=5000;req.ReadWriteTimeout=5000;req.Method="POST";req.ContentType="application/json";if(credential!=null)req.Headers[HttpRequestHeader.Authorization]="Bearer "+credential;
  byte[] bytes=Encoding.UTF8.GetBytes(Json.Serialize(payload));req.ContentLength=bytes.Length;using(var stream=req.GetRequestStream())stream.Write(bytes,0,bytes.Length);
  using(var res=(HttpWebResponse)req.GetResponse())using(var stream=res.GetResponseStream())using(var mem=new MemoryStream()){byte[] chunk=new byte[1024];int n;while((n=stream.Read(chunk,0,chunk.Length))>0){if(mem.Length+n>8192)throw new IOException("Response too large");mem.Write(chunk,0,n);}return Json.Deserialize<Dictionary<string,object>>(Encoding.UTF8.GetString(mem.ToArray()));}
 }
 static string Field(Dictionary<string,object> obj,string key){object v;if(!obj.TryGetValue(key,out v)||!(v is string))throw new IOException("Invalid response");return (string)v;}
 internal static bool PairWithConsent(Uri endpoint,string code,string credentialPath){
  if(File.Exists(credentialPath))throw new IOException("Device already paired");
  var info=Request(endpoint,"/v1/pair-info",new Dictionary<string,object>{{"code",code}},null);
  string owner=Field(info,"accountId"),name=Field(info,"deviceName");
  Guid account;
  if(!Guid.TryParse(owner,out account)||Field(info,"permission")!="device-status")throw new IOException("Unknown pairing request");
  string message=String.Format("Разрешить аккаунту {0} получать состояние этого компьютера?\n\nСервер: {1}\nИмя устройства: {2}",account,endpoint.GetLeftPart(UriPartial.Authority),name);
  if(System.Windows.Forms.MessageBox.Show(message,"Привязка компьютера",System.Windows.Forms.MessageBoxButtons.YesNo,System.Windows.Forms.MessageBoxIcon.Question,System.Windows.Forms.MessageBoxDefaultButton.Button2)!=System.Windows.Forms.DialogResult.Yes)return false;
  var response=Request(endpoint,"/v1/enroll",new Dictionary<string,object>{{"code",code},{"accountId",owner},{"consent","device-status"}},null);
  DeviceStorage.Save(credentialPath,Field(response,"credential"),false);
  return true;
 }
 [STAThread]
 internal static int Main(string[] args){
  if(args.Length==1&&args[0]=="--remove-local-binding"){
   try{PanelStartup.Set(AppDomain.CurrentDomain.BaseDirectory,false);}catch{return 1;}
   try{
    var issuer=new Uri(File.ReadAllText(Path.Combine(AppDomain.CurrentDomain.BaseDirectory,"relay-origin.txt")).Trim());
    var file=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"Arkhangel Device",issuer.Host+"-"+issuer.Port,"device.dat");
    if(!File.Exists(file))return 0;
    try{var key=DeviceStorage.Load(file);Request(issuer,"/v1/agent/revoke",new Dictionary<string,object>(),key);}catch(WebException){}catch(CryptographicException){}
    File.Delete(file);return 0;
   }catch{return 1;}
  }
  if(args.Length==1&&args[0]=="--connect"){
   try{
    var issuer=new Uri(File.ReadAllText(Path.Combine(AppDomain.CurrentDomain.BaseDirectory,"relay-origin.txt")).Trim());
    if(issuer.AbsolutePath!="/" || issuer.UserInfo!="" || issuer.Query!="" || issuer.Fragment!="" || (issuer.Scheme!="https" && !(issuer.Scheme=="http" && issuer.Host=="127.0.0.1")))throw new ArgumentException();
    string root=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"Arkhangel Device",issuer.Host+"-"+issuer.Port);
    Directory.CreateDirectory(root);
    if(!BrowserPairing.Connect(issuer,Path.Combine(root,"device.dat")))return 3;
    System.Windows.Forms.MessageBox.Show("Компьютер привязан. Разрешена проверка состояния.","Архангел");
    return 0;
   }catch(OperationCanceledException){return 3;}catch(Exception e){
    System.Windows.Forms.MessageBox.Show(e is TimeoutException?"Время входа истекло. Повторите подключение.":(e is WebException?"Ошибка связи с Relay: "+((WebException)e).Status:"Ошибка мастера: "+e.GetType().Name),"Архангел");
    return 1;
   }
  }
  if(args.Length==2&&args[0]=="--pair"){
   try{
    var dir=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"Arkhangel Device");
    Directory.CreateDirectory(dir);
    return PairWithConsent(new Uri(args[1]),Console.ReadLine(),Path.Combine(dir,"device.dat"))?0:3;
   }catch{Console.Error.WriteLine("Pairing failed");return 1;}
  }
  if(args.Length!=3||args[0]!="--loopback-test")return 2;
  string path=Path.Combine(args[2],"device.dat");
  try{
   var uri=new Uri(args[1]);if(uri.Scheme!="http"||uri.Host!="127.0.0.1")return 2;string code=Console.ReadLine();if(code==null||code.Length!=43)throw new ArgumentException("Invalid code");
   if(!Directory.Exists(args[2])||File.Exists(path))throw new IOException("Expected empty test directory");
   var response=Request(uri,"/v1/enroll",new Dictionary<string,object>{{"code",code}},null);
   string device=Field(response,"deviceId"),credential=Field(response,"credential");Guid parsed;if(!Guid.TryParse(device,out parsed)||credential.Length!=43)throw new IOException("Invalid enrollment response");
   DeviceStorage.Save(path,credential,false);
   string loaded=DeviceStorage.Load(path);if(loaded!=credential)throw new CryptographicException("Storage mismatch");
   var poll=Request(uri,"/v1/agent/poll",new Dictionary<string,object>(),loaded);
   object job;if(!poll.TryGetValue("job",out job)||job!=null)throw new IOException("Expected empty test queue");
   Console.WriteLine(Json.Serialize(new Dictionary<string,object>{{"deviceId",device},{"stored",true},{"authenticated",true}}));return 0;
  }catch{Console.Error.WriteLine("Enrollment test failed");return 1;}
 }
}}
