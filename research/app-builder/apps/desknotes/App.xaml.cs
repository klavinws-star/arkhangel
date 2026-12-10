using System.Windows;
namespace Desknotes;
public partial class App : Application {
 protected override void OnStartup(StartupEventArgs e){base.OnStartup(e);try{
 if(e.Args.Length==2&&e.Args[0]=="--selftest"){Environment.ExitCode=Store.SelfTest(e.Args[1]);Shutdown();return;}
 if(e.Args.Length!=1)throw new InvalidOperationException("Specify a dedicated existing Desknotes workspace.");
 MainWindow=new MainWindow(new Store(e.Args[0]));MainWindow.Show();
 }catch(Exception ex){MessageBox.Show(ex.Message,"Desknotes",MessageBoxButton.OK,MessageBoxImage.Error);Shutdown(1);}}
}