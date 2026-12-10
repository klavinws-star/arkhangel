using System;
using System.IO;
using System.IO.Pipes;
using System.Security.AccessControl;
using System.Security.Principal;
using System.Text;
using System.Text.RegularExpressions;
using System.Threading;
using System.Collections.Generic;

namespace Arkhangel.QA {
 internal sealed partial class QaManagerSession {
  NamedPipeServerStream pluginPipe;
  Thread pluginThread;
  volatile bool pluginClosing;
  internal bool PluginConfigured {get{return ownerConfig!=null&&ownerConfig.ContainsKey("pluginPipe");}}
  internal string PublishPluginGrant(){
   if(!CanAttach||!PluginConfigured)throw new IOException("Owner grant unavailable");
   string name=ownerConfig["pluginPipe"];
   if(!Regex.IsMatch(name,"^arkhangel-task-[a-f0-9]{32}$"))throw new IOException("Invalid local pipe name");
   var sid=WindowsIdentity.GetCurrent().User;
   var sec=new PipeSecurity();sec.SetAccessRuleProtection(true,false);sec.SetOwner(sid);
   sec.AddAccessRule(new PipeAccessRule(new SecurityIdentifier(WellKnownSidType.NetworkSid,null),PipeAccessRights.FullControl,AccessControlType.Deny));
   sec.AddAccessRule(new PipeAccessRule(sid,PipeAccessRights.FullControl,AccessControlType.Allow));
   var pipe=new NamedPipeServerStream(name,PipeDirection.InOut,1,PipeTransmissionMode.Byte,PipeOptions.Asynchronous,128,8192,sec);
   pluginPipe=pipe;
   try{
    grantIssued=true;
    var grant=OwnerRequest("/api/client/issue",Empty());
    var b=Dict(grant["binding"]);
    var payload=new Dictionary<string,string>{{"origin",Url},{"token",Field(grant,"token")},{"root",Field(b,"root")},{"rootPin",Field(b,"rootPin")},{"grantHash",Field(b,"grantHash")}};
    byte[] bytes=Encoding.UTF8.GetBytes(Serializer().Serialize(payload)+"\n");
    if(bytes.Length>8192)throw new IOException("Grant too large");
    pluginClosing=false;
    pluginThread=new Thread(delegate(){
     try{
      while(!pluginClosing){
       pipe.EndWaitForConnection(pipe.BeginWaitForConnection(null,null));
       if(pluginClosing)break;
       try{pipe.Write(bytes,0,bytes.Length);pipe.Flush();var ack=new byte[1];var read=pipe.BeginRead(ack,0,1,null,null);if(!read.AsyncWaitHandle.WaitOne(3000)){pipe.Dispose();return;}if(pipe.EndRead(read)!=1||ack[0]!=75){pipe.Dispose();return;}}catch(IOException){}
       finally{if(!pluginClosing&&pipe.IsConnected)pipe.Disconnect();}
      }
     }catch(IOException){}catch(ObjectDisposedException){}catch(InvalidOperationException){}
     finally{Array.Clear(bytes,0,bytes.Length);}
    });pluginThread.IsBackground=true;pluginThread.Start();
    return "Local ChatGPT task grant issued";
   }catch{try{RevokeClient();}catch{}throw;}
  }
  internal void ClosePluginGrant(){
   pluginClosing=true;
   if(pluginPipe!=null){pluginPipe.Dispose();pluginPipe=null;}
   if(pluginThread!=null){if(!pluginThread.Join(3000))throw new IOException("Local grant pipe stop unconfirmed");pluginThread=null;}
  }
 }
}
