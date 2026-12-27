#if DEBUG
import SwiftUI

/// Opens the app on one screen with example times, so each screen can be photographed: -demo today
@MainActor
enum Demo {
    static let name = UserDefaults.standard.string(forKey: "demo")
    static var isOn: Bool { name != nil }
    static var shift: TimeInterval = 0
    static let board = Board(iqama: [.fajr: 340, .dhuhr: 795, .asr: 960, .maghrib: 1110, .isha: 1185])

    static func apply(to model: AppModel) {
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

struct WidgetGallery: View {
    var body: some View {
        var state = AppState()
        state.board = Demo.board
        let now = Schedule.at(1145, on: Date(), .current)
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
