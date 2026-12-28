# Builds Graphite Setup.exe. Needs the unpacked NuGet package Microsoft.Web.WebView2:
#   .\build.ps1 -WebView <folder>
param([string]$WebView = "$PSScriptRoot\deps\webview2", [string]$Out = "$PSScriptRoot\build")
$ErrorActionPreference = 'Stop'; Add-Type -AssemblyName System.Drawing, System.IO.Compression, System.IO.Compression.FileSystem
$csc = "$env:WINDIR\Microsoft.NET\Framework64\v4.0.30319\csc.exe"; $src = "$PSScriptRoot\app"; $stage = "$Out\Graphite"
New-Item -ItemType Directory -Force $stage, "$stage\ui" | Out-Null

# icon: the same drawing as ui\img\graphite.svg
$png = foreach ($n in 256, 128, 64, 48, 32, 24, 20, 16) {
  $b = New-Object Drawing.Bitmap $n, $n; $g = [Drawing.Graphics]::FromImage($b); $g.SmoothingMode = 'AntiAlias'; $g.ScaleTransform($n / 64, $n / 64)
  $p = New-Object Drawing.Drawing2D.GraphicsPath; $p.AddArc(2, 2, 34, 34, 180, 90); $p.AddArc(28, 2, 34, 34, 270, 90); $p.AddArc(28, 28, 34, 34, 0, 90); $p.AddArc(2, 28, 34, 34, 90, 90); $p.CloseFigure()
  $l = New-Object Drawing.Drawing2D.LinearGradientBrush (New-Object Drawing.PointF 0, 0), (New-Object Drawing.PointF 64, 64), ([Drawing.Color]::White), ([Drawing.Color]::Black); $c = New-Object Drawing.Drawing2D.ColorBlend 3
  $c.Colors = [Drawing.ColorTranslator]::FromHtml('#6b7680'), [Drawing.ColorTranslator]::FromHtml('#343b42'), [Drawing.ColorTranslator]::FromHtml('#14181b'); $c.Positions = 0, 0.48, 1; $l.InterpolationColors = $c; $g.FillPath($l, $p)
  $w = if ($n -le 24) { 6 } else { 4 }; $mint = [Drawing.ColorTranslator]::FromHtml('#5fe0c5'); $half = [Drawing.Color]::FromArgb(128, $mint)
  $line = { param($c, $pts, $shut) $q = New-Object Drawing.Pen $c, $w; $q.StartCap = $q.EndCap = $q.LineJoin = 'Round'; [Drawing.PointF[]]$a = foreach ($x in $pts) { New-Object Drawing.PointF $x[0], $x[1] }; if ($shut) { $g.FillPolygon((New-Object Drawing.SolidBrush ([Drawing.Color]::FromArgb(41, 255, 255, 255))), $a); $g.DrawPolygon($q, $a) } else { $g.DrawLines($q, $a) } }
  & $line $half @(@(14, 40.5), @(32, 50.5), @(50, 40.5)) $false; & $line $mint @(@(14, 32.5), @(32, 42.5), @(50, 32.5)) $false; & $line ([Drawing.Color]::White) @(@(32, 13.5), @(50, 23.5), @(32, 33.5), @(14, 23.5)) $true
  $m = New-Object IO.MemoryStream; $b.Save($m, 'Png'); $g.Dispose(); $b.Dispose(); , @($n, $m.ToArray())
}
$ico = New-Object IO.MemoryStream; $bw = New-Object IO.BinaryWriter $ico; $bw.Write([uint16]0); $bw.Write([uint16]1); $bw.Write([uint16]$png.Count); $at = 6 + 16 * $png.Count
foreach ($i in $png) { $bw.Write([byte]($i[0] % 256)); $bw.Write([byte]($i[0] % 256)); $bw.Write([uint16]0); $bw.Write([uint16]1); $bw.Write([uint16]32); $bw.Write([uint32]$i[1].Length); $bw.Write([uint32]$at); $at += $i[1].Length }; foreach ($i in $png) { $bw.Write([byte[]]$i[1]) }; [IO.File]::WriteAllBytes("$Out\graphite.ico", $ico.ToArray())

$lib = (Get-ChildItem "$WebView\lib" -Directory | Where-Object Name -like 'net4*' | Select-Object -First 1).FullName
Copy-Item "$lib\Microsoft.Web.WebView2.Core.dll", "$lib\Microsoft.Web.WebView2.WinForms.dll", "$WebView\runtimes\win-x64\native\WebView2Loader.dll" $stage -Force
$common = '/nologo', '/optimize+', '/platform:x64', '/target:winexe', '/codepage:65001', "/win32icon:$Out\graphite.ico", "/win32manifest:$src\app.manifest", '/r:System.dll,System.Core.dll,System.Drawing.dll,System.Windows.Forms.dll,Microsoft.CSharp.dll'
& $csc $common "/r:$stage\Microsoft.Web.WebView2.Core.dll" "/r:$stage\Microsoft.Web.WebView2.WinForms.dll" '/r:System.Web.Extensions.dll,Microsoft.VisualBasic.dll,System.IO.Compression.dll,System.IO.Compression.FileSystem.dll' "/out:$stage\Graphite.exe" "$src\Program.cs" "$src\Files.cs"; if ($LASTEXITCODE) { throw 'Graphite.exe did not compile' }
& $csc $common '/r:System.IO.Compression.dll,System.IO.Compression.FileSystem.dll' "/out:$stage\Uninstall.exe" "$src\Setup.cs" "$src\SetupWindow.cs"; if ($LASTEXITCODE) { throw 'Uninstall.exe did not compile' }
Copy-Item "$PSScriptRoot\ui\*" "$stage\ui" -Recurse -Force; Copy-Item "$PSScriptRoot\licenses" $stage -Recurse -Force
$zip = "$Out\payload.zip"; if (Test-Path $zip) { Remove-Item -LiteralPath $zip }; [IO.Compression.ZipFile]::CreateFromDirectory($stage, $zip)
& $csc $common '/r:System.IO.Compression.dll,System.IO.Compression.FileSystem.dll' "/resource:$zip,payload.zip" "/out:$Out\Graphite Setup.exe" "$src\Setup.cs" "$src\SetupWindow.cs"; if ($LASTEXITCODE) { throw 'The installer did not compile' }
"Built $Out\Graphite Setup.exe, $([math]::Round((Get-Item "$Out\Graphite Setup.exe").Length / 1KB)) KB"
