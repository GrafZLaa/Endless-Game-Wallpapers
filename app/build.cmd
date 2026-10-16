@echo off
rem Builds NavalVoyages.exe next to index.html with the C# compiler of the .NET Framework that ships with Windows.
rem Needs Microsoft.Web.WebView2.Core.dll, Microsoft.Web.WebView2.WinForms.dll and WebView2Loader.dll (x64)
rem next to index.html (Microsoft WebView2 SDK, redistributable).
setlocal
set ROOT=%~dp0..
set CSC=%WINDIR%\Microsoft.NET\Framework64\v4.0.30319\csc.exe
"%CSC%" /nologo /target:winexe /platform:x64 /optimize+ /utf8output /codepage:65001 ^
  /out:"%ROOT%\NavalVoyages.exe" /win32icon:"%~dp0NavalVoyages.ico" ^
  /reference:"%ROOT%\Microsoft.Web.WebView2.Core.dll" /reference:"%ROOT%\Microsoft.Web.WebView2.WinForms.dll" ^
  /reference:System.Windows.Forms.dll /reference:System.Drawing.dll /reference:System.Web.Extensions.dll ^
  "%~dp0NavalVoyages.cs"
if errorlevel 1 (echo Build failed & exit /b 1)
echo Built %ROOT%\NavalVoyages.exe
