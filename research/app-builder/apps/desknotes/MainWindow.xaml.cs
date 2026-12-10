using System.Windows;
using System.Windows.Controls;
using System.Windows.Input;
using System.Diagnostics;
namespace Desknotes;
public partial class MainWindow:Window{
 readonly Store store;Guid id;bool loading=true,dirty=false;
 public MainWindow(Store s){store=s;InitializeComponent();loading=false;Refresh();Load(store.Notes.FirstOrDefault());PreviewKeyDown+=Keys;Closing+=(_,e)=>{if(dirty){e.Cancel=true;Say("Есть несохранённые изменения. Сохраните заметку перед закрытием.");}};Closed+=(_,_)=>store.Dispose();}
 void Say(string m,bool error=false){Notice.Text=m;Notice.Foreground=error?System.Windows.Media.Brushes.DarkRed:System.Windows.Media.Brushes.DarkSlateGray;}
 void Refresh(){loading=true;var q=Search.Text;List.ItemsSource=store.Notes.Where(n=>n.Title.Contains(q,StringComparison.CurrentCultureIgnoreCase)||n.Body.Contains(q,StringComparison.CurrentCultureIgnoreCase)).ToList();List.SelectedItem=store.Notes.FirstOrDefault(n=>n.Id==id);loading=false;}
 void Load(Note? n){loading=true;id=n?.Id??Guid.NewGuid();TitleBox.Text=n?.Title??"";BodyBox.Text=n?.Body??"";dirty=false;DiscardBtn.IsEnabled=false;State.Text=n==null?"Новая заметка":"Сохранено";loading=false;Refresh();}
 void Edited(object sender,TextChangedEventArgs e){if(loading)return;dirty=true;DiscardBtn.IsEnabled=true;State.Text="Не сохранено";}
 bool CanSwitch(){if(!dirty)return true;Say("Сначала сохраните изменения текущей заметки.",true);return false;}
 void SearchChanged(object sender,TextChangedEventArgs e){if(!loading)Refresh();}
 void Selected(object sender,SelectionChangedEventArgs e){if(loading||List.SelectedItem is not Note n||n.Id==id)return;if(CanSwitch())Load(n);else Refresh();}
 void NewClick(object sender,RoutedEventArgs e){if(CanSwitch()){Load(null);TitleBox.Focus();Say("Введите название и текст.");}}
 void DiscardClick(object sender,RoutedEventArgs e){Load(store.Notes.FirstOrDefault(n=>n.Id==id));Say("Несохранённые изменения отменены.");}
 void SaveClick(object sender,RoutedEventArgs e)=>Save();
 void Save(){try{var n=store.Save(id,TitleBox.Text,BodyBox.Text);Load(n);Say("Заметка сохранена на диске.");}catch(Exception e){Say("Не удалось сохранить: "+e.Message,true);}}
 void CopyClick(object sender,RoutedEventArgs e){try{Clipboard.SetText(BodyBox.Text);Say("Текст скопирован в буфер обмена.");}catch(Exception ex){Say("Буфер обмена недоступен: "+ex.Message,true);}}
 void ExportClick(object sender,RoutedEventArgs e){try{if(dirty||store.Notes.FirstOrDefault(n=>n.Id==id) is not Note n){Say("Сохраните заметку перед экспортом.",true);return;}var p=store.Export(n);Say("Создан файл "+System.IO.Path.GetFileName(p));}catch(Exception ex){Say("Экспорт не выполнен: "+ex.Message,true);}}
 void FolderClick(object sender,RoutedEventArgs e){try{Process.Start(new ProcessStartInfo(store.Root){UseShellExecute=true});Say("Запрошено открытие рабочей папки.");}catch(Exception ex){Say(ex.Message,true);}}
 void Keys(object sender,KeyEventArgs e){if(Keyboard.Modifiers==ModifierKeys.Control&&e.Key==Key.S){e.Handled=true;Save();}else if(Keyboard.Modifiers==ModifierKeys.Control&&e.Key==Key.N){e.Handled=true;NewClick(this,new RoutedEventArgs());}}
}