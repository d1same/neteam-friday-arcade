using System;
using System.IO;
using System.Net;
using System.Security.Cryptography;
using System.Diagnostics;
using System.Reflection;
using System.Threading.Tasks;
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
            ServicePointManager.SecurityProtocol |= SecurityProtocolType.Tls12;
            if(!Environment.Is64BitOperatingSystem) throw new Exception("A 64-bit version of Windows is required.");
            if(update) {
                try {
                    if(!Process.GetProcessById(int.Parse(args[1])).WaitForExit(30000)) throw new Exception("Close Neteam Arcade and try again.");
                } catch(ArgumentException) {}
            } else if(MessageBox.Show("Install Neteam Arcade "+Build.Version+" for your Windows account?\n\nRequires Windows 10 or 11 64-bit and access to the office LAN. The game opens after setup.",title,MessageBoxButtons.OKCancel)!=DialogResult.OK) return 1602;
            Directory.CreateDirectory(dir);
            string msi=Path.Combine(dir,"NeteamArcade.msi");
            Application.EnableVisualStyles();
            using(var form=new Form { Text=title, Width=460, Height=126, StartPosition=FormStartPosition.CenterScreen, FormBorderStyle=FormBorderStyle.FixedDialog, MaximizeBox=false, MinimizeBox=false })
            using(var web=new WebClient { Proxy=null }) {
                Exception error=null;
                bool done=false, canceled=false;
                var label=new Label { Left=17, Top=12, Width=411, Text="Downloading native game files..." };
                var progress=new ProgressBar { Left=17, Top=44, Width=410 };
                form.Controls.Add(label);
                form.Controls.Add(progress);
                web.DownloadProgressChanged+=(s,e)=> {
                    progress.Value=Math.Max(0,Math.Min(100,e.ProgressPercentage));
                    label.Text="Downloading Neteam Arcade     "+e.BytesReceived/1048576+" / "+e.TotalBytesToReceive/1048576+" MB";
                };
                form.FormClosing+=(s,e)=> { if(!done){canceled=true;e.Cancel=true;web.CancelAsync();} };
                form.Shown+=async (s,e)=> {
                    try {
                        await web.DownloadFileTaskAsync(new Uri(Build.Server+"/NeteamArcade.msi"),msi);
                        label.Text="Checking game files...";
                        using(var file=File.OpenRead(msi))
                        using(var sha=SHA256.Create())
                            if(BitConverter.ToString(sha.ComputeHash(file)).Replace("-","")!=Payload.Hash)
                                throw new InvalidDataException("The package changed or is incomplete. Fetch the latest installer from the LAN.");
                    } catch(Exception ex) { error=ex; }
                    finally { done=true;form.Close(); }
                };
                Application.Run(form);
                var wex=error as WebException;
                if(canceled && (error is TaskCanceledException || (wex!=null && wex.Status==WebExceptionStatus.RequestCanceled))) return 1602;
                if(error!=null)throw error;
            }
            var install=Process.Start(Path.Combine(Environment.SystemDirectory,"msiexec.exe"),"/i \""+msi+"\" /passive /norestart");
            install.WaitForExit();
            if(install.ExitCode!=0 && install.ExitCode!=3010) throw new Exception("Windows Installer returned "+install.ExitCode+". Close any open game windows and retry.");
            Process.Start(Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"Programs","NeteamArcade","NeteamArcade.exe"));
            return 0;
        } catch(Exception e) { MessageBox.Show(e.Message,title);return 1; }
        finally {
            try { if(Directory.Exists(dir)) Directory.Delete(dir,true); } catch(Exception) {}
        }
    }
}
