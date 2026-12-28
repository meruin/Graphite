// Everything Graphite keeps on disk: one file per page, the pictures, and older versions
using System;
using System.Collections;
using System.Collections.Generic;
using System.Drawing;
using System.Drawing.Imaging;
using System.Globalization;
using System.IO;
using System.IO.Compression;
using System.Linq;
using System.Security.Cryptography;
using System.Text;
using System.Text.RegularExpressions;
using System.Web.Script.Serialization;
using Microsoft.VisualBasic.FileIO;
using Map = System.Collections.Generic.Dictionary<string, object>;

namespace Graphite {
  /// A problem that is explained to the person in plain words
  class Problem : Exception { public Problem(string m) : base(m) { } }

  static class Json {
    static JavaScriptSerializer J { get { return new JavaScriptSerializer { MaxJsonLength = int.MaxValue, RecursionLimit = 200 }; } }
    public static string Write(object o) { return J.Serialize(o); }
    public static Map Read(string s) { return J.DeserializeObject(s) as Map ?? new Map(); }
    public static Map ReadFile(string p) { try { return File.Exists(p) ? Read(File.ReadAllText(p, Encoding.UTF8)) : new Map(); } catch (ArgumentException) { return new Map(); } catch (IOException) { return new Map(); } }
    public static object Get(this Map m, string k) { object v; return m != null && m.TryGetValue(k, out v) ? v : null; }
    public static string Str(this Map m, string k, string d = "") { var v = m.Get(k); return v == null ? d : Convert.ToString(v, CultureInfo.InvariantCulture); }
    public static bool Bool(this Map m, string k) { return Equals(m.Get(k), true); }
    public static double Num(this Map m, string k) { try { return Convert.ToDouble(m.Get(k) ?? 0.0, CultureInfo.InvariantCulture); } catch (FormatException) { return 0; } }
    public static Map Obj(this Map m, string k) { return m.Get(k) as Map ?? new Map(); }
    public static IEnumerable<object> List(this Map m, string k) { var l = m.Get(k) as IEnumerable; return l == null || l is string ? new object[0] : l.Cast<object>(); }
  }

  static class Disk {
    /// Writes next to the old file first, so a power cut never leaves half a page
    public static void Write(string path, string text) { Directory.CreateDirectory(Path.GetDirectoryName(path)); var t = path + ".new"; using (var f = new FileStream(t, FileMode.Create, FileAccess.Write)) { var b = new UTF8Encoding(false).GetBytes(text); f.Write(b, 0, b.Length); f.Flush(true); } if (File.Exists(path)) File.Replace(t, path, null); else File.Move(t, path); }
    public static void Recycle(string p) { if (Directory.Exists(p)) FileSystem.DeleteDirectory(p, UIOption.OnlyErrorDialogs, RecycleOption.SendToRecycleBin); else if (File.Exists(p)) FileSystem.DeleteFile(p, UIOption.OnlyErrorDialogs, RecycleOption.SendToRecycleBin); }
    /// A title as a file name
    public static string Plain(string n) { n = new string((n ?? "").Select(c => Array.IndexOf(Path.GetInvalidFileNameChars(), c) >= 0 ? ' ' : c).ToArray()); n = Regex.Replace(n, @"\s+", " ").Trim(' ', '.'); if (n.Length > 80) n = n.Substring(0, 80).Trim(' ', '.'); return n == "" || Regex.IsMatch(n, @"^(con|prn|aux|nul|com\d|lpt\d)$", RegexOptions.IgnoreCase) ? "Page" : n; }
  }

  class Vault {
    const int Keep = 30; static readonly TimeSpan Every = TimeSpan.FromMinutes(10); static readonly Regex PicName = new Regex(@"^[a-f0-9]{16,64}\.(png|jpg|gif|webp)$"); readonly object gate = new object();
    public readonly string Root, Pages, Pictures, Older;
    public Vault(string root) { Root = root; Pages = Path.Combine(root, "pages"); Pictures = Path.Combine(root, "pictures"); Older = Path.Combine(root, "older versions"); Directory.CreateDirectory(Pages); Directory.CreateDirectory(Pictures); }
    static string Id(string id) { if (id == null || !Regex.IsMatch(id, "^[a-z0-9]{6,40}$")) throw new Problem("Unknown page."); return id; }
    string PageFile(string id) { return Path.Combine(Pages, Id(id) + ".json"); }

