using System;
using System.Drawing;
using System.Diagnostics;
using System.Windows.Forms;
using System.Threading.Tasks;

namespace Arkhangel.QA {
 internal sealed class QaOwnerShell:Form {
  readonly QaManagerSession session=new QaManagerSession();
  readonly string config;
  readonly Label status=new Label();
  readonly TextBox token=new TextBox{ReadOnly=true,UseSystemPasswordChar=true};
  readonly Button start=new Button(),stop=new Button(),open=new Button(),refresh=new Button(),attach=new Button(),inventory=new Button(),revoke=new Button();
  readonly CheckBox reveal=new CheckBox{Text="Reveal local session code"};
  readonly Button localBackup=new Button(),localQueue=new Button(),localProjects=new Button(),localResume=new Button();
  bool busy;
  readonly bool localOnly;
  internal QaOwnerShell(string configPath,bool localOnly=false){
   config=configPath;this.localOnly=localOnly;Text=localOnly?"ARKHANGEL / Local First":"ARKHANGEL / Owner QA";ClientSize=new Size(580,310);Font=new Font("Segoe UI",10);AutoScaleMode=AutoScaleMode.Dpi;FormBorderStyle=FormBorderStyle.FixedSingle;MaximizeBox=false;
   var title=new Label{Text=localOnly?"ARKHANGEL Local":"Task Manager",Font=new Font("Segoe UI",20,FontStyle.Bold)};title.SetBounds(18,14,540,40);Controls.Add(title);
   status.Text=localOnly?"Local owner mode — no remote grants":"Stopped — explicit local start";status.SetBounds(20,62,540,46);Controls.Add(status);
   token.SetBounds(20,112,540,26);Controls.Add(token);reveal.SetBounds(20,142,300,28);Controls.Add(reveal);reveal.CheckedChanged+=delegate{token.UseSystemPasswordChar=!reveal.Checked;};
   Add(start,"Start QA",20);Add(open,"Open panel",155);Add(refresh,"Diagnostics",290);Add(stop,"Stop QA",425);
   start.Click+=async delegate{await Work(delegate{session.Start(config,localOnly);session.WaitReady(10000);return LocalStatus();});};
   refresh.Click+=async delegate{await Work(LocalStatus);};
   stop.Click+=async delegate{await Work(delegate{return session.Stop()?"Stopped — process exit confirmed":"Stop not confirmed; review required";});};
   open.Click+=delegate{if(session.Running&&session.Url!=null)Process.Start(new ProcessStartInfo(session.Url){UseShellExecute=true});};
   Add(attach,"Connect QA AI",20);attach.Top=233;
   Add(inventory,"File inventory",155);inventory.Top=233;
   Add(revoke,"Revoke AI",290);revoke.Top=233;
   attach.Click+=async delegate{await Work(session.AttachClient);};
   inventory.Click+=async delegate{await Work(delegate{return "Inventory queued: "+session.QueueInventory();});};
   revoke.Click+=async delegate{await Work(delegate{session.RevokeClient();return "AI access revoked; check task results";});};
   if(localOnly){
    attach.Visible=inventory.Visible=revoke.Visible=false;
    start.Text="Start";stop.Text="Stop";
    Add(localBackup,"Create backup",20);localBackup.Top=233;
    Add(localQueue,"Queue status",155);localQueue.Top=233;
    Add(localProjects,"Check projects",290);localProjects.Top=233;
    Add(localResume,"Resume queue",425);localResume.Top=233;
    localProjects.Click+=async delegate{await Work(session.QueueLocalProjects);};
    localResume.Click+=async delegate{await Work(session.ResumeLocalQueue);};
    localBackup.Click+=async delegate{await Work(session.CreateLocalBackup);};
    localQueue.Click+=async delegate{await Work(session.LocalQueueStatus);};
    Shown+=async delegate{await Work(delegate{session.Start(config,localOnly);session.WaitReady(10000);return LocalStatus();});};
   }
   UpdateButtons();
  }
  string LocalStatus(){return localOnly?session.VerifyLocalOwner():session.Status();}
  void Add(Button b,string caption,int x){b.Text=caption;b.SetBounds(x,185,125,36);Controls.Add(b);}
  void UpdateButtons(){start.Enabled=!busy&&!session.Running;stop.Enabled=!busy&&session.Running;open.Enabled=refresh.Enabled=!busy&&session.Running&&session.Url!=null;token.Text=session.Code??"";attach.Enabled=!busy&&session.CanAttach&&session.Url!=null;inventory.Enabled=!busy&&session.ClientUsable;revoke.Enabled=!busy&&session.ClientGrantIssued&&session.Running;localBackup.Enabled=localQueue.Enabled=localProjects.Enabled=localResume.Enabled=localOnly&&!busy&&session.Running&&session.Url!=null;}
  async Task Work(Func<string> action){if(busy)return;busy=true;UpdateButtons();try{status.Text=await Task.Run(action);}catch{status.Text="Operation unconfirmed — review or stop";}finally{busy=false;UpdateButtons();}}
  protected override void OnFormClosing(FormClosingEventArgs e){
   if(busy||session.Running||session.ClientRunning){e.Cancel=true;status.Text="Stop the owned QA manager before closing.";return;}
   session.Dispose();base.OnFormClosing(e);
  }
  [STAThread] static int Main(string[] args){
   if(args.Length<1||args.Length>2)return 2;
   if(args.Length==2&&args[1]=="--local-start"){
    try{QaManagerSession.ValidateLocalOwnerConfig(args[0]);}catch{Console.Error.WriteLine("Local-only configuration required");return 2;}
    Application.EnableVisualStyles();Application.SetCompatibleTextRenderingDefault(false);Application.Run(new QaOwnerShell(args[0],true));return 0;
   }
   if(args.Length==2){
    if(args[1]!="--self-test"&&args[1]!="--link-test"&&args[1]!="--local-test"&&args[1]!="--local-backup-test")return 2;
    bool localTest=args[1]=="--local-test"||args[1]=="--local-backup-test";
    if(localTest)try{QaManagerSession.ValidateLocalOwnerConfig(args[0]);}catch{return 2;}
    var s=new QaManagerSession();
    try{
     s.Start(args[0],localTest);s.WaitReady(10000);Console.WriteLine(localTest?s.VerifyLocalOwner():s.Status());
     if(args[1]=="--local-backup-test"){Console.WriteLine(s.LocalQueueStatus());Console.WriteLine(s.CreateLocalBackup());return s.Stop()?0:3;}
     if(args[1]=="--link-test"){s.TestClientLifecycle();return s.Stop()?0:3;}
     if(!s.Stop())return 3;
     s.Start(args[0],localTest);s.WaitReady(10000);Console.WriteLine(localTest?s.VerifyLocalOwner():s.Status());
     if(!s.Stop(true))return 4;
     Console.WriteLine("PASS owned start/status/quit, restart/status/EOF, confirmed process exit");return 0;
    }catch{Console.Error.WriteLine("QA owner lifecycle unconfirmed");return 5;}
    finally{if(s.Running)s.Stop();if(!s.Running)s.Dispose();}
   }
   Application.EnableVisualStyles();Application.SetCompatibleTextRenderingDefault(false);Application.Run(new QaOwnerShell(args[0]));return 0;
  }
 }
}
