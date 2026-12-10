import AppKit
import WebKit

final class WallpaperHost: NSObject, NSApplicationDelegate, WKNavigationDelegate {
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
    var nextIconRefresh = Date.distantPast
    var finderRequest: Process?
    var wantsIconPositions = false
    var pageReady = false
    var iconRects: [[String: Double]] = []
    var lastLayout = ""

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
        web.navigationDelegate = self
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
        iconRects = []
        nextIconRefresh = .distantPast
        sendLayout()
    }

    func webView(_ view: WKWebView, didFinish navigation: WKNavigation!) {
        pageReady = true
        lastLayout = ""
        sendLayout()
        view.evaluateJavaScript("window.urCharacterProject.desktopIcons !== false") { [weak self] value, _ in
            guard let self = self else { return }
            self.wantsIconPositions = value as? Bool ?? false
            self.nextIconRefresh = .distantPast
        }
    }

    func sendLayout() {
        guard pageReady, let screen = NSScreen.screens.first else { return }
        let frame = screen.frame
        let visible = screen.visibleFrame
        let dock = [
            "left": (visible.minX - frame.minX) / frame.width,
            "right": (frame.maxX - visible.maxX) / frame.width,
            "bottom": (visible.minY - frame.minY) / frame.height,
        ]
        let layout: [String: Any] = ["dock": dock, "icons": iconRects]
        guard let data = try? JSONSerialization.data(withJSONObject: layout, options: [.sortedKeys]),
              let json = String(data: data, encoding: .utf8), json != lastLayout else { return }
        lastLayout = json
        web.evaluateJavaScript("window.urCharacterSetDesktopLayout?.(" + json + ")", completionHandler: nil)
    }

    func updateFinderPositions() {
        guard finderRequest == nil, let screen = NSScreen.screens.first else { return }
        // Finder returns desktop icon centers in screen points. Only coordinates leave this process.
        let script = """
        set points to {}
        tell application "Finder" to set points to desktop position of every item of desktop
        set output to ""
        set processed to 0
        repeat with p in points
            set processed to processed + 1
            if processed > 150 then exit repeat
            if (count of p) is 2 then set output to output & (item 1 of p as text) & "," & (item 2 of p as text) & linefeed
        end repeat
        return output
        """
        let process = Process()
        let pipe = Pipe()
        process.executableURL = URL(fileURLWithPath: "/usr/bin/osascript")
        process.arguments = ["-e", script]
        process.standardOutput = pipe
        process.standardError = FileHandle.nullDevice
        finderRequest = process
        let screenWidth = Double(screen.frame.width)
        let screenHeight = Double(screen.frame.height)
        process.terminationHandler = { [weak self] task in
            let data = pipe.fileHandleForReading.readDataToEndOfFile()
            let text = String(decoding: data, as: UTF8.self)
            DispatchQueue.main.async {
                guard let self = self else { return }
                self.finderRequest = nil
                guard self.wantsIconPositions, self.pageReady else { return }
                if task.terminationStatus != 0 {
                    self.nextIconRefresh = Date().addingTimeInterval(90)
                    self.iconRects = []
                } else {
                    self.iconRects = text.split(whereSeparator: \.isNewline).prefix(150).compactMap { line in
                        let values = line.split(separator: ",").compactMap { Double($0.trimmingCharacters(in: .whitespaces)) }
                        guard values.count == 2, values[0] >= 0, values[0] <= screenWidth,
                              values[1] >= 0, values[1] <= screenHeight else { return nil }
                        let iconSize: Double = 48
                        return ["x": (values[0] - iconSize / 2) / screenWidth,
                                "y": (values[1] - iconSize / 2) / screenHeight,
                                "w": iconSize / screenWidth, "h": iconSize / screenHeight]
                    }.sorted { $0["x"]! == $1["x"]! ? $0["y"]! < $1["y"]! : $0["x"]! < $1["x"]! }
                }
                self.sendLayout()
            }
        }
        do { try process.run() }
        catch { finderRequest = nil; nextIconRefresh = Date().addingTimeInterval(90) }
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
                    pageReady = false
                    wantsIconPositions = false
                    iconRects = []
                    lastLayout = ""
                    web.loadFileURL(file, allowingReadAccessTo: file.deletingLastPathComponent())
                    loaded = file
                }
            }
        }
        if pageReady && Date() >= nextIconRefresh {
            nextIconRefresh = Date().addingTimeInterval(5)
            sendLayout()
            if wantsIconPositions { updateFinderPositions() }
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