    public object Load() { var list = new List<string>(); var bad = new List<string>(); foreach (var f in Directory.GetFiles(Pages, "*.json")) try { list.Add(File.ReadAllText(f, Encoding.UTF8)); } catch (IOException) { bad.Add(Path.GetFileName(f)); } catch (UnauthorizedAccessException) { bad.Add(Path.GetFileName(f)); } return new { list = list, bad = bad }; }
    public void Save(string id, string text) { var f = PageFile(id); if (text.Length < 10 || text[0] != '{') throw new Problem("This page could not be saved."); lock (gate) { if (File.Exists(f)) Snapshot(id, f); Disk.Write(f, text); } }
    void Snapshot(string id, string f) {
      try { var d = Path.Combine(Older, id); var now = DateTime.UtcNow; var l = Directory.Exists(d) ? Directory.GetFiles(d, "*.json").OrderBy(x => x, StringComparer.Ordinal).ToList() : new List<string>(); if (l.Count > 0 && now - Time(l[l.Count - 1]) < Every || l.Count == 0 && now - File.GetCreationTimeUtc(f) < TimeSpan.FromMinutes(2)) return; Directory.CreateDirectory(d); File.Copy(f, Path.Combine(d, now.Ticks.ToString("D20") + ".json")); while (l.Count >= Keep) { File.Delete(l[0]); l.RemoveAt(0); } } catch (IOException) { } catch (UnauthorizedAccessException) { }
    }
    static DateTime Time(string f) { long t; return long.TryParse(Path.GetFileNameWithoutExtension(f), out t) && t > 0 && t < DateTime.MaxValue.Ticks ? new DateTime(t, DateTimeKind.Utc) : DateTime.MinValue; }
    public object History(string id) { var d = Path.Combine(Older, Id(id)); return Directory.Exists(d) ? Directory.GetFiles(d, "*.json").OrderByDescending(x => x, StringComparer.Ordinal).Select(f => (object)new { name = Path.GetFileNameWithoutExtension(f), time = (long)(Time(f) - new DateTime(1970, 1, 1, 0, 0, 0, DateTimeKind.Utc)).TotalMilliseconds }).ToArray() : new object[0]; }
    public string Version(string id, string name) { if (!Regex.IsMatch(name ?? "", @"^\d{20}$")) throw new Problem("Unknown version."); return File.ReadAllText(Path.Combine(Older, Id(id), name + ".json"), Encoding.UTF8); }
    public void Remove(string id, bool empty) { var f = PageFile(id); var d = Path.Combine(Older, id); lock (gate) { if (empty && !Directory.Exists(d)) { File.Delete(f); return; } Disk.Recycle(f); Disk.Recycle(d); } }

    static string Kind(byte[] b) { if (b.Length > 8 && b[0] == 0x89 && b[1] == 0x50 && b[2] == 0x4E) return "png"; if (b.Length > 3 && b[0] == 0xFF && b[1] == 0xD8) return "jpg"; if (b.Length > 6 && b[0] == 0x47 && b[1] == 0x49 && b[2] == 0x46) return "gif"; if (b.Length > 12 && b[0] == 0x52 && b[1] == 0x49 && b[8] == 0x57 && b[9] == 0x45) return "webp"; return null; }
    /// Keeps a picture under a name made from its content, so the same picture is only stored once
    public string Picture(byte[] b) {
      if (b.Length > 80 << 20) throw new Problem("This picture is too big."); var k = Kind(b); if (k == null) try { using (var m = new MemoryStream(b)) using (var i = Image.FromStream(m)) using (var o = new MemoryStream()) { i.Save(o, ImageFormat.Png); b = o.ToArray(); k = "png"; } } catch (ArgumentException) { throw new Problem("This picture can't be read."); }
      string n; using (var h = SHA256.Create()) n = BitConverter.ToString(h.ComputeHash(b), 0, 16).Replace("-", "").ToLowerInvariant() + "." + k; var p = Path.Combine(Pictures, n); if (!File.Exists(p)) File.WriteAllBytes(p, b); return n;
    }

