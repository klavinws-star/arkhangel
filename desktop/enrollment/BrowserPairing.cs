using System;
using System.IO;
using System.Net;
using System.Net.Sockets;
using System.Text;
using System.Web;
using System.Diagnostics;
using System.Collections.Generic;
using System.Collections.Specialized;
using System.Security.Cryptography;
using System.Web.Script.Serialization;

namespace Arkhangel {
internal static class BrowserPairing {
 static string Enc(byte[] data){return Convert.ToBase64String(data).TrimEnd('=').Replace('+','-').Replace('/','_');}
 static string Nonce(){var b=new byte[32];using(var rng=RandomNumberGenerator.Create())rng.GetBytes(b);return Enc(b);}
 static string Receive(TcpListener listener,Uri issuer,string redirect,string state){
  while(true){
   if(!listener.Pending()){System.Threading.Thread.Sleep(100);continue;}
   using(var client=listener.AcceptTcpClient()){
    client.ReceiveTimeout=3000;
    using(var stream=client.GetStream()){
     var raw=new StringBuilder();
     try{while(raw.Length<8192){int n=stream.ReadByte();if(n<0||n==10)break;raw.Append((char)n);}}catch(IOException){continue;}
     var parts=raw.ToString().Trim().Split(' ');const string callbackPrefix="/callback/?";
     bool valid=parts.Length==3&&parts[0]=="GET"&&parts[1].StartsWith(callbackPrefix,StringComparison.Ordinal);
     string code=null;
     if(valid){var query=HttpUtility.ParseQueryString(parts[1].Substring(callbackPrefix.Length));if(query["state"]==state&&query["iss"]==issuer.GetLeftPart(UriPartial.Authority))code=query["code"];}
     var deadline=Stopwatch.StartNew();
     try{
      int bytesRead=0, previous=0, n;bool empty=true;
      while(bytesRead++<16384 && deadline.ElapsedMilliseconds<3000 && (n=stream.ReadByte())>=0){
       if(n==10 && previous==13){if(empty)break;empty=true;}
       else if(n!=13)empty=false;
       previous=n;
      }
     }catch(IOException){continue;}
     string body=String.IsNullOrEmpty(code)?"Invalid request":"Return to Arkhangel to confirm your computer.";
     var bytes=Encoding.ASCII.GetBytes("HTTP/1.1 "+(String.IsNullOrEmpty(code)?"400 Bad Request":"200 OK")+"\r\nCache-Control: no-store\r\nReferrer-Policy: no-referrer\r\nContent-Type: text/plain\r\nConnection: close\r\nContent-Length: "+body.Length+"\r\n\r\n"+body);
     try{stream.Write(bytes,0,bytes.Length);}catch(IOException){}
     if(!String.IsNullOrEmpty(code))return code;
    }
   }
  }

 }
 static string WaitForBrowser(TcpListener listener,Uri issuer,string redirect,string state,Uri login){
  using(var window=new System.Windows.Forms.Form())
  using(var timer=new System.Windows.Forms.Timer()){
   window.Text="Архангел — ожидание входа";
   window.StartPosition=System.Windows.Forms.FormStartPosition.CenterScreen;
   window.ClientSize=new System.Drawing.Size(460,150);
   window.FormBorderStyle=System.Windows.Forms.FormBorderStyle.FixedDialog;
   window.MaximizeBox=false;
   var message=new System.Windows.Forms.Label{Left=16,Top=12,Width=430,Height=75,Text="Войдите в Архангел в браузере. Оставьте это окно открытым до возврата. Если вкладка закрыта, откройте её повторно."};
   var reopen=new System.Windows.Forms.Button{Left=16,Top=98,Width=225,Text="Открыть страницу входа"};
   var cancel=new System.Windows.Forms.Button{Left=325,Top=98,Width=115,Text="Отмена",DialogResult=System.Windows.Forms.DialogResult.Cancel};
   window.Controls.AddRange(new System.Windows.Forms.Control[]{message,reopen,cancel});
   window.CancelButton=cancel;
   Action launch=delegate{
    try{Process.Start(new ProcessStartInfo(login.AbsoluteUri){UseShellExecute=true});}
    catch(System.ComponentModel.Win32Exception){message.Text="Браузер не открылся. Проверьте браузер по умолчанию и нажмите кнопку ниже.";}
   };
   reopen.Click+=delegate{launch();};
   var task=System.Threading.Tasks.Task.Factory.StartNew(()=>Receive(listener,issuer,redirect,state));
   task.ContinueWith(t=>{var observed=t.Exception;},System.Threading.Tasks.TaskContinuationOptions.OnlyOnFaulted);
   timer.Interval=100;
   timer.Tick+=delegate{if(task.IsCompleted){timer.Stop();window.DialogResult=System.Windows.Forms.DialogResult.OK;window.Close();}};
   window.Shown+=delegate{timer.Start();launch();};
   if(window.ShowDialog()!=System.Windows.Forms.DialogResult.OK)throw new OperationCanceledException();
   return task.GetAwaiter().GetResult();
  }
 }
 internal static bool Connect(Uri issuer,string path){
  if(File.Exists(path))throw new IOException("Компьютер уже привязан.");
  var listener=new TcpListener(IPAddress.Loopback,0);
  listener.Start();
  string verifier=Nonce(),state=Nonce(),code,redirect;
  try{
   redirect="http://127.0.0.1:"+((IPEndPoint)listener.LocalEndpoint).Port+"/callback/";
   var q=HttpUtility.ParseQueryString("");q["client_id"]="arkhangel-windows";q["redirect_uri"]=redirect;q["response_type"]="code";q["scope"]="pc:devices";q["resource"]=new Uri(issuer,"mcp").AbsoluteUri;q["state"]=state;q["code_challenge_method"]="S256";
   using(var sha=SHA256.Create())q["code_challenge"]=Enc(sha.ComputeHash(Encoding.ASCII.GetBytes(verifier)));

   code=WaitForBrowser(listener,issuer,redirect,state,new Uri(issuer,"oauth/authorize?"+q));
  }finally{listener.Stop();}
  var form=HttpUtility.ParseQueryString("");form["grant_type"]="authorization_code";form["client_id"]="arkhangel-windows";form["redirect_uri"]=redirect;form["code"]=code;form["code_verifier"]=verifier;
  var req=(HttpWebRequest)WebRequest.Create(new Uri(issuer,"oauth/token"));req.Method="POST";req.AllowAutoRedirect=false;req.Timeout=10000;req.ReadWriteTimeout=10000;req.ContentType="application/x-www-form-urlencoded";
  var payload=Encoding.ASCII.GetBytes(form.ToString());using(var output=req.GetRequestStream())output.Write(payload,0,payload.Length);
  string token;
  using(var response=req.GetResponse())using(var reader=new StreamReader(response.GetResponseStream())){
   var json=new JavaScriptSerializer().Deserialize<Dictionary<string,object>>(reader.ReadToEnd());token=(string)json["access_token"];
  }
  var pairing=EnrollmentClient.Request(issuer,"/v1/codes",new Dictionary<string,object>{{"name",Environment.MachineName}},token);
  return EnrollmentClient.PairWithConsent(issuer,(string)pairing["code"],path);
 }
}
}