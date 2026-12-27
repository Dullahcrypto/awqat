import SwiftUI
import WebKit

/// Pages that already work in the web app and open from there.
enum WebPage: String, Hashable, CaseIterable {
    case quran, qibla, hadith, sirah, duas, tasbih, names, calendar, zakat, news, watch
    var title: String {
        switch self {
        case .quran: "Qur’an"
        case .names: "99 Names"
        case .calendar: "Hijri calendar"
        case .news: "Islamic news"
        case .watch: "Videos"
        default: rawValue.capitalized
        }
    }
    var url: URL { URL(string: "https://dullahcrypto.github.io/awqat/#/\(rawValue)")! }
}

struct MoreView: View {
    @Environment(AppModel.self) private var model

    var body: some View {
        let p = Palette.current(model.state, at: Date())
        Screen(title: "More", palette: p) {
            VStack(spacing: 0) {
                ForEach([(WebPage.news, "newspaper"), (.watch, "play.rectangle"), (.calendar, "calendar"), (.zakat, "percent")], id: \.0) { page, icon in
                    row(page.title, icon) { model.path.append(.web(page)) }
                }
                row("Masjid times", "clock") { model.photo = nil; model.path.append(.check(model.state.board ?? Board())) }
                HStack {
                    Label("Your state", systemImage: "mappin.and.ellipse").font(.words(18, .medium))
                    Spacer()
                    Picker("Your state", selection: Binding(get: { model.state.place }, set: { place in model.change { $0.place = place }; Task { await model.sync() } })) {
                        ForEach(Place.nigeria) { Text($0.name).tag($0) }
                    }
                    .labelsHidden().tint(p.ink)
                }
                .frame(minHeight: 60)
            }
            Text("Your state sets the calculated adhan times and Qibla. Times from your masjid’s board always come first.").font(.words(15, .regular, .subheadline)).foregroundStyle(p.soft)
        } bottom: { EmptyView() }
    }
    private func row(_ title: String, _ icon: String, _ go: @escaping () -> Void) -> some View {
        Button(action: go) {
            HStack { Label(title, systemImage: icon).font(.words(18, .medium)); Spacer(); Image(systemName: "chevron.right").font(.system(size: 14, weight: .semibold)) }
                .frame(minHeight: 60).contentShape(Rectangle())
        }
        .buttonStyle(.plain)
    }
}

struct WebPageView: View {
    @Environment(AppModel.self) private var model
    @Environment(\.dismiss) private var dismiss
    var page: WebPage

    var body: some View {
        let p = Palette.current(model.state, at: Date())
        VStack(spacing: 0) {
            HStack(spacing: 14) {
                Button { dismiss() } label: { Image(systemName: "chevron.left").font(.system(size: 17, weight: .semibold)).frame(width: 44, height: 44).overlay(Circle().stroke(p.line, lineWidth: 1.5)) }.accessibilityLabel("Back")
                Text(page.title).font(.display(28)).lineLimit(1)
                Spacer()
            }
            .padding(.horizontal, 22).padding(.vertical, 8)
            Web(page: page, state: model.state).ignoresSafeArea(edges: .bottom)
        }
        .background(p.ground.ignoresSafeArea()).foregroundStyle(p.ink)
        .toolbar(.hidden, for: .navigationBar)
        .preferredColorScheme(p.isDark ? .dark : .light)
    }
}

private struct Web: UIViewRepresentable {
    var page: WebPage
    var state: AppState

    func makeCoordinator() -> Coordinator { Coordinator() }

    func makeUIView(context: Context) -> WKWebView {
        let settings = WKWebViewConfiguration()
        let place = ["kind": "state", "country": "Nigeria", "state": state.place.state, "label": "\(state.place.name), Nigeria", "lat": state.place.latitude, "lng": state.place.longitude] as [String: Any]
        let json = (try? JSONSerialization.data(withJSONObject: place)).flatMap { String(data: $0, encoding: .utf8) } ?? "{}"
        let theme = state.look == .auto ? "sky" : state.look.rawValue
        // The app has its own title and bar, so the page's are hidden, and it opens with the same place and look.
        let start = """
        localStorage.setItem('awqat:onboarded','true');
        localStorage.setItem('awqat:theme',JSON.stringify('\(theme)'));
        localStorage.setItem('awqat:themeAuto','\(state.look == .auto)');
        localStorage.setItem('awqat:location',JSON.stringify(\(json)));
        const s=document.createElement('style');
        s.textContent='#nav,.nav,.tstrip,.back:has(a[href="#/"]){display:none!important}.screen{padding-top:8px!important;padding-bottom:40px!important}';
        document.documentElement.appendChild(s);
        """
        settings.userContentController.addUserScript(WKUserScript(source: start, injectionTime: .atDocumentStart, forMainFrameOnly: true))
        let view = WKWebView(frame: .zero, configuration: settings)
        view.isOpaque = false
        view.backgroundColor = .clear
        view.navigationDelegate = context.coordinator
        view.uiDelegate = context.coordinator
        view.load(URLRequest(url: page.url))
        return view
    }
    func updateUIView(_ view: WKWebView, context: Context) {}

    final class Coordinator: NSObject, WKNavigationDelegate, WKUIDelegate {
        func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction) async -> WKNavigationActionPolicy {
            guard let url = action.request.url, action.targetFrame?.isMainFrame != false else { return .allow }
            if url.host() == "dullahcrypto.github.io" { return .allow }
            // News stories and videos open outside the app.
            if url.scheme == "https" { await UIApplication.shared.open(url) }
            return .cancel
        }
        /// The Qibla page turns with the phone.
        func webView(_ webView: WKWebView, requestDeviceOrientationAndMotionPermissionFor origin: WKSecurityOrigin, initiatedByFrame frame: WKFrameInfo, decisionHandler: @escaping @MainActor (WKPermissionDecision) -> Void) {
            decisionHandler(origin.host == "dullahcrypto.github.io" ? .grant : .deny)
        }
        func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) {
            guard (error as? URLError)?.code != .cancelled else { return }
            webView.loadHTMLString("<meta name=viewport content='width=device-width'><p style='font:17px -apple-system;padding:22px'>This page needs the internet. Check your connection, then go back and open it again.</p>", baseURL: nil)
        }
    }
}
