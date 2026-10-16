// Naval Voyages: the scene as a Windows application. A WebView2 window (the Edge engine already in Windows)
// shows index.html from the application's own folder through a virtual host, so there is no browser, no Node
// and no local server. Saved camera views are written next to index.html (and mirrored into the sibling
// Wallpaper Engine copy), as server.js does in the browser version.
// Build: app\build.cmd (the C# compiler of the .NET Framework that comes with Windows).
using System;
using System.Collections;
using System.Collections.Generic;
using System.Drawing;
using System.IO;
using System.Reflection;
using System.Text;
using System.Threading.Tasks;
using System.Web.Script.Serialization;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

[assembly: AssemblyTitle("Naval Voyages")]
[assembly: AssemblyProduct("Naval Voyages")]
[assembly: AssemblyDescription("Bismarck 1941 and Yamato 1945: historical reconstructions at sea")]
[assembly: AssemblyVersion("1.0.0.0")]
[assembly: AssemblyFileVersion("1.0.0.0")]

static class Program
{
    [STAThread]
    static void Main(string[] args)
    {
        Application.EnableVisualStyles();
        Application.SetCompatibleTextRenderingDefault(false);
        Application.Run(new MainForm(args));
    }
}

class MainForm : Form
{
    const string Host = "naval.voyages";
    readonly WebView2 web = new WebView2();
    readonly string root;
    readonly string[] args;
    bool fullscreen;
    FormWindowState savedState;
    Rectangle savedBounds;

