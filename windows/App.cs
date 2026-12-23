using System;
using System.Diagnostics;
using System.IO;
using System.Net;
using System.Net.Http;
using System.Reflection;
using System.Security.Cryptography;
using System.Text;
using System.Threading;
using System.Web.Script.Serialization;
using System.Windows.Forms;
[assembly: AssemblyVersion(Build.Version)]
[assembly: AssemblyCompany("Neteam Solutions")]
[assembly: AssemblyProduct("Neteam Arcade")]

class App {
    const string title = "Neteam Solutions   /   Arcade";
    static string game = Path.Combine(AppDomain.CurrentDomain.BaseDirectory,"game","Arcade.exe");
    public class Release { public string version {get;set;} public string sha256 {get;set;} public string signature {get;set;} }
    [STAThread] static void Main(string[] args) {
        bool manual=args.Length==2 && args[0]=="--check";
        bool offer=false;
        try {
            ServicePointManager.SecurityProtocol |= SecurityProtocolType.Tls12;
            using(var http=new HttpClient(new HttpClientHandler {UseProxy=false, AllowAutoRedirect=false})) {
                http.Timeout=TimeSpan.FromSeconds(60);
                http.MaxResponseContentBufferSize=10485760;
                string json;
                using(var checkCts=new CancellationTokenSource(TimeSpan.FromSeconds(manual?12:3))) {
                    using(var res=http.GetAsync(Build.Server+"/release.json",checkCts.Token).GetAwaiter().GetResult()) {
                        res.EnsureSuccessStatusCode();
                        json=res.Content.ReadAsStringAsync().GetAwaiter().GetResult();
                    }
                }
                var release=new JavaScriptSerializer().Deserialize<Release>(json);
                var payload=Encoding.UTF8.GetBytes("NeteamArcade\n"+release.version+"\n"+release.sha256);
                using(var rsa=new RSACryptoServiceProvider()) {
                    rsa.PersistKeyInCsp=false;
                    rsa.FromXmlString(Build.Key);
                    if(!rsa.VerifyData(payload,"SHA256",Convert.FromBase64String(release.signature)))
                        throw new InvalidDataException("The update signature is invalid.");
                }
                var available=new Version(release.version);
                if(available>new Version(Build.Version)) {
                    offer=true;
                    if(MessageBox.Show("Install version "+available+" now? The game will close and reopen. Standings and preferences are preserved.",title,MessageBoxButtons.YesNo)==DialogResult.Yes) {
                        var bytes=http.GetByteArrayAsync(Build.Server+"/NeteamArcadeSetup.exe").GetAwaiter().GetResult();
                        using(var sha=SHA256.Create())
                            if(BitConverter.ToString(sha.ComputeHash(bytes)).Replace("-","")!=release.sha256)
                                throw new InvalidDataException("The installer does not match the release.");
                        string path=Path.Combine(Path.GetTempPath(),"NeteamUpdate-"+Guid.NewGuid()+".exe");
                        using(var file=new FileStream(path,FileMode.CreateNew,FileAccess.Write,FileShare.None))file.Write(bytes,0,bytes.Length);
                        if(manual) {
                            using(var client=Process.GetProcessById(int.Parse(args[1]))) {
                                if(!String.Equals(client.MainModule.FileName,game,StringComparison.OrdinalIgnoreCase) ||
                                    !client.CloseMainWindow() || !client.WaitForExit(15000))
                                    throw new Exception("Please close the game and start the update again.");
                            }
                        }
                        Process.Start(path,"--upgrade "+Process.GetCurrentProcess().Id);
                        return;
                    }
                } else if(manual) MessageBox.Show("You are up to date. Installed version "+Build.Version,title);
            }
        } catch(Exception e) {
            if(manual || offer || e is InvalidDataException) MessageBox.Show("Could not update. "+e.Message,title);
        }
        if(!manual) {
            try {
                Process.Start(new ProcessStartInfo(game,"-- --server="+Build.Server+" --version="+Build.Version) {
                    WorkingDirectory=Path.GetDirectoryName(game)
                });
            } catch(Exception e) { MessageBox.Show(e.Message,title); }
        }
    }
}
