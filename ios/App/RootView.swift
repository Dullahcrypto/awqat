import SwiftUI

struct RootView: View {
    @Environment(AppModel.self) private var model

    var body: some View {
        stack.preferredColorScheme(isDark ? .dark : .light)
            .task {
                while !Task.isCancelled {
                    model.clock = Date()
                    try? await Task.sleep(for: .seconds(60 - Date().timeIntervalSince1970.truncatingRemainder(dividingBy: 60) + 0.05))
                }
            }
            #if DEBUG
            .overlay(alignment: .top) { if Demo.ring { AlarmProbe() } }
            #endif
    }

    /// Decided in one place, so the phone's clock at the top stays readable on every screen.
    private var isDark: Bool {
        switch model.path.last {
        case .snap: true
        case .check, .changed, .alerts: false
        case .more, .web: Palette.current(model.state, at: model.now).isDark
        case nil: model.state.setUp && Palette.current(model.state, at: model.now).isDark
        }
    }

    private var stack: some View {
        @Bindable var model = model
        return NavigationStack(path: $model.path) {
            Group { if model.state.setUp { TodayView() } else { FirstOpenView() } }
                .navigationDestination(for: Route.self) { route in
                    switch route {
                    case .snap: SnapView()
                    case let .check(board): CheckView(board: board)
                    case let .changed(board): ChangedView(board: board)
                    case .alerts: AlertsView()
                    case .more: MoreView()
                    case let .web(page): WebPageView(page: page)
                    }
                }
        }
    }
}

// MARK: Shared pieces

struct Screen<Content: View, Bottom: View>: View {
    @Environment(\.dismiss) private var dismiss
    var title: String
    var palette: Palette
    @ViewBuilder var content: Content
    @ViewBuilder var bottom: Bottom

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 16) { content }
                .frame(maxWidth: 520, alignment: .leading)
                .padding(.horizontal, 22).padding(.top, 8).padding(.bottom, 20)
                .frame(maxWidth: .infinity)
        }
        .safeAreaInset(edge: .top, spacing: 0) {
            HStack(spacing: 14) {
                Button { dismiss() } label: {
                    Image(systemName: "chevron.left").font(.system(size: 17, weight: .semibold)).frame(width: 44, height: 44)
                        .overlay(Circle().stroke(palette.line, lineWidth: 1.5))
                }
                .accessibilityLabel("Back")
                Text(title).font(.display(28)).lineLimit(1).minimumScaleFactor(0.7).accessibilityAddTraits(.isHeader)
                Spacer(minLength: 0)
            }
            .padding(.horizontal, 22).padding(.vertical, 8).background(palette.ground)
        }
        .safeAreaInset(edge: .bottom, spacing: 0) {
            VStack(spacing: 10) { bottom }.padding(.horizontal, 22).padding(.vertical, 10).background(palette.ground)
        }
        .scrollBounceBehavior(.basedOnSize)
        .background(palette.ground.ignoresSafeArea())
        .foregroundStyle(palette.ink)
        .toolbar(.hidden, for: .navigationBar)
    }
}

struct MainButton: ButtonStyle {
    var fill: Color
    var ink: Color
    func makeBody(configuration: Configuration) -> some View {
        configuration.label.font(.words(17, .semibold)).foregroundStyle(ink)
            .frame(maxWidth: .infinity, minHeight: 56).background(fill, in: Capsule())
            .scaleEffect(configuration.isPressed ? 0.97 : 1).animation(.easeOut(duration: 0.15), value: configuration.isPressed)
    }
}

struct LineButton: ButtonStyle {
    var ink: Color
    var line: Color
    func makeBody(configuration: Configuration) -> some View {
        configuration.label.font(.words(16, .semibold)).foregroundStyle(ink)
            .frame(maxWidth: .infinity, minHeight: 52).contentShape(Capsule()).overlay(Capsule().stroke(line, lineWidth: 1.5))
            .scaleEffect(configuration.isPressed ? 0.97 : 1).animation(.easeOut(duration: 0.15), value: configuration.isPressed)
    }
}

/// Keeps the swipe from the left edge working with the system bar hidden.
extension UINavigationController: @retroactive UIGestureRecognizerDelegate {
    override open func viewDidLoad() {
        super.viewDidLoad()
        interactivePopGestureRecognizer?.delegate = self
    }
    public func gestureRecognizerShouldBegin(_ gestureRecognizer: UIGestureRecognizer) -> Bool { viewControllers.count > 1 }
}

// MARK: First open

struct FirstOpenView: View {
    @Environment(AppModel.self) private var model
    @Environment(\.accessibilityReduceMotion) private var still
    @State private var pulse = false
    private let day = Palette.sky(.day)

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            VStack(alignment: .leading, spacing: 16) {
                Text("Your masjid’s times, on your phone").font(.display(42, .largeTitle)).minimumScaleFactor(0.7).accessibilityAddTraits(.isHeader)
                Text("Take one photo of the prayer board. Awqat reads it and sets your five alerts.").font(.words(18)).foregroundStyle(day.soft)
            }
            .padding(.horizontal, 28).padding(.top, 36)
            Spacer(minLength: 12)
            ZStack(alignment: .top) {
                Circle().fill(Palette.sun).frame(width: 108)
                    .background(Circle().stroke(Palette.sun.opacity(pulse ? 0 : 0.5), lineWidth: 3).scaleEffect(pulse ? 1.5 : 1))
                    .offset(y: -38)
                MasjidPicture(fill: day.ink).frame(height: 250)
            }
            .frame(maxWidth: .infinity)
            VStack(spacing: 12) {
                Button { model.path.append(.snap) } label: { Label("Snap the board", systemImage: "camera") }
                    .buttonStyle(MainButton(fill: Palette.glow, ink: day.ink))
                Button("Use times for \(model.state.place.name) instead") { model.path.append(.alerts) }
                    .buttonStyle(LineButton(ink: day.ground, line: day.line))
            }
            .padding(.horizontal, 24).padding(.vertical, 22)
            .background(day.ink.ignoresSafeArea())
        }
        .background(day.ground.ignoresSafeArea())
        .foregroundStyle(day.ink)
        .toolbar(.hidden, for: .navigationBar)
        .onAppear { if !still { withAnimation(.easeOut(duration: 3).repeatForever(autoreverses: false)) { pulse = true } } }
    }
}
