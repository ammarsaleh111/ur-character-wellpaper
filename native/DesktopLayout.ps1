# Runs alongside Lively on the user's PC. Publish geometry only, in physical screen pixels
# normalized to the primary display. Explorer keeps ownership of the desktop and all input.
$ErrorActionPreference = 'Stop'
Add-Type @'
using System;
using System.Runtime.InteropServices;
public static class BrickDesktop {
    [StructLayout(LayoutKind.Sequential)]
    public struct Rect { public int Left, Top, Right, Bottom; }
    [DllImport("user32.dll")] public static extern IntPtr SetThreadDpiAwarenessContext(IntPtr context);
    [DllImport("user32.dll")] public static extern int GetSystemMetrics(int index);
    [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr window, out Rect bounds);
    [DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr window);
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern IntPtr FindWindowEx(IntPtr parent, IntPtr after, string cls, string title);
    [DllImport("kernel32.dll", CharSet = CharSet.Unicode, SetLastError = true)]
    public static extern bool MoveFileEx(string source, string target, int flags);
    private delegate bool Visit(IntPtr window, IntPtr arg);
    [DllImport("user32.dll")] private static extern bool EnumWindows(Visit f, IntPtr arg);
    public static IntPtr FindIconList() {
        IntPtr result = IntPtr.Zero;
        EnumWindows(delegate(IntPtr top, IntPtr unused) {
            var shell = FindWindowEx(top, IntPtr.Zero, "SHELLDLL_DefView", null);
            if (shell == IntPtr.Zero) return true;
            result = FindWindowEx(shell, IntPtr.Zero, "SysListView32", null);
            return result == IntPtr.Zero;
        }, IntPtr.Zero);
        return result;
    }
    public static IntPtr Taskbar() {
        return FindWindowEx(IntPtr.Zero, IntPtr.Zero, "Shell_TrayWnd", null);
    }
}
'@
[void][BrickDesktop]::SetThreadDpiAwarenessContext([IntPtr](-4))
$includeIcons = $env:BRICK_DESKTOP_ICONS -eq '1'
if ($includeIcons) {
    Add-Type -AssemblyName UIAutomationClient, UIAutomationTypes
    $cache = New-Object System.Windows.Automation.CacheRequest
    $cache.Add([System.Windows.Automation.AutomationElement]::BoundingRectangleProperty)
    $cache.AutomationElementMode = [System.Windows.Automation.AutomationElementMode]::None
    $isItem = [System.Windows.Automation.PropertyCondition]::new(
        [System.Windows.Automation.AutomationElement]::ControlTypeProperty,
        [System.Windows.Automation.ControlType]::ListItem)
}

function Get-Layout {
    $width = [BrickDesktop]::GetSystemMetrics(0)
    $height = [BrickDesktop]::GetSystemMetrics(1)
    $dock = [ordered]@{ left = 0; right = 0; bottom = 0 }
    $bar = [BrickDesktop]::Taskbar()
    $rect = New-Object BrickDesktop+Rect
    if ([BrickDesktop]::IsWindowVisible($bar) -and [BrickDesktop]::GetWindowRect($bar, [ref]$rect)) {
        # Auto-hide slides the taskbar out of the screen. Only its visible part supports feet.
        if ($rect.Right - $rect.Left -gt $width / 2 -and $rect.Bottom -ge $height) {
            $dock.bottom = [Math]::Max(0, $height - $rect.Top) / $height
        }
    }
    $icons = @()
    if ($includeIcons) {
        try {
            $handle = [BrickDesktop]::FindIconList()
            if ([BrickDesktop]::IsWindowVisible($handle)) {
                $list = [System.Windows.Automation.AutomationElement]::FromHandle($handle)
                # Retrieve all rectangles in one cross-process request.
                $scope = $cache.Activate()
                try { $items = $list.FindAll([System.Windows.Automation.TreeScope]::Children, $isItem) }
                finally { $scope.Dispose() }
                $icons = @(foreach ($item in $items) {
                    $r = $item.Cached.BoundingRectangle
                    if ($r.IsEmpty -or $r.Width -le 0 -or $r.Height -le 0 -or
                        $r.Right -le 0 -or $r.Left -ge $width -or $r.Bottom -le 0 -or $r.Top -ge $height) { continue }
                    [ordered]@{ x = $r.X / $width; y = $r.Y / $height; w = $r.Width / $width; h = $r.Height / $height }
                })
            }
        } catch { $icons = @() } # Explorer may be rebuilding its desktop view.
    }
    [ordered]@{ dock = $dock; icons = $icons } | ConvertTo-Json -Depth 4 -Compress
}

$lively = Get-Process -Id ([int]$env:BRICK_LIVELY_PID)
$file = Join-Path $env:BRICK_WALLPAPER_FOLDER 'desktop-layout.js'
$temp = "$file.$PID.tmp"
$lastLayout = ''
$lastWrite = 0
try {
    while (!$lively.HasExited -and [IO.File]::ReadAllText($env:BRICK_MONITOR_MARKER) -eq $env:BRICK_MONITOR_TOKEN) {
        $layout = Get-Layout
        $now = [DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds()
        if ($layout -ne $lastLayout -or $now - $lastWrite -ge 10000) {
            [IO.File]::WriteAllText($temp, "window.urCharacterDesktopFrame($now,$layout);")
            if ([BrickDesktop]::MoveFileEx($temp, $file, 1)) {
                if ($lastWrite -eq 0) { [Console]::WriteLine('READY'); [Console]::Out.Flush() }
                $lastWrite = $now
                $lastLayout = $layout
            }
        }
        Start-Sleep -Milliseconds 750
    }
} finally {
    if ([IO.File]::Exists($temp)) { [IO.File]::Delete($temp) }
}
