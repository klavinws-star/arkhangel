using System;
using System.IO;
using System.Collections;
using System.Collections.Generic;
using System.Web.Script.Serialization;

namespace Arkhangel.QA {
 internal sealed partial class QaManagerSession {
  internal static void ValidateLocalOwnerConfig(string config) {
   var c=Serializer().Deserialize<Dictionary<string,string>>(File.ReadAllText(Absolute(config)));
   if(c==null||c.Count!=5)throw new IOException("Owner-only configuration required");
   foreach(string k in new[]{"node","nodeSha256","launcher","launcherSha256","managerConfig"})if(!c.ContainsKey(k))throw new IOException("Missing local owner configuration");
   ValidateLocalManagerConfig(c["managerConfig"]);
  }
  internal static void ValidateLocalManagerConfig(string config) {
   var m=Serializer().Deserialize<Dictionary<string,object>>(File.ReadAllText(Absolute(config)));
   if(m==null||!m.ContainsKey("allowClientGrant")||!m.ContainsKey("allowClientPlanProposals")||!(m["allowClientGrant"] is bool)||!(m["allowClientPlanProposals"] is bool)||(bool)m["allowClientGrant"]||(bool)m["allowClientPlanProposals"])throw new IOException("Remote grants and proposals must be disabled");
  }
  internal bool LocalBackupAvailable() {
   var d=OwnerRequest("/api/tasks");
   return d.ContainsKey("localBackupEnabled")&&Convert.ToBoolean(d["localBackupEnabled"]);
  }
  internal string CreateLocalBackup() {
   if(!LocalBackupAvailable())throw new IOException("Local backups disabled");
   var r=OwnerRequest("/api/local/backups",Empty());
   if(Convert.ToString(r["status"])!="verified")throw new IOException("Backup not verified");
   return "Backup verified | "+r["id"]+" | tasks "+r["tasks"]+" | receipts "+r["receipts"];
  }
  internal string LocalQueueStatus() {
   var d=OwnerRequest("/api/tasks");var tasks=d["tasks"] as IList;if(tasks==null)throw new IOException("Queue unavailable");
   int queued=0,active=0,review=0;
   foreach(object value in tasks){var t=Dict(value);var state=Convert.ToString(t["state"]);if(state=="queued")queued++;if(state=="running"||state=="cancel_requested")active++;if(Convert.ToBoolean(t["needsReview"]))review++;}
   return "Queue: "+queued+" | active: "+active+" | review: "+review+" | "+(Convert.ToBoolean(d["enabled"])?"running":"paused");
  }
  internal string QueueLocalProjects() {
   var status=OwnerRequest("/api/tasks");
   if(!status.ContainsKey("localWorkspacesEnabled")||!Convert.ToBoolean(status["localWorkspacesEnabled"]))throw new IOException("Local projects disabled");
   var projects=OwnerRequest("/api/local/workspaces")["items"] as IList;
   if(projects==null||projects.Count==0||projects.Count>12)throw new IOException("No registered projects");
   int count=0;
   foreach(object value in projects){var p=Dict(value);
    if(Convert.ToInt32(p["queued"])>0||Convert.ToInt32(p["active"])>0)continue;
    var r=OwnerRequest("/api/local/workspaces/inventory",new Dictionary<string,object>{{"id",Field(p,"id")},{"requestId",Guid.NewGuid().ToString("N")}});
    Field(r,"id");count++;
   }
   return "Project checks queued: "+count+" | use Resume queue if paused";
  }
  internal string ResumeLocalQueue() {OwnerRequest("/api/resume",Empty());return LocalQueueStatus();}
  internal string VerifyLocalOwner() {
   var d=OwnerRequest("/api/tasks");var client=Dict(Dict(d["health"])["client"]);
   if(Convert.ToBoolean(client["configured"])||Convert.ToBoolean(client["canIssue"])||Convert.ToBoolean(d["clientPlanProposalsEnabled"])||ClientConfigured)throw new IOException("Local-only policy not confirmed");
   var list=OwnerRequest("/api/professional")["candidates"] as IList;
   var tasks=d["tasks"] as IList;
   if(list==null||tasks==null)throw new IOException("Local catalog unavailable");
   var route=OwnerRequest("/api/professional/route",new Dictionary<string,object>{{"kind","app-build"}});
   if(Convert.ToBoolean(route["active"])||((IList)route["executionGrants"]).Count!=0)throw new IOException("Unexpected skill activation");
   string editor="";
   if(d.ContainsKey("localEditorEnabled")&&Convert.ToBoolean(d["localEditorEnabled"])){
    var e=OwnerRequest("/api/local/editor");var files=e["files"] as IList;
    if(Convert.ToString(e["id"])!="managed-edit"||files==null||files.Count<1||files.Count>8)throw new IOException("Managed editor not confirmed");
    editor=" | editor "+files.Count+" files";
   }
   if(d.ContainsKey("projectVersionsEnabled")&&Convert.ToBoolean(d["projectVersionsEnabled"])){
    var p=OwnerRequest("/api/local/project");var h=p["history"] as IList;
    if(h==null||h.Count<1||!System.Text.RegularExpressions.Regex.IsMatch(Convert.ToString(p["revision"]),"^[a-f0-9]{64}$"))throw new IOException("Project revisions not confirmed");
    editor+=" | revisions "+h.Count;
   }
   return "Local connected | cloud grants OFF | profiles "+list.Count+" | tasks "+tasks.Count+editor;
  }
 }
}
