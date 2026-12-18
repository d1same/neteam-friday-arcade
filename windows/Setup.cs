using System;
using System.IO;
using System.Diagnostics;
using System.Reflection;
using System.Windows.Forms;
[assembly: AssemblyVersion(Build.Version)]
[assembly: AssemblyCompany("Neteam Solutions")]
[assembly: AssemblyProduct("Neteam Arcade Setup")]

class Setup {
    [STAThread] static int Main(string[] args) {
        const string title="Neteam Solutions   /   Arcade";
        string dir=Path.Combine(Path.GetTempPath(),"Neteam-"+Guid.NewGuid());
        try {
            bool update=args.Length==2 && args[0]=="--upgrade";
            if(!Environment.Is64BitOperatingSystem) throw new Exception("A 64-bit version of Windows is required.");
            if(update) {
                try {
                    if(!Process.GetProcessById(int.Parse(args[1])).WaitForExit(30000)) throw new Exception("Close Neteam Arcade and try again.");
                } catch(ArgumentException) {}
            } else if(MessageBox.Show("Install Neteam Arcade "+Build.Version+" for your Windows account?\n\nRequires Windows 10 or 11 and the Microsoft Edge WebView2 Runtime. The game opens after setup.",title,MessageBoxButtons.OKCancel)!=DialogResult.OK) return 1602;
            Directory.CreateDirectory(dir);
            string msi=Path.Combine(dir,"NeteamArcade.msi");
            using(var input=Assembly.GetExecutingAssembly().GetManifestResourceStream("game.msi"))
            using(var output=new FileStream(msi,FileMode.CreateNew,FileAccess.Write))input.CopyTo(output);
            var install=Process.Start(Path.Combine(Environment.SystemDirectory,"msiexec.exe"),"/i \""+msi+"\" /passive /norestart");
            install.WaitForExit();
            if(install.ExitCode!=0 && install.ExitCode!=3010) throw new Exception("Windows Installer returned "+install.ExitCode+". Close any open game windows and retry.");
            Process.Start(Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"Programs","NeteamArcade","NeteamArcade.exe"));
            return 0;
        } catch(Exception e) { MessageBox.Show(e.Message,title);return 1; }
        finally {
            try { File.Delete(Path.Combine(dir,"NeteamArcade.msi"));Directory.Delete(dir); } catch(IOException) {}
        }
    }
}
