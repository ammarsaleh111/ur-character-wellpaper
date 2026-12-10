import AppKit
import WebKit

final class WallpaperHost: NSObject, NSApplicationDelegate {
    let root = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0]
        .appendingPathComponent("Ur Character")
    var window: NSWindow!
    var web: WKWebView!
    var statusItem: NSStatusItem!
    var timer: Timer?
    var loaded: URL?
    var lastPoint = NSPoint(x: -10000, y: -10000)
    var wasDown = false
    var nextRefresh = Date.distantPast

    func applicationDidFinishLaunching(_ note: Notification) {
        for app in NSRunningApplication.runningApplications(withBundleIdentifier: "studio.urcharacter.wallpaper")
            where app.processIdentifier != ProcessInfo.processInfo.processIdentifier { app.terminate() }
        guard let screen = NSScreen.screens.first else { NSApp.terminate(nil); return }
        window = NSWindow(contentRect: screen.frame, styleMask: .borderless, backing: .buffered, defer: false)
        window.level = NSWindow.Level(rawValue: Int(CGWindowLevelForKey(.desktopWindow)) + 1)
        window.collectionBehavior = [.canJoinAllSpaces, .stationary, .ignoresCycle]
        window.ignoresMouseEvents = true
        window.hasShadow = false
        window.isReleasedWhenClosed = false
        web = WKWebView(frame: NSRect(origin: .zero, size: screen.frame.size))
        web.autoresizingMask = [.width, .height]
        window.contentView = web
        window.orderFrontRegardless()
        statusItem = NSStatusBar.system.statusItem(withLength: NSStatusItem.variableLength)
        statusItem.button?.title = "✦"
        statusItem.button?.toolTip = "Ur Character Wallpaper"
        let menu = NSMenu()
        menu.addItem(withTitle: "Stop buddy wallpaper", action: #selector(stop), keyEquivalent: "").target = self
        statusItem.menu = menu
        NotificationCenter.default.addObserver(self, selector: #selector(resize),
            name: NSApplication.didChangeScreenParametersNotification, object: nil)
        tick()
        timer = Timer.scheduledTimer(withTimeInterval: 1.0 / 30, repeats: true) { [weak self] _ in self?.tick() }
    }

    @objc func stop() { NSApp.terminate(nil) }
    @objc func resize() {
        if let screen = NSScreen.screens.first { window.setFrame(screen.frame, display: true) }
    }

    // Poll ordinary pointer state, leaving Finder in charge of clicks and desktop icons.
    func tick() {
        if Date() >= nextRefresh {
            nextRefresh = Date().addingTimeInterval(0.75)
            let selection = root.appendingPathComponent("current.txt")
            if let name = try? String(contentsOf: selection, encoding: .utf8),
               name.range(of: "^[a-f0-9]{24}$", options: .regularExpression) != nil {
                let file = root.appendingPathComponent(name).appendingPathComponent("index.html")
                if file != loaded {
                    web.loadFileURL(file, allowingReadAccessTo: file.deletingLastPathComponent())
                    loaded = file
                }
            }
        }
        let point = NSEvent.mouseLocation
        let down = (NSEvent.pressedMouseButtons & 1) != 0
        guard point != lastPoint || down != wasDown else { return }
        let oldDown = wasDown
        wasDown = down
        lastPoint = point
        guard let primary = NSScreen.screens.first else { return }
        let cgPoint = CGPoint(x: point.x, y: primary.frame.maxY - point.y)
        let surfaces = CGWindowListCopyWindowInfo([.optionOnScreenOnly, .excludeDesktopElements], kCGNullWindowID) as? [[String: Any]] ?? []
        let covered = surfaces.contains { row in
            guard let layer = row[kCGWindowLayer as String] as? Int, layer >= 0,
                  let alpha = row[kCGWindowAlpha as String] as? Double, alpha > 0,
                  let bounds = row[kCGWindowBounds as String] as? [String: Any],
                  let rect = CGRect(dictionaryRepresentation: bounds as CFDictionary) else { return false }
            return rect.contains(cgPoint)
        }
        let frame = window.frame
        guard frame.contains(point), !covered else {
            web.evaluateJavaScript("document.getElementById('wallpaper')?.dispatchEvent(new PointerEvent('pointerleave'))", completionHandler: nil)
            return
        }
        let x = Double(point.x - frame.minX), y = Double(frame.maxY - point.y)
        let event = down != oldDown ? (down ? "pointerdown" : "pointerup") : "pointermove"
        let click = !down && oldDown ? "if(el?.tagName==='BUTTON') el.click();" : ""
        let js = "(()=>{const el=document.elementFromPoint(\(x),\(y));el?.dispatchEvent(new PointerEvent('\(event)',{clientX:\(x),clientY:\(y),pointerType:'mouse',bubbles:true}));\(click)})()"
        web.evaluateJavaScript(js, completionHandler: nil)
    }
}

let app = NSApplication.shared
let host = WallpaperHost()
app.setActivationPolicy(.accessory)
app.delegate = host
app.run()