    public MainForm(string[] args)
    {
        this.args = args;
        root = AppDomain.CurrentDomain.BaseDirectory;
        Text = "Naval Voyages";
        try { Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath); } catch (Exception) { }
        BackColor = Color.Black;
        StartPosition = FormStartPosition.CenterScreen;
        ClientSize = new Size(1600, 900);
        MinimumSize = new Size(800, 450);
        WindowState = FormWindowState.Maximized;
        web.Dock = DockStyle.Fill;
        web.DefaultBackgroundColor = Color.Black;
        web.KeyDown += OnKey;
        Controls.Add(web);
        Load += async (s, e) => await Start();
        // minimised: the page is hidden, so it stops drawing (requestAnimationFrame pauses) until restored
        Resize += delegate { web.Visible = WindowState != FormWindowState.Minimized; };
    }

    bool Has(string flag) { return Array.IndexOf(args, flag) >= 0; }

    async Task Start()
    {
        if (!File.Exists(Path.Combine(root, "index.html")))
        {
            MessageBox.Show(this, "index.html не найден рядом с программой:\n" + root, "Naval Voyages", MessageBoxButtons.OK, MessageBoxIcon.Error);
            Close();
            return;
        }
        string data = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "NavalVoyages", "WebView2");
        // The engine may rest when the window is minimised or covered by other windows (it used to be told not
        // to, and kept a laptop at full load in the background). The GPU block list is for web pages.
        var options = new CoreWebView2EnvironmentOptions("--ignore-gpu-blocklist --autoplay-policy=no-user-gesture-required");
        CoreWebView2Environment env;
        try
        {
            env = await CoreWebView2Environment.CreateAsync(null, data, options);
            await web.EnsureCoreWebView2Async(env);
        }
        catch (Exception ex)
        {
            MessageBox.Show(this, "Не удалось запустить WebView2 (движок Edge в Windows):\n" + ex.Message, "Naval Voyages", MessageBoxButtons.OK, MessageBoxIcon.Error);
            Close();
            return;
        }
        CoreWebView2 core = web.CoreWebView2;
        core.SetVirtualHostNameToFolderMapping(Host, root, CoreWebView2HostResourceAccessKind.Allow);
        core.Settings.AreDefaultContextMenusEnabled = false;
        core.Settings.AreDevToolsEnabled = Has("--devtools");
        core.Settings.IsStatusBarEnabled = false;
        core.Settings.AreBrowserAcceleratorKeysEnabled = false;
        core.Settings.IsZoomControlEnabled = false;
        core.WebMessageReceived += OnMessage;
        core.DocumentTitleChanged += delegate { Text = core.DocumentTitle; };
        core.ContainsFullScreenElementChanged += delegate { SetFullscreen(core.ContainsFullScreenElement); };
        // a link to the notes opens in the normal browser
        core.NewWindowRequested += delegate (object s, CoreWebView2NewWindowRequestedEventArgs e)
        {
            e.Handled = true;
            Uri u;
            if (Uri.TryCreate(e.Uri, UriKind.Absolute, out u) && u.Host == Host)
            {
                string file = Path.Combine(root, Uri.UnescapeDataString(u.AbsolutePath.TrimStart('/')));
                if (File.Exists(file)) System.Diagnostics.Process.Start(file);
            }
        };
        string query = "mode=game";
        foreach (string a in args) if (a.StartsWith("--scene=")) query += "&scenario=" + Uri.EscapeDataString(a.Substring(8));
        if (Has("--fullscreen")) SetFullscreen(true);
        core.Navigate("https://" + Host + "/index.html?" + query);
    }

    // F11 or Alt+Enter: full screen without the window frame
    void OnKey(object sender, KeyEventArgs e)
    {
        if (e.KeyCode == Keys.F11 || (e.KeyCode == Keys.Enter && e.Alt)) { SetFullscreen(!fullscreen); e.Handled = true; }
    }

    void SetFullscreen(bool on)
    {
        if (on == fullscreen) return;
        fullscreen = on;
        if (on)
        {
            savedState = WindowState; savedBounds = Bounds;
            FormBorderStyle = FormBorderStyle.None;
            WindowState = FormWindowState.Normal;
            Bounds = Screen.FromControl(this).Bounds;
        }
        else
        {
            FormBorderStyle = FormBorderStyle.Sizable;
            Bounds = savedBounds;
            WindowState = savedState;
        }
    }

    // {type:'views', id, list}: the saved free-camera views (js/views.js); the answer carries the same id
    void OnMessage(object sender, CoreWebView2WebMessageReceivedEventArgs e)
    {
        var json = new JavaScriptSerializer { MaxJsonLength = 1 << 20 };
        Dictionary<string, object> msg = null;
        try { msg = json.DeserializeObject(e.WebMessageAsJson) as Dictionary<string, object>; } catch (Exception) { }
        if (msg == null || !msg.ContainsKey("type") || (msg["type"] as string) != "views") return;
        string id = msg.ContainsKey("id") ? msg["id"] as string : null;
        bool ok = false; int saved = 0;
        {
            try
            {
                var list = msg.ContainsKey("list") ? msg["list"] as object[] : null;
                string text = json.Serialize(list);
                if (text.Length > 262144) throw new InvalidDataException("too large");
                if (list == null || list.Length > 200) throw new InvalidDataException("not a list");
                foreach (object o in list)
                {
                    var v = o as Dictionary<string, object>;
                    if (v == null || !(v.ContainsKey("name") && v["name"] is string) || ((string)v["name"]).Length > 80) throw new InvalidDataException("bad view");
                    var pivot = v.ContainsKey("pivot") ? v["pivot"] as object[] : null;
                    if (pivot == null || pivot.Length != 3) throw new InvalidDataException("bad pivot");
                    foreach (string k in new[] { "yaw", "pitch", "dist" }) if (!v.ContainsKey(k) || !IsNumber(v[k])) throw new InvalidDataException("bad " + k);
                }
                var targets = new List<string> { Path.Combine(root, "views.json") };
                string dir = root.TrimEnd('\\', '/'), name = Path.GetFileName(dir);
                string sibling = Path.Combine(Path.GetDirectoryName(dir), name == "BismarckAtlantic" ? "bismarck_ocean" : "BismarckAtlantic");
                if (File.Exists(Path.Combine(sibling, "index.html"))) targets.Add(Path.Combine(sibling, "views.json"));
                foreach (string t in targets) File.WriteAllText(t, text, new UTF8Encoding(false));
                ok = true; saved = list.Length;
            }
            catch (Exception) { ok = false; }
        }
        web.CoreWebView2.PostWebMessageAsJson(json.Serialize(new Dictionary<string, object> { { "type", "views" }, { "id", id }, { "ok", ok }, { "saved", saved } }));
    }

    static bool IsNumber(object x) { return x is int || x is long || x is double || x is decimal; }
}
