#if TASK_LINK_QA
using System;
using System.IO;
using System.Diagnostics;
using System.Drawing;
using System.Windows.Forms;
using System.Collections.Generic;
using System.Threading.Tasks;
using Arkhangel.QA;

namespace Arkhangel {
internal sealed partial class PanelWindow {
 readonly QaManagerSession taskSession=new QaManagerSession();
 string taskConfig;
 bool taskBusy;
 readonly Label taskState=new Label(), taskHint=new Label();
 readonly TextBox taskCode=new TextBox{ReadOnly=true,UseSystemPasswordChar=true};
 readonly Button taskStart=new Button(),taskAttach=new Button(),taskInventory=new Button(),taskPause=new Button(),taskResume=new Button(),taskRevoke=new Button(),taskStop=new Button(),taskOpen=new Button(),taskRefresh=new Button();
 readonly CheckBox taskReveal=new CheckBox{Text="Показать локальный код панели",AutoSize=true};
 bool TaskMode {get{return taskConfig!=null;}}
 void ConfigureTasks(string config){
  if(!Path.IsPathRooted(config)||!File.Exists(config))throw new IOException("Explicit QA configuration required");
  taskConfig=config;
  Text="ARKHANGEL - Task Manager QA";
  foreach(Control c in Controls)if(c.Top>=254)c.Visible=false;
  tray.Visible=false;timer.Stop();toggle.Enabled=false;docs.Enabled=false;diagnostic.Enabled=false;
  eyebrow.Text="ИНЖЕНЕРНАЯ ВЕРСИЯ / ЛОКАЛЬНО";
  state.Text="Диспетчер остановлен";
  detail.Text="Подключение ChatGPT не изменено. Используется отдельная рабочая область.";
  stamp.Text="Только явно запущенные задачи";
  ClientSize=new Size(540,570);
  taskState.Name="TaskStatus";taskState.AccessibleName="Task status";taskState.AutoSize=false;taskState.SetBounds(24,254,492,48);Controls.Add(taskState);
  taskHint.Text="Локальный клиент QA. Задачи, навыки и результаты доступны в подробной панели.";taskHint.SetBounds(24,310,492,42);Controls.Add(taskHint);
  AddTask(taskStart,"Запустить задачи",24,360,()=>{taskSession.Start(taskConfig);taskSession.WaitReady(10000);return "Диспетчер готов";});
  AddTask(taskAttach,"Подключить клиент",190,360,()=>{if(taskSession.PluginConfigured){taskSession.PublishPluginGrant();return "ChatGPT local tasks granted";}taskSession.AttachClient();return "Локальный QA-клиент подключён (не ChatGPT)";});
  AddTask(taskInventory,"Проверить файлы",356,360,()=>"Задача создана: "+taskSession.QueueInventory());
  AddTask(taskPause,"Пауза очереди",24,404,()=>{taskSession.OwnerRequest("/api/stop",new Dictionary<string,object>());return "Запрошена пауза";});
  AddTask(taskResume,"Продолжить",190,404,()=>{taskSession.OwnerRequest("/api/resume",new Dictionary<string,object>());return "Очередь возобновлена";});
  AddTask(taskRevoke,"Отозвать доступ",356,404,()=>{taskSession.RevokeClient();return "Доступ отозван";});
  AddTask(taskRefresh,"Диагностика",24,448,taskSession.Status);
  AddTask(taskOpen,"Подробности",190,448,()=>{Process.Start(new ProcessStartInfo(taskSession.Url){UseShellExecute=true});return "Подробная панель открыта";});
  AddTask(taskStop,"Остановить",356,448,()=>{if(!taskSession.Stop())throw new IOException("Stop unconfirmed");return "Диспетчер остановлен";});
  taskCode.SetBounds(24,493,492,26);taskCode.AccessibleName="Локальный код панели";Controls.Add(taskCode);
  taskReveal.SetBounds(24,526,300,26);taskReveal.CheckedChanged+=delegate{taskCode.UseSystemPasswordChar=!taskReveal.Checked;};Controls.Add(taskReveal);
  taskState.Text="Остановлено";TaskButtons();TaskTheme();
 }
 void AddTask(Button b,string name,int x,int y,Func<string> action){
  ButtonAt(b,name,x,y,160,36,this);b.Name=name.Replace(" ","");b.AccessibleName=name;
  b.Click+=async delegate{await TaskWork(action);};
  b.Paint+=delegate(object sender,PaintEventArgs e){
   if(b.Enabled)return;
   Color surface=card.BackColor,muted=dark?Color.FromArgb(167,169,180):Color.FromArgb(93,95,107);
   using(var brush=new SolidBrush(surface))e.Graphics.FillRectangle(brush,b.ClientRectangle);
   using(var pen=new Pen(muted))e.Graphics.DrawRectangle(pen,0,0,b.Width-1,b.Height-1);
   TextRenderer.DrawText(e.Graphics,b.Text,b.Font,b.ClientRectangle,muted,TextFormatFlags.HorizontalCenter|TextFormatFlags.VerticalCenter|TextFormatFlags.SingleLine|TextFormatFlags.EndEllipsis);
  };
 }
 void TaskButtons(){
  bool running=taskSession.Running,ready=running&&taskSession.Url!=null;
  taskStart.Enabled=!taskBusy&&!running&&!taskSession.ClientRunning;
  taskAttach.Enabled=!taskBusy&&ready&&taskSession.CanAttach; if(taskSession.PluginConfigured)taskAttach.Text="Connect ChatGPT";
  taskInventory.Enabled=!taskBusy&&ready&&taskSession.ClientUsable;
  taskPause.Enabled=taskResume.Enabled=taskRefresh.Enabled=taskOpen.Enabled=!taskBusy&&ready;
  taskRevoke.Enabled=!taskBusy&&running&&taskSession.ClientGrantIssued&&!taskSession.ClientGrantRevoked;
  taskStop.Enabled=!taskBusy&&(running||taskSession.ClientRunning);
  string code=ready?taskSession.Code:"";if(taskCode.Text!=code)taskCode.Text=code;if(!ready)taskReveal.Checked=false;taskReveal.Enabled=!taskBusy&&ready;theme.Enabled=!taskBusy;
  state.Text=running?"Диспетчер работает":"Диспетчер остановлен";
 }
 void TaskTheme(){
  if(!TaskMode)return;
  Color surface=card.BackColor,ink=ForeColor,muted=dark?Color.FromArgb(167,169,180):Color.FromArgb(93,95,107);
  foreach(var b in new[]{taskStart,taskAttach,taskInventory,taskPause,taskResume,taskRevoke,taskStop,taskOpen,taskRefresh}){b.BackColor=surface;b.ForeColor=ink;b.FlatAppearance.BorderColor=muted;}
  taskState.ForeColor=ink;taskHint.ForeColor=muted;taskReveal.ForeColor=ink;
  taskCode.BackColor=surface;taskCode.ForeColor=ink;
 }
 async Task TaskWork(Func<string> action){
  if(taskBusy)return;taskBusy=true;taskState.Text="Выполняется...";TaskButtons();
  try{taskState.Text=await Task.Run(action);}
  catch{taskState.Text="Результат не подтверждён. Остановите или проверьте перед повтором.";}
  finally{taskBusy=false;TaskButtons();}
 }
 bool CanCloseTasks(){
  if(!TaskMode)return true;
  if(taskBusy||taskSession.Running||taskSession.ClientRunning){taskState.Text="Перед закрытием остановите задачи.";return false;}
  taskSession.Dispose();return true;
 }
}
}
#endif
