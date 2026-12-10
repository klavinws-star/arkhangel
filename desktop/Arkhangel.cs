using System;
using System.IO;
using System.Drawing;
using System.Diagnostics;
using System.Windows.Forms;
using System.Collections.Generic;
using System.Web.Script.Serialization;
using System.Reflection;
using System.Threading;
using System.Globalization;
using System.Runtime.InteropServices;
[assembly: AssemblyTitle("Arkhangel Panel")]
[assembly: AssemblyProduct("Arkhangel")]
[assembly: AssemblyDescription("Windows desktop control panel")]
[assembly: AssemblyVersion("0.3.5.0")]
[assembly: AssemblyFileVersion("0.3.5.0")]
namespace Arkhangel {
internal sealed partial class PanelWindow:Form {
 const string Version="0.3.5";
 static readonly string InstallDir=AppDomain.CurrentDomain.BaseDirectory;
 static readonly bool Packaged=File.Exists(Path.Combine(InstallDir,"Arkhangel.install"));
 static readonly string Root=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),Packaged?"Arkhangel Device":"ArkhangelCloudSupervisor");
 static readonly string BinDir=Packaged?InstallDir:Path.Combine(Root,"bin");
 static readonly string Agent=Path.Combine(BinDir,"ArkhangelCloudAgent.exe");
 static readonly string Flag=Path.Combine(Root,"PAUSED.flag");
 static readonly string Settings=Packaged?Path.Combine(Root,"settings.json"):Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.UserProfile),".arkhangel-desktop","settings.json");
 readonly Label state=new Label(), detail=new Label(), stamp=new Label(), grants=new Label(), eyebrow=new Label();
 readonly Panel card=new Panel(), permissionCard=new Panel();
 readonly Button toggle=new Button(), theme=new Button(), docs=new Button(), diagnostic=new Button();
 readonly System.Windows.Forms.Timer timer=new System.Windows.Forms.Timer();
 readonly NotifyIcon tray=new NotifyIcon();
 readonly ContextMenuStrip menu=new ContextMenuStrip();
 readonly ToolStripMenuItem statusItem=new ToolStripMenuItem(), pauseItem=new ToolStripMenuItem();
 readonly Icon appIcon;
 bool dark=true, exiting=false, busy=false; string report="";
 static readonly int Session=Process.GetCurrentProcess().SessionId;
 static readonly string[] Components={"ArkhangelCloudAgent.exe","ArkhangelMCP.exe","ArkhangelBridge.exe"};
 [DllImport("user32.dll")] static extern bool DestroyIcon(IntPtr h);
 static Icon MakeIcon(){using(var b=new Bitmap(32,32)){using(var g=Graphics.FromImage(b)){g.Clear(Color.Transparent);g.SmoothingMode=System.Drawing.Drawing2D.SmoothingMode.AntiAlias;using(var brush=new SolidBrush(Color.FromArgb(119,94,189)))g.FillEllipse(brush,1,1,30,30);using(var brush=new SolidBrush(Color.White))g.FillPolygon(brush,new Point[]{new Point(16,5),new Point(19,13),new Point(27,16),new Point(19,19),new Point(16,27),new Point(13,19),new Point(5,16),new Point(13,13)});}IntPtr h=b.GetHicon();try{return (Icon)Icon.FromHandle(h).Clone();}finally{DestroyIcon(h);}}}
 static Label LabelAt(Control c,string text,int x,int y,int w,int h,float size,FontStyle style){var l=new Label{Text=text,Font=new Font("Segoe UI",size,style),AutoEllipsis=true};l.SetBounds(x,y,w,h);c.Controls.Add(l);return l;}
 void ButtonAt(Button b,string text,int x,int y,int w,int h,Control c){b.Text=text;b.FlatStyle=FlatStyle.Flat;b.FlatAppearance.BorderSize=1;b.Cursor=Cursors.Hand;b.Font=new Font("Segoe UI",10,FontStyle.Bold);b.SetBounds(x,y,w,h);c.Controls.Add(b);}
 internal PanelWindow(bool test=false){
 Text="Архангел — панель";ClientSize=new Size(540,444);Font=new Font("Segoe UI",10);AutoScaleMode=AutoScaleMode.Dpi;FormBorderStyle=FormBorderStyle.FixedSingle;MaximizeBox=false;StartPosition=FormStartPosition.CenterScreen;
 appIcon=MakeIcon();Icon=appIcon;
 LabelAt(this,"✦  Архангел",24,18,350,42,22,FontStyle.Bold);
 ButtonAt(theme,"Тема",440,24,76,34,this);theme.Click+=delegate{dark=!dark;ApplyTheme();
#if TASK_LINK_QA
 TaskTheme();
#endif
 RefreshState();};
 eyebrow=LabelAt(this,"ЛОКАЛЬНАЯ ПАНЕЛЬ  /  "+Version,25,66,490,22,9,FontStyle.Bold);
 card.SetBounds(24,100,492,142);Controls.Add(card);
 state.Font=new Font("Segoe UI",17,FontStyle.Bold);state.SetBounds(18,16,456,37);card.Controls.Add(state);
 detail.SetBounds(18,57,456,47);card.Controls.Add(detail);
 stamp.Font=new Font("Segoe UI",9);stamp.SetBounds(18,110,456,22);card.Controls.Add(stamp);
 ButtonAt(toggle,"Управление доступом",24,254,300,44,this);toggle.Click+=delegate{Toggle();};
 ButtonAt(docs,"Открыть ChatGPT",334,254,182,44,this);docs.Click+=delegate{try{Process.Start(new ProcessStartInfo("https://chatgpt.com/"){UseShellExecute=true});}catch{ShowError("Не удалось открыть браузер.");}};
 permissionCard.SetBounds(24,310,492,80);Controls.Add(permissionCard);
 LabelAt(permissionCard,"Разрешения на этом ПК",16,10,458,22,10,FontStyle.Bold);
 grants.SetBounds(16,36,458,36);grants.Font=new Font("Segoe UI",9);permissionCard.Controls.Add(grants);
 ButtonAt(diagnostic,"Копировать диагностику",24,400,260,32,this);diagnostic.Click+=delegate{try{RefreshState();Clipboard.SetText(report);MessageBox.Show(this,"Отчёт скопирован без ключей и путей.","Архангел");}catch{ShowError("Не удалось скопировать отчёт.");}};
 LabelAt(this,"Закрытие окна → трей",306,406,210,22,9,FontStyle.Regular);
 statusItem.Enabled=false;menu.Items.Add(statusItem);menu.Items.Add("Открыть панель",null,delegate{Restore();});menu.Items.Add(pauseItem);pauseItem.Click+=delegate{Restore();Toggle();};menu.Items.Add(new ToolStripSeparator());menu.Items.Add("Выйти из панели",null,delegate{exiting=true;Close();});
 if(Packaged){
  var startup=new ToolStripMenuItem("Запускать панель при входе в Windows");
  menu.Items.Insert(menu.Items.Count-1,startup);
  menu.Opening+=delegate{try{startup.Checked=PanelStartup.Enabled(InstallDir);}catch{startup.Enabled=false;}};
  startup.Click+=delegate{try{PanelStartup.Set(InstallDir,!PanelStartup.Enabled(InstallDir));startup.Checked=PanelStartup.Enabled(InstallDir);}catch{ShowError("Не удалось изменить автозапуск панели.");}};
 }
 tray.Icon=appIcon;tray.ContextMenuStrip=menu;tray.Text="Архангел";tray.DoubleClick+=delegate{Restore();};tray.Visible=!test;
 timer.Interval=2500;timer.Tick+=delegate{RefreshState();};ApplyTheme();if(!test){RefreshState();timer.Start();}
 }
 void Restore(){Show();WindowState=FormWindowState.Normal;Activate();}
 static string State(bool installed,bool paused,int count){if(!installed)return "Требуется установка агента";if(paused)return count>0?"Агент ещё завершает работу":"Доступ приостановлен";if(count==0)return "Ожидание запуска";return count==1?"Агент запущен":"Несколько экземпляров агента";}
 static bool Ready(){if(Packaged&&(!File.Exists(Path.Combine(InstallDir,"ArkhangelSetup.exe"))||!File.Exists(Path.Combine(InstallDir,"relay-origin.txt"))))return false;if(!Packaged&&!File.Exists(Path.Combine(Root,"Watchdog.ps1")))return false;foreach(string f in Components)if(!File.Exists(Path.Combine(BinDir,f)))return false;return true;}
 static int CountAgents(bool stop){int n=0;foreach(Process p in Process.GetProcessesByName("ArkhangelCloudAgent"))using(p){try{if(p.SessionId!=Session||!String.Equals(p.MainModule.FileName,Agent,StringComparison.OrdinalIgnoreCase))continue;n++;if(stop){p.Kill();if(!p.WaitForExit(2000))throw new IOException("Агент ещё работает.");}}catch(InvalidOperationException){if(!p.HasExited)throw;}}return n;}
 static bool HasGrant(Dictionary<string,object> d,string key){object v;return d.TryGetValue(key,out v)&&v is bool&&(bool)v;}
 static string PermissionText(){try{var d=new JavaScriptSerializer().Deserialize<Dictionary<string,object>>(File.ReadAllText(Settings));if(!HasGrant(d,"enabled"))return "Локальный доступ выключен";var names=new List<string>();string[] keys={"files_read","files_write","screen","input","shell","processes","apps"};string[] labels={"Чтение","Запись","Экран","Ввод","Терминал","Процессы","Приложения"};for(int i=0;i<keys.Length;i++)if(HasGrant(d,keys[i]))names.Add(labels[i]);return names.Count==0?"Нет активных разрешений":String.Join(" · ",names.ToArray());}catch{return "Не удалось прочитать локальные разрешения";}}
 static string Watchdog(){try{string s=File.ReadAllText(Path.Combine(Root,"last_check.txt")).Trim();if(s.StartsWith("OK ",StringComparison.Ordinal)){DateTime dt;if(DateTime.TryParseExact(s.Substring(3),"yyyy-MM-dd HH:mm:ss'Z'",CultureInfo.InvariantCulture,DateTimeStyles.AssumeUniversal|DateTimeStyles.AdjustToUniversal,out dt)){var age=DateTime.UtcNow-dt;if(age.TotalSeconds>=0&&age.TotalSeconds<150)return "Watchdog: свежая проверка";return "Watchdog: проверка устарела";}}return "Watchdog: нет подтверждённой свежей проверки";}catch{return "Watchdog: нет данных";}}
 bool revoked;string pairedPath;bool polling;string connection="Ожидание связи";DateTime nextPoll;int delay=2;
 async void CheckStatus(Uri issuer,string path){
  if(polling||DateTime.UtcNow<nextPoll)return;
  polling=true;
  try{
   await System.Threading.Tasks.Task.Run(delegate{
    var key=DeviceStorage.Load(path);
    var reply=EnrollmentClient.Request(issuer,"/v1/agent/poll",new Dictionary<string,object>(),key);
    object value;if(!reply.TryGetValue("job",out value))throw new IOException();
    if(value==null)return;
    var job=value as Dictionary<string,object>;
    if(job==null||!Object.Equals(job["name"],"status"))throw new IOException();
    EnrollmentClient.Request(issuer,"/v1/agent/result",new Dictionary<string,object>{{"jobId",job["id"]},{"result",new Dictionary<string,object>{{"online",true}}}},key);
   });
   connection="На связи";delay=2;
  }catch(System.Net.WebException ex){
   var response=ex.Response as System.Net.HttpWebResponse;
   bool rejected=response!=null&&(int)response.StatusCode==401;
   if(rejected)revoked=true;connection=rejected?"Доступ отозван":"Нет связи с сервером";delay=Math.Min(delay*2,30);
   if(response!=null)response.Dispose();
  }catch{connection="Не удалось проверить связь";delay=30;}
  finally{nextPoll=DateTime.UtcNow.AddSeconds(delay);polling=false;}
 }
 Process pairing;
 bool RefreshPackaged(){
  if(!Packaged)return false;
  var issuer=new Uri(File.ReadAllText(Path.Combine(InstallDir,"relay-origin.txt")).Trim());
  var data=Path.Combine(Root,issuer.Host+"-"+issuer.Port,"device.dat");
  bool paired=File.Exists(data),running=pairing!=null&&!pairing.HasExited;
  pairedPath=data;if(paired&&!revoked)CheckStatus(issuer,data);
  state.Text=paired?connection:running?"Ожидание подтверждения":"Подключить этот компьютер";
  detail.Text=paired?"Разрешение сохранено для этого аккаунта.":running?"Завершите вход в браузере и подтвердите привязку в окне Windows.":"Войдите в Архангел через браузер и подтвердите доступ на этом компьютере.";
  stamp.Text=issuer.GetLeftPart(UriPartial.Authority);grants.Text=paired?"Разрешено: состояние компьютера":"Доступ не предоставлен";
  toggle.Text=revoked?"Подключить заново":"Войти и подключить";toggle.Enabled=Ready()&&!running&&(!paired||revoked);
  pauseItem.Text=toggle.Text;pauseItem.Enabled=toggle.Enabled;statusItem.Text=state.Text;tray.Text="Архангел: "+state.Text;
  report=state.Text+"\r\n"+grants.Text;return true;
 }
 void RefreshState(){
#if TASK_LINK_QA
 if(TaskMode){TaskButtons();return;}
#endif
 if(busy)return;try{if(RefreshPackaged())return;bool ready=Ready(),paused=File.Exists(Flag);int n=ready?CountAgents(false):0;state.Text=State(ready,paused,n);state.ForeColor=ready&&!paused&&n==1?(dark?Color.FromArgb(164,218,185):Color.FromArgb(31,113,72)):ForeColor;detail.Text=!ready?"Не найдены обязательные локальные компоненты.":paused?"Облачный канал приостановлен или завершает работу.":n==1?"Локальный агент работает. Облачное соединение проверяется отдельно из ChatGPT.":"Проверьте автозапуск агента и дождитесь локальной проверки.";if(Packaged && ready && n==0){state.Text="Компоненты установлены";detail.Text="Для подключения требуется привязка компьютера."; }stamp.Text=Packaged?"":Watchdog();grants.Text=PermissionText();toggle.Text=paused&&n==0?"Возобновить облачный доступ":"Приостановить облачный доступ";toggle.Enabled=ready&&!Packaged;pauseItem.Text=toggle.Text;pauseItem.Enabled=toggle.Enabled;statusItem.Text=state.Text;tray.Text="Архангел: "+state.Text;report="Архангел "+Version+"\r\nСостояние: "+state.Text+"\r\n"+stamp.Text+"\r\nРазрешения: "+grants.Text+"\r\nКомпоненты: "+(ready?"найдены":"неполная установка")+"\r\nПроверка облака: отдельно из ChatGPT."; }catch{state.Text="Не удалось проверить агент";detail.Text="Откройте диагностику или проверьте установку.";stamp.Text="";grants.Text="Нет данных";toggle.Enabled=false;pauseItem.Enabled=false;report="Архангел "+Version+"\r\nОшибка локальной проверки.";}}
 void Toggle(){
 if(busy||!Ready())return;
 if(Packaged){
  if(pairing!=null&&!pairing.HasExited)return;
  if(revoked){if(MessageBox.Show(this,"Удалить локальный ключ отозванного устройства и начать новый вход?","Архангел",MessageBoxButtons.YesNo,MessageBoxIcon.Question,MessageBoxDefaultButton.Button2)!=DialogResult.Yes)return;try{File.Delete(pairedPath);revoked=false;connection="Ожидание связи";}catch{ShowError("Не удалось удалить отозванный ключ.");return;}}
  try{pairing=Process.Start(new ProcessStartInfo(Path.Combine(InstallDir,"ArkhangelSetup.exe"),"--connect"){UseShellExecute=false});}
  catch{ShowError("Не удалось открыть мастер подключения.");}
  RefreshState();return;
 }
 try{bool resume=File.Exists(Flag)&&CountAgents(false)==0;string prompt=resume?"Возобновить ранее настроенный облачный доступ?":"Приостановить облачный доступ? Активная удалённая команда может быть прервана.";if(MessageBox.Show(this,prompt,"Архангел",MessageBoxButtons.YesNo,MessageBoxIcon.Question)!=DialogResult.Yes)return;busy=true;if(resume){File.Delete(Flag);}else{using(File.Open(Flag,FileMode.OpenOrCreate,FileAccess.Write,FileShare.Read)){}CountAgents(true);}}catch{ShowError("Не удалось изменить состояние агента. Проверьте диагностику.");}finally{busy=false;RefreshState();}}
 void ApplyTheme(){Color bg=dark?Color.FromArgb(18,19,24):Color.FromArgb(247,246,243),surface=dark?Color.FromArgb(30,32,41):Color.White,ink=dark?Color.FromArgb(242,241,245):Color.FromArgb(37,36,46),muted=dark?Color.FromArgb(167,169,180):Color.FromArgb(93,95,107),accent=dark?Color.FromArgb(197,183,245):Color.FromArgb(99,80,152);BackColor=bg;ForeColor=ink;card.BackColor=permissionCard.BackColor=surface;card.ForeColor=permissionCard.ForeColor=ink;foreach(Control c in Controls)if(c is Label)c.ForeColor=ink;eyebrow.ForeColor=muted;detail.ForeColor=stamp.ForeColor=grants.ForeColor=muted;foreach(Button b in new[]{theme,docs,diagnostic}){b.BackColor=surface;b.ForeColor=ink;b.FlatAppearance.BorderColor=muted;}toggle.BackColor=accent;toggle.ForeColor=dark?Color.FromArgb(28,23,42):Color.White;toggle.FlatAppearance.BorderColor=accent;}
 void ShowError(string s){MessageBox.Show(this,s,"Архангел",MessageBoxButtons.OK,MessageBoxIcon.Warning);}
 protected override void OnFormClosing(FormClosingEventArgs e){
#if TASK_LINK_QA
 if(TaskMode){if(!CanCloseTasks()){e.Cancel=true;return;}base.OnFormClosing(e);return;}
#endif
if(!exiting&&e.CloseReason==CloseReason.UserClosing){e.Cancel=true;Hide();return;}base.OnFormClosing(e);}
 protected override void Dispose(bool disposing){if(disposing){timer.Dispose();tray.Visible=false;tray.Dispose();menu.Dispose();appIcon.Dispose();}base.Dispose(disposing);}
