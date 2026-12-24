// Layout check in Safari's engine (WebKit), for a Mac. Chrome's engine sizes some boxes differently, so a page can be right
// in Chrome and wrong on an iPhone; this loads one page in the engine Safari uses and runs a measuring script in it.
//   swiftc -O wk.swift -o wk
//   ./wk "https://popcornlove.net/2035/#/h2h" 390 spills.js [picture.png]
// Arguments: address, width in points, the script to run (its last value is printed), and optionally where to save a picture.
// WAIT=3 (seconds after the page loads, default 3) can be set in the environment.
import Cocoa
import WebKit

class Nav: NSObject, WKNavigationDelegate {
    var done: (() -> Void)?
    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) { done?() }
    func webView(_ webView: WKWebView, didFail navigation: WKNavigation!, withError error: Error) { print("FAIL \(error.localizedDescription)"); exit(1) }
    func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) { print("FAIL \(error.localizedDescription)"); exit(1) }
}
let args = CommandLine.arguments
guard args.count >= 4, let url = URL(string: args[1]) else { print("usage: wk <address> <width> <script.js> [picture.png]"); exit(64) }
let width = Double(args[2]) ?? 390
let js = try! String(contentsOfFile: args[3], encoding: .utf8)
let wait = Double(ProcessInfo.processInfo.environment["WAIT"] ?? "3") ?? 3
let app = NSApplication.shared
app.setActivationPolicy(.prohibited)                    // no Dock icon, never comes to the front
let cfg = WKWebViewConfiguration()
cfg.websiteDataStore = .nonPersistent()                 // nothing kept between runs
let wv = WKWebView(frame: NSRect(x: 0, y: 0, width: width, height: 844), configuration: cfg)
let nav = Nav()
wv.navigationDelegate = nav
nav.done = {
    DispatchQueue.main.asyncAfter(deadline: .now() + wait) {
        wv.evaluateJavaScript(js) { result, error in
            if let e = error { print("SCRIPT ERROR \(e.localizedDescription)") } else { print(result ?? "nil") }
            if args.count > 4 {
                DispatchQueue.main.asyncAfter(deadline: .now() + 0.8) {
                    wv.takeSnapshot(with: WKSnapshotConfiguration()) { img, err in
                        if let img = img, let tiff = img.tiffRepresentation, let rep = NSBitmapImageRep(data: tiff), let png = rep.representation(using: .png, properties: [:]) { try? png.write(to: URL(fileURLWithPath: args[4])) }
                        exit(0)
                    }
                }
            } else { exit(0) }
        }
    }
}
wv.load(URLRequest(url: url))
DispatchQueue.main.asyncAfter(deadline: .now() + 45) { print("TIMEOUT"); exit(2) }
app.run()
