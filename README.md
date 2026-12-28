<p align="center"><img src="docs/banner.svg" alt="Graphite. Write, draw and plan in one place. Everything stays on your PC." width="100%"></p>

<p align="center">
<a href="https://github.com/meruin/Graphite/releases/latest"><img src="https://img.shields.io/github/v/release/meruin/Graphite?style=for-the-badge&label=Download&labelColor=1d3f3b&color=2fae95" alt="Download"></a>
<img src="https://img.shields.io/badge/Windows-10%20%2F%2011-2fae95?style=for-the-badge&labelColor=1d3f3b" alt="Windows 10 and 11">
<a href="LICENSE"><img src="https://img.shields.io/badge/Licence-GPL--3.0-7a6fe0?style=for-the-badge&labelColor=35306b" alt="Licence: GPL-3.0"></a>
</p>

Graphite is a notebook, a drawing board and a planner in one Windows app. Every page can be written on and drawn on. There is no account and no cloud: your pages are ordinary files on your PC. It is inspired by [AFFiNE](https://github.com/toeverything/AFFiNE) and written from scratch.

**[Download for Windows](https://github.com/meruin/Graphite/releases/latest)** (half a megabyte)

https://github.com/user-attachments/assets/9cade033-f3d4-451a-91bb-85ecc5420ded

## ✏️ Write

Type `/` to add a heading, to-do, table, picture, code and more. Pages can sit inside other pages and link to each other.

![Writing a page](docs/write.gif)

## 🧭 Draw

Switch any page to its canvas for notes, shapes, arrows, a pen and mind maps. Show it as slides when you're done.

![Drawing on the canvas](docs/canvas.gif)

## 🗂️ Plan

See the same list as a board or as a table, then sort it, filter it and drag the cards around.

![A board and a table](docs/board.gif)

## 🏠 Find everything again

All pages in one place, a page for every day, and the to-dos from all your pages in one list. Press Ctrl+K to search. Nine templates help you start.

![All pages](docs/home.png)

## 🎨 Your colours

Dark, light or the same as Windows, in six colours.

![Changing the look](docs/look.gif)

## Compared with AFFiNE

|                                         | AFFiNE | Graphite |
|-----------------------------------------|:---:|:---:|
| Pages and canvas in one                 | ✅ | ✅ |
| Tables and boards                       | ✅ | ✅ |
| Journal and templates                   | ✅ | ✅ |
| Works without an account                | ✅ | ✅ |
| Sync between devices                    | ✅ | – |
| Working on a page with others           | ✅ | – |
| AI                                      | ✅ | – |
| macOS, Linux and phones                 | ✅ | – |

## Install

<img src="docs/setup.png" alt="The Graphite installer" width="560">

1. Download `Graphite.Setup.exe` from the [latest release](https://github.com/meruin/Graphite/releases/latest) and run it. It needs 64-bit Windows 10 or 11 and no administrator rights.
2. Windows may show "Windows protected your PC", because the installer isn't signed. Choose **More info**, then **Run anyway**.

Graphite doesn't update itself, so check the releases page now and then. This is an early version. If something doesn't work, please [open an issue](https://github.com/meruin/Graphite/issues).

## Your files

Pages are stored in `%APPDATA%\Graphite`, together with older versions of each page. You can make a backup in the settings, open Markdown, web pages and text, and save pages as PDF, Markdown, web page or picture. Graphite has no ads and no tracking.

## How it works

- `ui` is the interface: plain HTML, CSS and JavaScript without a build step.
- `app` is the Windows window, the file handling, the installer and the uninstaller, written in C#.
- `dev` runs the interface in a browser: `node dev/serve.mjs`, then open `http://127.0.0.1:8310`. Add `?selftest` to run the checks.

To build it, unpack the [Microsoft.Web.WebView2](https://www.nuget.org/packages/Microsoft.Web.WebView2) package (it is a zip file) and run:

```powershell
.\build.ps1 -WebView <folder of the WebView2 package>
```

The installer ends up in `build`.

## Licence

Graphite is licensed under the [GNU GPL v3](LICENSE). The installer also contains Microsoft's WebView2 files, whose licence is in [licenses](licenses). Graphite contains no code from AFFiNE and is not made, supported or endorsed by its makers. The pages in the pictures are made up.
