// Graphite's installer and uninstaller. Installs for the current Windows user only, no administrator rights needed.
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Text;
using System.IO;
using System.IO.Compression;
using System.Linq;
using System.Reflection;
using System.Runtime.InteropServices;
using System.Threading;
using System.Threading.Tasks;
using System.Windows.Forms;
using Microsoft.Win32;

[assembly: AssemblyTitle("Graphite Setup")]
[assembly: AssemblyProduct("Graphite")]
[assembly: AssemblyVersion("0.1.0.0")]
[assembly: AssemblyFileVersion("0.1.0.0")]

static class Setup {
  const string Version = "0.1.0", Uninst = "Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\Graphite";
  public static readonly string Default = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "Programs", "Graphite");
  static string StartLink { get { return Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.Programs), "Graphite.lnk"); } } static string DeskLink { get { return Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory), "Graphite.lnk"); } }
  public static Action<double> Step = p => { }; public static string Target = Default; public static bool FilesOnly;
  [STAThread] static int Main(string[] a) {
    Application.EnableVisualStyles(); Application.SetCompatibleTextRenderingDefault(false);
    int x = Array.IndexOf(a, "--extract"); if (x >= 0) { Unpack(Path.GetFullPath(a[x + 1])); return 0; } // files only, no window, nothing is registered
    int t = Array.IndexOf(a, "--try"); if (t >= 0) { Target = Path.GetFullPath(a[t + 1]); FilesOnly = true; } // the window, but files only
    int u = Array.IndexOf(a, "--remove"); if (u >= 0) { Target = Path.GetFullPath(a[u + 1]); Application.Run(new SetupWindow(true)); return 0; }
    if (a.Contains("--uninstall")) {
      var c = Path.Combine(Path.GetTempPath(), "Graphite-uninstall-" + Guid.NewGuid().ToString("N") + ".exe"); File.Copy(Application.ExecutablePath, c); // a running program cannot delete itself
      Process.Start(new ProcessStartInfo(c, "--remove \"" + Path.GetDirectoryName(Application.ExecutablePath) + "\"") { UseShellExecute = false, WorkingDirectory = Path.GetTempPath() }); return 0;
    }
    Application.Run(new SetupWindow(false)); return 0;
  }
  public static bool Present { get { return File.Exists(Path.Combine(Target, "Graphite.exe")); } } public static bool HasDesktop { get { return File.Exists(DeskLink); } }

  static void Unpack(string dir) {
    dir = dir.TrimEnd('\\'); Directory.CreateDirectory(dir); var names = new List<string>();
    using (var s = Assembly.GetExecutingAssembly().GetManifestResourceStream("payload.zip")) using (var z = new ZipArchive(s)) { double all = Math.Max(1, z.Entries.Sum(e => e.Length)), done = 0; foreach (var e in z.Entries) {
      if (e.Name == "") continue; var rel = e.FullName.Replace('/', '\\'); var p = Path.GetFullPath(Path.Combine(dir, rel)); if (!p.StartsWith(dir + "\\")) throw new InvalidDataException(e.FullName);
      Directory.CreateDirectory(Path.GetDirectoryName(p)); e.ExtractToFile(p, true); names.Add(rel); done += e.Length; Step(done / all);
    } }
    var list = Path.Combine(dir, "files.txt"); if (File.Exists(list)) foreach (var old in File.ReadAllLines(list).Except(names)) Delete(dir, old); File.WriteAllLines(list, names);
  }
  static void Delete(string dir, string rel) { var p = Path.GetFullPath(Path.Combine(dir, rel)); if (p.StartsWith(dir.TrimEnd('\\') + "\\") && File.Exists(p)) for (int i = 0; ; i++) try { File.Delete(p); return; } catch (Exception e) { if (i > 20 || !(e is IOException || e is UnauthorizedAccessException)) throw; Thread.Sleep(250); } }
  static bool Runs(Process p, string exe) { try { return string.Equals(p.MainModule.FileName, exe, StringComparison.OrdinalIgnoreCase); } catch { return false; } }
  static void Close(string dir) {
    var exe = Path.Combine(dir, "Graphite.exe"); if (!File.Exists(exe) || !Process.GetProcessesByName("Graphite").Any(p => Runs(p, exe))) return;
    Process.Start(new ProcessStartInfo(exe, "--quit") { UseShellExecute = false }).WaitForExit(6000);
    for (int i = 0; i < 160 && Process.GetProcessesByName("Graphite").Any(p => Runs(p, exe)); i++) Thread.Sleep(200); if (Process.GetProcessesByName("Graphite").Any(p => Runs(p, exe))) throw new IOException("Graphite is still open. Close it and try again.");
  }
  public static void Install(bool desktop) {
    Close(Target); Unpack(Target); if (FilesOnly) return; var exe = Path.Combine(Default, "Graphite.exe");
    Link(StartLink, exe); if (desktop) Link(DeskLink, exe); else if (File.Exists(DeskLink)) File.Delete(DeskLink);
    using (var k = Registry.CurrentUser.CreateSubKey(Uninst)) { k.SetValue("DisplayName", "Graphite"); k.SetValue("DisplayVersion", Version); k.SetValue("DisplayIcon", exe); k.SetValue("Publisher", "Graphite"); k.SetValue("InstallLocation", Default); k.SetValue("UninstallString", "\"" + Path.Combine(Default, "Uninstall.exe") + "\" --uninstall"); k.SetValue("NoModify", 1); k.SetValue("NoRepair", 1); k.SetValue("EstimatedSize", (int)(new DirectoryInfo(Default).GetFiles("*", SearchOption.AllDirectories).Sum(f => f.Length) / 1024)); }
    SHChangeNotify(0x08000000, 0, IntPtr.Zero, IntPtr.Zero);
  }
  public static void Remove(string dir) {
    var list = Path.Combine(dir, "files.txt"); if (!File.Exists(list) || !File.Exists(Path.Combine(dir, "Uninstall.exe"))) throw new IOException("Graphite was not found in this folder.");
    Close(dir); var all = File.ReadAllLines(list); for (int i = 0; i < all.Length; i++) { Delete(dir, all[i]); Step((i + 1.0) / all.Length); } Delete(dir, "files.txt"); // only what the installer put there
    foreach (var d in Directory.GetDirectories(dir, "*", SearchOption.AllDirectories).OrderByDescending(d => d.Length).Concat(new[] { dir })) if (!Directory.EnumerateFileSystemEntries(d).Any()) try { Directory.Delete(d); } catch (IOException) { }
    if (FilesOnly) return;
    foreach (var l in new[] { StartLink, DeskLink }) if (File.Exists(l)) File.Delete(l);
    var cu = Registry.CurrentUser; cu.DeleteSubKeyTree(Uninst, false);
    SHChangeNotify(0x08000000, 0, IntPtr.Zero, IntPtr.Zero);
  }
  static void Link(string path, string exe) { dynamic sh = Activator.CreateInstance(Type.GetTypeFromProgID("WScript.Shell")); dynamic l = sh.CreateShortcut(path); l.TargetPath = exe; l.WorkingDirectory = Path.GetDirectoryName(exe); l.IconLocation = exe + ",0"; l.Description = "Graphite"; l.Save(); }
  [DllImport("shell32.dll")] static extern void SHChangeNotify(int e, uint f, IntPtr a, IntPtr b);
}

