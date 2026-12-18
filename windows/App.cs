using System;
using System.IO;
using System.Drawing;
using System.Diagnostics;
using System.Net.Http;
using System.Reflection;
using System.Security.Cryptography;
using System.Text;
using System.Threading.Tasks;
using System.Web.Script.Serialization;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

[assembly: AssemblyVersion(Build.Version)]
[assembly: AssemblyProduct("Neteam Arcade")]
[assembly: AssemblyCompany("Neteam Solutions")]

sealed partial class Arcade : Form {
    readonly WebView2 view = new WebView2();
    readonly string folder = AppDomain.CurrentDomain.BaseDirectory;
    const string Origin = "http://arcade.example";
    bool checking;
    FormWindowState previous;
    readonly HttpClient http = new HttpClient(new HttpClientHandler { AllowAutoRedirect = false }) {
        Timeout = TimeSpan.FromSeconds(60), MaxResponseContentBufferSize = 67108864
    };
    [STAThread] static void Main() {
        Application.EnableVisualStyles();
        Application.Run(new Arcade());
    }
    Arcade() {
        Text = "Neteam Solutions   /   Arcade   " + Build.Version;
        Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath);
        view.Dock = DockStyle.Fill;
        view.DefaultBackgroundColor = BackColor = Color.FromArgb(10,15,24);
        Controls.Add(view);
        WindowState = FormWindowState.Maximized;
        KeyPreview = true;
        Shown += Boot;
#if QA
        TestSetup();
#endif
    }
    void Fullscreen(bool enter) {
        if (enter == (FormBorderStyle == FormBorderStyle.None)) return;
        if(enter) previous = WindowState;
        WindowState = FormWindowState.Normal;
        FormBorderStyle = enter ? FormBorderStyle.None : FormBorderStyle.Sizable;
        WindowState = enter ? FormWindowState.Maximized : previous;
    }
    async void Boot(object sender, EventArgs args) {
        try {
            var profile = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"Neteam Solutions","Arcade","Profile");
#if QA
            profile = Path.Combine(folder,"qa-profile");
#endif
            #if !QA
            var cache=Path.Combine(Path.GetDirectoryName(profile),"Updates");
            if(Directory.Exists(cache)) {
                foreach(string file in Directory.GetFiles(cache,"NeteamUpdate-*.exe")){
                    try {
                        if(File.GetLastWriteTimeUtc(file)<DateTime.UtcNow.AddHours(-1))File.Delete(file);
                    } catch(IOException) {} catch(UnauthorizedAccessException) {}
                }
            }
#endif
            var env = await CoreWebView2Environment.CreateAsync(null,profile);
            await view.EnsureCoreWebView2Async(env);
            var core = view.CoreWebView2;
            core.Settings.AreDevToolsEnabled = false;
            core.Settings.AreDefaultContextMenusEnabled = false;
            core.Settings.IsZoomControlEnabled = false;
            core.Settings.AreHostObjectsAllowed = false;
            core.Settings.IsStatusBarEnabled = false;
            core.Settings.AreBrowserAcceleratorKeysEnabled = false;
            core.SetVirtualHostNameToFolderMapping("arcade.example",Path.Combine(folder,"game"),CoreWebView2HostResourceAccessKind.DenyCors);
            core.NewWindowRequested += (s,e) => e.Handled = true;
            core.NavigationStarting += (s,e) => e.Cancel = !e.Uri.StartsWith(Origin+"/index.html?",StringComparison.Ordinal);
            core.DownloadStarting += (s,e) => e.Cancel = true;
            core.ContainsFullScreenElementChanged += (s,e) => Fullscreen(core.ContainsFullScreenElement);
            core.WebMessageReceived += (s,e) => {
                if(!e.Source.StartsWith(Origin+"/index.html?",StringComparison.Ordinal))return;
                if(e.WebMessageAsJson=="\"updates\"") Check(true);
                if(e.WebMessageAsJson=="\"startup\"") Check(false);
                if(e.WebMessageAsJson=="\"fullscreen\"") Fullscreen(FormBorderStyle!=FormBorderStyle.None);
            };
            core.Navigate(Origin+"/index.html?desktop="+Build.Version+"&server="+Uri.EscapeDataString(Build.Server));
#if QA
            await RunTest(env);
#endif
        } catch(Exception e) {
            Alert("Unable to start. Check the Microsoft Edge WebView2 Runtime and graphics driver.\n"+e.Message);
            Close();
        }
    }
    void Alert(string message) {
#if QA
        File.AppendAllText(Path.Combine(folder,"test.log"),message+Environment.NewLine);
#else
        MessageBox.Show(this,message,Text);
#endif
    }
    sealed class Release {
        public string version {get;set;}
        public string sha256 {get;set;}
        public string signature {get;set;}
    }
    async void Check(bool manual) {
        if(checking) { if(manual) Alert("An update check is already running."); return; }
        checking=true;
        try {
            var json=await http.GetStringAsync(Build.Server+"/release.json?current="+Build.Version);
            var r=new JavaScriptSerializer {MaxJsonLength=4096}.Deserialize<Release>(json);
            using(var rsa=new RSACryptoServiceProvider()) {
                rsa.PersistKeyInCsp=false;
                rsa.FromXmlString(Build.Key);
                if(!rsa.VerifyData(Encoding.UTF8.GetBytes("NeteamArcade\n"+r.version+"\n"+r.sha256),"SHA256",Convert.FromBase64String(r.signature)))
                    throw new InvalidDataException("Invalid publisher signature.");
            }
            var available=new Version(r.version);
#if QA
            Alert("Verified release "+available);
            if(!manual)return;
#endif
            if(available<=new Version(Build.Version)) {
                if(manual) Alert("You have the latest version on this server ("+Build.Version+").");
                return;
            }
            // Never force a running player out of a match or accept a URL from the page.
            if(!manual && await view.CoreWebView2.ExecuteScriptAsync("document.body.classList.contains('playing')")=="true") return;
            if(MessageBox.Show(this,"Version "+available+" is available. Update and restart now?\nYour profile and server results are kept.",Text,MessageBoxButtons.YesNo)!=DialogResult.Yes) return;
            manual=true;
            Enabled=false;
            Text="Neteam Arcade   /   Downloading and verifying "+available;
            var bytes=await http.GetByteArrayAsync(Build.Server+"/NeteamArcadeSetup.exe");
            using(var sha=SHA256.Create()) {
                if(BitConverter.ToString(sha.ComputeHash(bytes)).Replace("-","")!=r.sha256)
                    throw new InvalidDataException("The installer did not match the signed release.");
            }
            var cache=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"Neteam Solutions","Arcade","Updates");
            Directory.CreateDirectory(cache);
            var path=Path.Combine(cache,"NeteamUpdate-"+Guid.NewGuid()+".exe");
            using(var stream=new FileStream(path,FileMode.CreateNew,FileAccess.Write,FileShare.None)) stream.Write(bytes,0,bytes.Length);
            Process.Start(path,"--upgrade "+Process.GetCurrentProcess().Id);
            Close();
        } catch(Exception e) {
            #if QA
            Alert("Update check: "+e.Message);
#endif
            if(manual && !IsDisposed) { Enabled=true; Alert("Update unavailable. Your installed game is unchanged.\n"+e.Message); }
        } finally {
            checking=false;
            if(!IsDisposed){ Enabled=true; Text="Neteam Solutions   /   Arcade   "+Build.Version; }
        }
    }
}