    public object Import(string file) {
      var ext = Path.GetExtension(file).ToLowerInvariant(); if (ext == ".zip") return FromZip(file); var root = Path.GetDirectoryName(Path.GetFullPath(file));
      return new[] { One(Path.GetFileNameWithoutExtension(file), ext, File.ReadAllText(file, Encoding.UTF8), rel => { var p = Path.GetFullPath(Path.Combine(root, rel)); return p.StartsWith(root.TrimEnd('\\') + "\\", StringComparison.OrdinalIgnoreCase) && File.Exists(p) ? File.ReadAllBytes(p) : null; }) };
    }
    object[] FromZip(string file) {
      using (var z = ZipFile.OpenRead(file)) { var all = new Dictionary<string, ZipArchiveEntry>(StringComparer.OrdinalIgnoreCase); foreach (var e in z.Entries) all[e.FullName.Replace('\\', '/')] = e; var docs = all.Where(e => Regex.IsMatch(e.Key, @"\.(md|markdown|txt|html?)$", RegexOptions.IgnoreCase) && e.Value.Length < 20 << 20).Take(2000).ToArray(); if (docs.Length == 0) throw new Problem("There are no pages in this zip file.");
        return docs.Select(d => { var dir = d.Key.Contains('/') ? d.Key.Substring(0, d.Key.LastIndexOf('/') + 1) : ""; return One(Path.GetFileNameWithoutExtension(d.Value.Name), Path.GetExtension(d.Key).ToLowerInvariant(), Encoding.UTF8.GetString(Bytes(d.Value)), rel => { var parts = new List<string>(); foreach (var x in (dir + rel.Replace('\\', '/')).Split('/')) if (x == "..") { if (parts.Count > 0) parts.RemoveAt(parts.Count - 1); } else if (x != "." && x != "") parts.Add(x); ZipArchiveEntry e; return all.TryGetValue(string.Join("/", parts), out e) && e.Length < 80 << 20 ? Bytes(e) : null; }); }).ToArray(); }
    }
    static byte[] Bytes(ZipArchiveEntry e) { using (var s = e.Open()) using (var m = new MemoryStream()) { s.CopyTo(m); return m.ToArray(); } }
    object One(string name, string ext, string text, Func<string, byte[]> get) {
      var pics = new Map(); if (ext == ".md" || ext == ".markdown") foreach (Match m in Regex.Matches(text, @"!\[[^\]]*\]\(<?([^)>]+?)>?(?:\s+""[^""]*"")?\)")) { var a = m.Groups[1].Value; if (pics.ContainsKey(a) || Regex.IsMatch(a, @"^[a-z][a-z0-9+.-]*:|^[/\\]", RegexOptions.IgnoreCase)) continue; try { var b = get(Uri.UnescapeDataString(a)); if (b != null) pics[a] = Picture(b); } catch (ArgumentException) { } catch (NotSupportedException) { } catch (IOException) { } catch (Problem) { } }
      return new { name = name, kind = ext == ".txt" ? "txt" : ext.StartsWith(".htm") ? "html" : "md", text = text, pics = pics };
    }
    string Pic(string n) { var p = Path.Combine(Pictures, n); return PicName.IsMatch(n) && File.Exists(p) ? p : null; }
    /// A web page carries its pictures inside, Markdown gets a folder "files" next to it
    public void Export(string path, string kind, string text) {
      if (kind == "html") text = Regex.Replace(text, @"https://files\.graphite\.example/([a-f0-9]+\.\w+)", m => { var p = Pic(m.Groups[1].Value); return p == null ? m.Value : "data:image/" + (p.EndsWith("jpg") ? "jpeg" : Path.GetExtension(p).Substring(1)) + ";base64," + Convert.ToBase64String(File.ReadAllBytes(p)); });
      else foreach (Match m in Regex.Matches(text, @"\]\(files/([a-f0-9]+\.\w+)\)")) { var p = Pic(m.Groups[1].Value); if (p == null) continue; var d = Path.Combine(Path.GetDirectoryName(path), "files"); Directory.CreateDirectory(d); File.Copy(p, Path.Combine(d, Path.GetFileName(p)), true); }
      File.WriteAllText(path, text, new UTF8Encoding(false));
    }

    public void Backup(string path) { var t = path + ".new"; using (var f = new FileStream(t, FileMode.Create)) using (var z = new ZipArchive(f, ZipArchiveMode.Create)) { foreach (var p in Directory.GetFiles(Pages, "*.json")) z.CreateEntryFromFile(p, "pages/" + Path.GetFileName(p)); foreach (var p in Directory.GetFiles(Pictures)) if (PicName.IsMatch(Path.GetFileName(p))) z.CreateEntryFromFile(p, "pictures/" + Path.GetFileName(p), CompressionLevel.NoCompression); } if (File.Exists(path)) File.Delete(path); File.Move(t, path); }
    public object Restore(string file) {
      try { using (var z = ZipFile.OpenRead(file)) { var pages = new List<string>(); foreach (var e in z.Entries) { var n = e.FullName.Replace('\\', '/'); if (Regex.IsMatch(n, @"^pages/[a-z0-9]{6,40}\.json$") && e.Length < 100 << 20) pages.Add(Encoding.UTF8.GetString(Bytes(e))); else if (n.StartsWith("pictures/") && PicName.IsMatch(n.Substring(9)) && e.Length < 80 << 20) { var p = Path.Combine(Pictures, n.Substring(9)); if (!File.Exists(p)) { var b = Bytes(e); if (Kind(b) != null) File.WriteAllBytes(p, b); } } } if (pages.Count == 0) throw new Problem("This is not a backup made by Graphite."); return new { pages = pages }; } } catch (InvalidDataException) { throw new Problem("This zip file is damaged."); }
    }
  }
}
