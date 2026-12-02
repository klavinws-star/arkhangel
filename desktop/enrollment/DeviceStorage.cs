using System;
using System.IO;
using System.Text;
using System.Security.Cryptography;
using System.Reflection;
#if !PANEL_BUILD
[assembly:AssemblyTitle("Arkhangel Enrollment Storage Test")]
[assembly:AssemblyFileVersion("0.1.0.0")]
#endif
namespace Arkhangel {
internal static class DeviceStorage {
 static readonly byte[] Entropy=Encoding.UTF8.GetBytes("Arkhangel.DeviceCredential.v1");
 internal static byte[] Protect(string credential){
  if(String.IsNullOrEmpty(credential)||credential.Length!=43)throw new ArgumentException("Invalid device credential");
  byte[] plain=Encoding.UTF8.GetBytes(credential);
  try{return ProtectedData.Protect(plain,Entropy,DataProtectionScope.CurrentUser);}
  finally{Array.Clear(plain,0,plain.Length);}
 }
 internal static string Unprotect(byte[] blob){
  byte[] plain=ProtectedData.Unprotect(blob,Entropy,DataProtectionScope.CurrentUser);
  try{string s=Encoding.UTF8.GetString(plain);if(s.Length!=43)throw new CryptographicException("Invalid stored credential");return s;}
  finally{Array.Clear(plain,0,plain.Length);}
 }
 internal static void Save(string path,string credential,bool replaceExisting=true){
  byte[] blob=Protect(credential);string temp=path+"."+Guid.NewGuid().ToString("N")+".tmp";
  try{using(var f=new FileStream(temp,FileMode.CreateNew,FileAccess.Write,FileShare.None)){f.Write(blob,0,blob.Length);f.Flush(true);}
  if(replaceExisting && File.Exists(path))File.Replace(temp,path,null);else File.Move(temp,path);}
  finally{Array.Clear(blob,0,blob.Length);if(File.Exists(temp))File.Delete(temp);}
 }
 internal static string Load(string path){return Unprotect(File.ReadAllBytes(path));}
 internal static int Main(string[] args){
  if(args.Length!=1||args[0]!="--self-test")return 2;
  string dir=Path.Combine(Path.GetTempPath(),"ArkhangelDpapiQA-"+Guid.NewGuid().ToString("N"));Directory.CreateDirectory(dir);
  try{string path=Path.Combine(dir,"device.dat");string a=new string('A',43),b=new string('B',43);
  Save(path,a);if(Load(path)!=a)return 3;if(Encoding.UTF8.GetString(File.ReadAllBytes(path)).Contains(a))return 4;
  bool duplicateRejected=false;try{Save(path,b,false);}catch(IOException){duplicateRejected=true;}if(!duplicateRejected||Load(path)!=a)return 7;
  Save(path,b);if(Load(path)!=b)return 5;byte[] blob=File.ReadAllBytes(path);blob[blob.Length/2]^=1;bool rejected=false;try{Unprotect(blob);}catch(CryptographicException){rejected=true;}if(!rejected)return 6;
  Console.WriteLine("DPAPI roundtrip, overwrite, plaintext absence, tamper rejection: PASS");return 0;}
  finally{Directory.Delete(dir,true);}
 }
}}
