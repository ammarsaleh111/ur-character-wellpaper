param([switch]$IncludeIcons)

$ErrorActionPreference = 'Stop'
Add-Type @'
using System;
using System.Runtime.InteropServices;
public static class BrickDesktop {
    [DllImport("user32.dll")] public static extern bool SetProcessDPIAware();
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] private static extern IntPtr FindWindowEx(IntPtr parent, IntPtr after, string cls, string title);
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
}
'@
[void][BrickDesktop]::SetProcessDPIAware()
Add-Type -AssemblyName System.Windows.Forms
$screen = [System.Windows.Forms.Screen]::PrimaryScreen
$frame = $screen.Bounds
$work = $screen.WorkingArea
$dock = @{
    left = [Math]::Max(0, ($work.Left - $frame.Left) / $frame.Width)
    right = [Math]::Max(0, ($frame.Right - $work.Right) / $frame.Width)
    bottom = [Math]::Max(0, ($frame.Bottom - $work.Bottom) / $frame.Height)
}
$icons = @()
if ($IncludeIcons) {
    try {
        Add-Type -AssemblyName UIAutomationClient, UIAutomationTypes
        $handle = [BrickDesktop]::FindIconList()
        if ($handle -ne [IntPtr]::Zero) {
            $list = [System.Windows.Automation.AutomationElement]::FromHandle($handle)
            $isItem = [System.Windows.Automation.PropertyCondition]::new(
                [System.Windows.Automation.AutomationElement]::ControlTypeProperty,
                [System.Windows.Automation.ControlType]::ListItem
            )
            $items = $list.FindAll([System.Windows.Automation.TreeScope]::Descendants, $isItem) |
                Select-Object -First 150
            foreach ($item in $items) {
                $bounds = $item.Current.BoundingRectangle
                if ($bounds.IsEmpty -or $bounds.Width -le 0 -or $bounds.Height -le 0) { continue }
                if ($bounds.Right -le $frame.Left -or $bounds.Left -ge $frame.Right -or
                    $bounds.Bottom -le $frame.Top -or $bounds.Top -ge $frame.Bottom) { continue }
                # Geometry only. The wallpaper never receives item names or paths.
                $icons += @{
                    x = ($bounds.X - $frame.Left) / $frame.Width
                    y = ($bounds.Y - $frame.Top) / $frame.Height
                    w = $bounds.Width / $frame.Width
                    h = $bounds.Height / $frame.Height
                }
            }
        }
    } catch {
        # Explorer can hide its icon list or restart while the snapshot is taken.
        $icons = @()
    }
}
@{ dock = $dock; icons = @($icons) } | ConvertTo-Json -Depth 4 -Compress