#if TASK_LINK_QA
 [STAThread] static int Main(string[] args){
  if(Packaged||args.Length!=2||args[0]!="--task-qa")return 2;
  Application.EnableVisualStyles();Application.SetCompatibleTextRenderingDefault(false);
  using(var p=new PanelWindow(true)){p.ConfigureTasks(args[1]);Application.Run(p);}return 0;
 }
#else
 [STAThread] static int Main(string[] args){if(args.Length==1&&args[0]=="--check-package")return Packaged&&Ready()?0:3;Application.EnableVisualStyles();Application.SetCompatibleTextRenderingDefault(false);if(args.Length==1&&args[0]=="--self-test"){using(var p=new PanelWindow(true)){p.CreateControl();if(State(false,false,0)!="Требуется установка агента"||State(true,true,0)!="Доступ приостановлен"||State(true,false,1)!="Агент запущен"||State(true,false,2)!="Несколько экземпляров агента")return 1;p.dark=false;p.ApplyTheme();return p.Controls.Count>=8?0:2;}}bool created;using(var mutex=new Mutex(true,"Local\\ArkhangelPanelPreview030",out created)){if(!created){MessageBox.Show("Панель уже запущена. Проверьте системный трей.","Архангел");return 0;}Application.Run(new PanelWindow());return 0;}}

#endif
}}
