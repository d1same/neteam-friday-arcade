using System;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Threading.Tasks;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
sealed partial class Arcade {
    void TestSetup(){
        ShowInTaskbar=false;
        WindowState=FormWindowState.Normal;
        StartPosition=FormStartPosition.Manual;
        Location=new Point(-3000,0);
        ClientSize=new Size(1366,768);
    }
    async Task WaitFor(string selector) {
        for(int i=0;i<60;i++){
            if(await view.CoreWebView2.ExecuteScriptAsync("!!document.querySelector('"+selector+"')")=="true")return;
            await Task.Delay(150);
        }
        throw new Exception("Waiting for "+selector+" "+await view.CoreWebView2.ExecuteScriptAsync("document.body.innerText.slice(-500)"));
    }
    async Task Press(string selector){
        await WaitFor(selector);
        await view.CoreWebView2.ExecuteScriptAsync("document.querySelector('"+selector+"').click()");
    }
    async Task Screenshot(string label){
        using(var output=File.Create(Path.Combine(folder,label+".jpg")))
        await view.CoreWebView2.CapturePreviewAsync(CoreWebView2CapturePreviewImageFormat.Jpeg,output);
    }
    async Task RunTest(CoreWebView2Environment env){
        try {
            await WaitFor("[data-act=switch]");
            await Task.Delay(2400);
            Alert(await view.CoreWebView2.ExecuteScriptAsync("document.querySelector('.server').innerText"));
            await Screenshot("lobby");
            await Press("[data-act=settings]");
            await WaitFor("[data-act=updates]");
            await Press("[data-act=close]");
            await Press("[data-act=switch]");
            await Task.Delay(1100);
            foreach(string key in new[]{"pulse","apex","orbit"}){
                await Press("[data-act=join][data-game="+key+"]:enabled");
                await Press("[data-act=start]");
                await WaitFor("#stage:not([hidden]) canvas");
                await Task.Delay(6200);
                await Screenshot(key);
                Alert(await view.CoreWebView2.ExecuteScriptAsync("document.querySelector('.performance').innerText"));
                long used=Process.GetCurrentProcess().PrivateMemorySize64;
                foreach(var process in env.GetProcessInfos()){
                    try{ used+=Process.GetProcessById((int)process.ProcessId).PrivateMemorySize64; }catch(ArgumentException){}
                }
                Alert(key+" private MB "+used/1048576);
                await Press(".exit");
                await Task.Delay(700);
                if(await view.CoreWebView2.ExecuteScriptAsync("!!document.querySelector('[data-act=leave]')")=="true")await Press("[data-act=leave]");
            }
            Alert("PASS");
        }finally{ Close(); }
    }
}
