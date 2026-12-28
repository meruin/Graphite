// Graphite's window. The interface is in the ui folder, everything on disk is in Files.cs
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.Globalization;
using System.IO;
using System.IO.Pipes;
using System.Linq;
using System.Reflection;
using System.Runtime.InteropServices;
using System.Security.Principal;
using System.Text;
using System.Threading;
using System.Threading.Tasks;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;
using Map = System.Collections.Generic.Dictionary<string, object>;

[assembly: AssemblyTitle("Graphite")]
[assembly: AssemblyProduct("Graphite")]
[assembly: AssemblyDescription("Graphite")]
[assembly: AssemblyVersion("0.1.0.0")]
[assembly: AssemblyFileVersion("0.1.0.0")]

namespace Graphite {
  static class Program {
    public static string AppDir = Path.GetDirectoryName(Application.ExecutablePath), Data; static string name;
    [STAThread] static int Main(string[] args) {
      var list = args.ToList(); int d = list.IndexOf("--data"); Data = d >= 0 && d + 1 < list.Count ? Path.GetFullPath(list[d + 1]) : Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData), "Graphite");
      int h = 17; foreach (var c in Data.ToLowerInvariant()) h = unchecked(h * 31 + c); name = "Graphite-" + WindowsIdentity.GetCurrent().User.Value + "-" + (uint)h; bool mine, quit = list.Contains("--quit");
      using (var m = new Mutex(true, "Local\\" + name, out mine)) {
        if (!mine) { AllowSetForegroundWindow(-1); return Send(quit ? "--quit" : "--show") ? 0 : 1; } if (quit) return 0;
        Application.EnableVisualStyles(); Application.SetCompatibleTextRenderingDefault(false); using (var w = new MainWindow()) { Listen(w); Application.Run(w); }
      } return 0;
    }
    static bool Send(string a) { try { using (var p = new NamedPipeClientStream(".", name, PipeDirection.Out)) { p.Connect(4000); using (var w = new StreamWriter(p, new UTF8Encoding(false))) w.WriteLine(a); } return true; } catch (Exception) { return false; } }
    static void Listen(MainWindow w) {
      new Thread(() => { while (true) try {
        var sec = new PipeSecurity(); sec.AddAccessRule(new PipeAccessRule(WindowsIdentity.GetCurrent().User, PipeAccessRights.FullControl, System.Security.AccessControl.AccessControlType.Allow));
        using (var p = new NamedPipeServerStream(name, PipeDirection.In, 1, PipeTransmissionMode.Byte, PipeOptions.None, 0, 0, sec)) { p.WaitForConnection(); using (var r = new StreamReader(p, Encoding.UTF8)) { var l = r.ReadToEnd(); w.BeginInvoke((Action)(() => { if (l.Contains("--quit")) w.Close(); else w.Front(); })); } }
      } catch (IOException) { Thread.Sleep(200); } catch (InvalidOperationException) { return; } }) { IsBackground = true }.Start();
    }
    [DllImport("user32.dll")] static extern bool AllowSetForegroundWindow(int pid);
  }

  class MainWindow : Form {
    const string Home = "https://graphite.example/"; readonly WebView2 web = new WebView2(); readonly Vault vault; readonly string settingsFile; Map settings; readonly Label wait = new Label(); bool ready, asked, done, full; Rectangle before; FormWindowState beforeState;
    public MainWindow() {
      Directory.CreateDirectory(Program.Data); vault = new Vault(Program.Data); settingsFile = Path.Combine(Program.Data, "graphite.json"); settings = Json.ReadFile(settingsFile);
      Text = "Graphite"; Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath); BackColor = Color.FromArgb(15, 17, 19); AutoScaleMode = AutoScaleMode.Dpi; MinimumSize = new Size(760, 520); StartPosition = FormStartPosition.CenterScreen; ClientSize = new Size(1320, 840); Restore();
      wait.Text = "Starting…"; wait.ForeColor = Color.FromArgb(160, 170, 178); wait.Font = new Font("Segoe UI", 11f); wait.Dock = DockStyle.Fill; wait.TextAlign = ContentAlignment.MiddleCenter; web.Dock = DockStyle.Fill; web.DefaultBackgroundColor = BackColor; web.Visible = false; Controls.Add(web); Controls.Add(wait); Load += async (s, e) => await Begin();
    }
    void Put(string k, object v) { settings[k] = v; try { Disk.Write(settingsFile, Json.Write(settings)); } catch (IOException) { } catch (UnauthorizedAccessException) { } }
    protected override void OnHandleCreated(EventArgs e) { base.OnHandleCreated(e); Tint(!Equals(settings.Get("dark"), false)); }
    void Tint(bool dark) { int on = dark ? 1 : 0; DwmSetWindowAttribute(Handle, 20, ref on, 4); int v = ColorTranslator.ToWin32(dark ? Color.FromArgb(21, 43, 42) : Color.FromArgb(207, 238, 230)); DwmSetWindowAttribute(Handle, 35, ref v, 4); BackColor = web.DefaultBackgroundColor = dark ? Color.FromArgb(15, 17, 19) : Color.FromArgb(241, 244, 245); }

    async Task Begin() {
      try {
        await web.EnsureCoreWebView2Async(await CoreWebView2Environment.CreateAsync(null, Path.Combine(Program.Data, "web"), new CoreWebView2EnvironmentOptions()));
        var c = web.CoreWebView2; var s = c.Settings; s.AreDefaultContextMenusEnabled = false; s.IsStatusBarEnabled = false; s.AreBrowserAcceleratorKeysEnabled = false; s.IsZoomControlEnabled = false; s.IsPasswordAutosaveEnabled = false; s.IsGeneralAutofillEnabled = false; s.AreDevToolsEnabled = false; s.IsSwipeNavigationEnabled = false; s.IsPinchZoomEnabled = false;
        c.SetVirtualHostNameToFolderMapping("graphite.example", Path.Combine(Program.AppDir, "ui"), CoreWebView2HostResourceAccessKind.DenyCors); c.SetVirtualHostNameToFolderMapping("files.graphite.example", vault.Pictures, CoreWebView2HostResourceAccessKind.DenyCors);
        c.WebMessageReceived += OnMessage; c.NavigationStarting += (x, e) => { if (!e.Uri.StartsWith(Home)) { e.Cancel = true; Browse(e.Uri); } }; c.NewWindowRequested += (x, e) => { e.Handled = true; Browse(e.Uri); }; c.ProcessFailed += (x, e) => { if (e.ProcessFailedKind == CoreWebView2ProcessFailedKind.RenderProcessExited) BeginInvoke((Action)(() => web.Reload())); };
        if (settings.Str("version") != Application.ProductVersion) { await c.Profile.ClearBrowsingDataAsync(CoreWebView2BrowsingDataKinds.DiskCache); Put("version", Application.ProductVersion); } c.Navigate(Home + "index.html");
      } catch (Exception e) { Note("start", e); MessageBox.Show(e is WebView2RuntimeNotFoundException ? "Graphite needs Microsoft Edge WebView2, which is missing on this PC." : "Graphite could not start.\n\n" + e.Message, "Graphite", MessageBoxButtons.OK, MessageBoxIcon.Warning); done = true; Close(); }
    }
    static void Note(string what, Exception x) { try { File.AppendAllText(Path.Combine(Program.Data, "error.txt"), DateTime.Now + " " + what + "\n" + x + "\n\n"); } catch (IOException) { } }
    static void Browse(string u) { Uri x; if (Uri.TryCreate(u, UriKind.Absolute, out x) && (x.Scheme == "https" || x.Scheme == "http" || x.Scheme == "mailto")) Process.Start(new ProcessStartInfo(x.AbsoluteUri) { UseShellExecute = true }); }
    void Tell(string type, object data) { if (web.CoreWebView2 != null) web.CoreWebView2.PostWebMessageAsJson(Json.Write(new { type = type, data = data })); }

    async void OnMessage(object s, CoreWebView2WebMessageReceivedEventArgs e) {
      if (!e.Source.StartsWith(Home)) return; var m = Json.Read(e.WebMessageAsJson); object result = null; string bad = null;
      try { result = await Do(m.Str("name"), m.Obj("args")); } catch (Exception x) { bad = x is Problem ? x.Message : x is UnauthorizedAccessException || x is IOException ? "Windows didn't allow that. The file may be in use." : "Something went wrong. " + x.Message; if (!(x is Problem)) Note(m.Str("name"), x); }
      if (!IsDisposed && web.CoreWebView2 != null && m.ContainsKey("id")) web.CoreWebView2.PostWebMessageAsJson(Json.Write(new { id = m["id"], result = result, error = bad }));
    }
    static Task<object> Bg(Func<object> f) { return Task.Run(f); } static Task<object> Bg(Action f) { return Task.Run(() => { f(); return (object)true; }); }
    string Ask(string title, string name, string filter) { using (var d = new SaveFileDialog { Title = title, FileName = Disk.Plain(name), Filter = filter, AddExtension = true }) return d.ShowDialog(this) == DialogResult.OK ? d.FileName : null; }
    string[] Pick(string title, string filter, bool many) { using (var d = new OpenFileDialog { Title = title, Filter = filter, Multiselect = many }) return d.ShowDialog(this) == DialogResult.OK ? d.FileNames : null; }
    /// Everything the interface can ask for
    async Task<object> Do(string what, Map a) {
      var id = a.Str("id"); switch (what) {
        case "ready": ready = true; web.Visible = true; wait.Visible = false; web.Focus(); return null;
        case "theme": Tint(a.Bool("dark")); if (!Equals(settings.Get("dark"), a.Bool("dark"))) Put("dark", a.Bool("dark")); return null;
        case "load": return await Bg(() => vault.Load()); case "save": { var t = a.Str("text"); return await Bg(() => vault.Save(id, t)); } case "remove": { var x = a.Bool("empty"); return await Bg(() => vault.Remove(id, x)); }
        case "history": return await Bg(() => vault.History(id)); case "version": return await Bg(() => (object)vault.Version(id, a.Str("name")));
        case "asset": return await Bg(() => (object)vault.Picture(Convert.FromBase64String(a.Str("data"))));
        case "pickImage": { var f = Pick("Choose a picture", "Pictures|*.png;*.jpg;*.jpeg;*.gif;*.webp;*.bmp", false); return f == null ? null : await Bg(() => (object)vault.Picture(File.ReadAllBytes(f[0]))); }
        case "import": { var f = Pick("Choose files to bring in", "Pages|*.md;*.markdown;*.txt;*.html;*.htm;*.zip", true); return f == null ? null : await Bg(() => (object)f.SelectMany(x => (object[])vault.Import(x)).ToArray()); }
        case "export": { var k = a.Str("kind"); var f = Ask("Save this page", a.Str("name"), k == "html" ? "Web page|*.html" : "Markdown|*.md"); if (f == null) return false; return await Bg(() => vault.Export(f, k, a.Str("text"))); }
        case "pdf": { var f = Ask("Save this page", a.Str("name"), "PDF|*.pdf"); if (f == null) return false; var o = web.CoreWebView2.Environment.CreatePrintSettings(); o.ShouldPrintBackgrounds = true; o.ShouldPrintHeaderAndFooter = false; if (RegionInfo.CurrentRegion.IsMetric) { o.PageWidth = 8.27; o.PageHeight = 11.69; } var shade = web.DefaultBackgroundColor; web.DefaultBackgroundColor = Color.White; bool fine; try { fine = await web.CoreWebView2.PrintToPdfAsync(f, o); } finally { web.DefaultBackgroundColor = shade; } if (!fine) throw new Problem("The PDF could not be saved. It may be open in another program."); return true; }
        case "shoot": { var f = Ask("Save the canvas", a.Str("name"), "Picture|*.png"); if (f == null) return false; var r = await web.CoreWebView2.CallDevToolsProtocolMethodAsync("Page.captureScreenshot", Json.Write(new { format = "png", clip = new { x = a.Num("x"), y = a.Num("y"), width = a.Num("w"), height = a.Num("h"), scale = a.Num("scale") } })); File.WriteAllBytes(f, Convert.FromBase64String(Json.Read(r).Str("data"))); return true; }
        case "backup": { var f = Ask("Save a backup", "Graphite backup " + DateTime.Now.ToString("yyyy-MM-dd"), "Zip file|*.zip"); if (f == null) return false; await Bg(() => vault.Backup(f)); Process.Start("explorer.exe", "/select,\"" + f + "\""); return true; }
        case "restore": { var f = Pick("Choose a backup", "Graphite backup|*.zip", false); return f == null ? null : await Bg(() => vault.Restore(f[0])); }
        case "settings": return new { version = Application.ProductVersion, folder = vault.Root };
        case "openData": Process.Start("explorer.exe", "\"" + vault.Root + "\""); return true; case "browse": Browse(a.Str("url")); return true; case "full": Full(a.Bool("on")); return true;
        case "bye": done = true; BeginInvoke((Action)Close); return true;
      } throw new Problem("Unknown request.");
    }
    void Full(bool on) {
      if (on == full) return; full = on; if (on) { beforeState = WindowState; before = WindowState == FormWindowState.Normal ? Bounds : RestoreBounds; var b = Screen.FromHandle(Handle).Bounds; WindowState = FormWindowState.Normal; FormBorderStyle = FormBorderStyle.None; Bounds = b; } else { FormBorderStyle = FormBorderStyle.Sizable; Bounds = before; WindowState = beforeState; }
    }
    public void Front() { Show(); if (WindowState == FormWindowState.Minimized) ShowWindow(Handle, 9); Activate(); SetForegroundWindow(Handle); if (web.Visible) web.Focus(); }
    void Restore() {
      var b = settings.List("bounds").Select(Convert.ToInt32).ToArray(); if (b.Length != 4) return; var r = new Rectangle(b[0], b[1], b[2], b[3]);
      if (Screen.AllScreens.Any(x => { var i = Rectangle.Intersect(x.WorkingArea, r); return i.Width > 200 && i.Height > 100; })) { StartPosition = FormStartPosition.Manual; Bounds = r; } if (settings.Bool("maximized")) WindowState = FormWindowState.Maximized;
    }
    /// The interface gets a moment to save what was typed last
    protected override void OnFormClosing(FormClosingEventArgs e) {
      if (ready && !done) {
        if (!asked) { asked = true; Tell("closing", null); if (e.CloseReason != CloseReason.WindowsShutDown) { var t = new System.Windows.Forms.Timer { Interval = 3000 }; t.Tick += (s, x) => { t.Dispose(); done = true; Close(); }; t.Start(); } }
        if (e.CloseReason == CloseReason.WindowsShutDown) for (int i = 0; i < 100 && !done; i++) { Application.DoEvents(); Thread.Sleep(20); } else { e.Cancel = true; return; }
      }
      if (full) Full(false); var r = WindowState == FormWindowState.Normal ? Bounds : RestoreBounds; settings["maximized"] = WindowState == FormWindowState.Maximized; Put("bounds", new[] { r.X, r.Y, r.Width, r.Height }); base.OnFormClosing(e);
    }
    protected override void Dispose(bool d) { if (d) web.Dispose(); base.Dispose(d); }
    [DllImport("dwmapi.dll")] static extern int DwmSetWindowAttribute(IntPtr h, int a, ref int v, int n);
    [DllImport("user32.dll")] static extern bool ShowWindow(IntPtr h, int c);
    [DllImport("user32.dll")] static extern bool SetForegroundWindow(IntPtr h);
  }
}
