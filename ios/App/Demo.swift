#if DEBUG
import AlarmKit
import SwiftUI
import UserNotifications

/// Opens the app on one screen with example times, so each screen can be photographed: -demo today
@MainActor
enum Demo {
    static let name = UserDefaults.standard.string(forKey: "demo")
    static var isOn: Bool { name != nil }
    static var shift: TimeInterval = 0
    static let board = Board(iqama: [.fajr: 340, .dhuhr: 795, .asr: 960, .maghrib: 1110, .isha: 1185])

    static func apply(to model: AppModel) {
        if ring { return setUpRing(model) }
        guard let name else { return }
        func clock(_ minutes: Int) { shift = Schedule.at(minutes, on: Date(), .current).timeIntervalSinceNow }
        var s = AppState()
        s.setUp = name != "first"
        s.board = board
        s.alertsOn = true
        var other = board
        other.iqama[.asr] = 965
        other.iqama[.isha] = 1190
        switch name {
        case "first": s.board = nil; s.alertsOn = false
        case "snap": model.path = [.snap]
        case "check": model.path = [.check(board)]
        case "alerts": model.path = [.alerts]
        case "changed": model.path = [.changed(other)]
        case "more": model.path = [.more]
        case "quran": model.path = [.web(.quran)]
        case "fajr": clock(335)
        case "noon": clock(740)
        case "asr": clock(1065)
        case "maghrib": clock(1125)
        case "ink": clock(1230); s.look = .ink
        case "clay": clock(900); s.look = .clay
        case "paper": clock(900); s.look = .paper
        default: break
        }
        model.state = s
    }
}

/// For the ringing test (-ring YES): real alarms, with Fajr's a couple of minutes from now.
extension Demo {
    static let ring = UserDefaults.standard.bool(forKey: "ring")

    static func setUpRing(_ model: AppModel) {
        guard !model.state.setUp else { return }
        let c = Calendar.current.dateComponents([.hour, .minute], from: Date())
        var s = AppState()
        s.setUp = true
        s.board = board
        s.board?.iqama[.fajr] = c.hour! * 60 + c.minute! + 13
        model.state = s
        Storage.save(model.state)
    }
}

/// Says which alarms the phone itself holds.
struct AlarmProbe: View {
    @State private var text = ""
    var body: some View {
        Text(text).font(.caption2).accessibilityIdentifier("probe")
            .task {
                while !Task.isCancelled {
                    let alarms = (try? AlarmManager.shared.alarms) ?? []
                    let backup = alarms.contains { $0.id == AlarmCenter.id("backup-\(AlertPlan.dayKey(Date()))") }
                    let quiet = await UNUserNotificationCenter.current().pendingNotificationRequests().count
                    text = "alarms \(alarms.count), backup today \(backup), quiet \(quiet), stopped \(Storage.load().fajrStoppedOn ?? "never")"
                    try? await Task.sleep(for: .seconds(1))
                }
            }
    }
}

struct WidgetGallery: View {
    var body: some View {
        var state = AppState()
        state.board = Demo.board
        let now = Date()
        let ground = Palette.current(state, at: now).ground
        return VStack(spacing: 20) {
            WidgetFace(face: .large, state: state, now: now).frame(width: 338, height: 354).background(ground).clipShape(RoundedRectangle(cornerRadius: 28))
            HStack(spacing: 20) {
                WidgetFace(face: .small, state: state, now: now).frame(width: 158, height: 158).background(ground).clipShape(RoundedRectangle(cornerRadius: 28))
                VStack(spacing: 14) {
                    WidgetFace(face: .lockWide, state: state, now: now).frame(width: 158, height: 66)
                    WidgetFace(face: .lockRound, state: state, now: now).frame(width: 62, height: 62).background(.white.opacity(0.15), in: Circle())
                }
            }
            WidgetFace(face: .medium, state: state, now: now).frame(width: 338, height: 158).background(ground).clipShape(RoundedRectangle(cornerRadius: 28))
        }
        .foregroundStyle(.white).frame(maxWidth: .infinity, maxHeight: .infinity).background(Color(0x171D33).ignoresSafeArea())
    }
}
#endif
