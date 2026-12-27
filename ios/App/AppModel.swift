import SwiftUI
import WidgetKit

enum Route: Hashable {
    case snap, check(Board), changed(Board), alerts, more, web(WebPage)
}

@MainActor @Observable
final class AppModel {
    var state = Storage.load()
    var path: [Route] = []
    var problems: [String] = []
    var photo: UIImage?

    init() {
        #if DEBUG
        Demo.apply(to: self)
        #endif
    }

    /// The app's one clock, moved on every minute, so the times and the sky change together.
    var clock = Date()
    var now: Date {
        #if DEBUG
        clock.addingTimeInterval(Demo.shift)
        #else
        clock
        #endif
    }

    /// The alarm buttons can change the stored state while the app is away.
    func reload() {
        #if DEBUG
        if Demo.isOn { return }
        #endif
        state = Storage.load()
        clock = Date()
    }

    func change(_ edit: (inout AppState) -> Void) {
        edit(&state)
        Storage.save(state)
        WidgetCenter.shared.reloadAllTimelines()
    }

    func save(_ board: Board) {
        change { s in
            var b = board
            b.savedAt = Date()
            s.board = b
        }
        Task { await sync() }
    }

    func turnOnAlerts() async -> Bool {
        change { $0.alertsOn = true; $0.setUp = true }
        problems = await AlarmCenter.askForPermission(state).map(\.text)
        if problems.isEmpty { await sync() }
        return problems.isEmpty
    }

    func opened() async {
        reload()
        #if DEBUG
        let testing = Demo.isOn || Demo.ring
        #else
        let testing = false
        #endif
        if !testing, AlertPlan.isUp(state, now: Date()) {
            await AlarmCenter.fajrStopped()
            reload()
        }
        await sync()
    }

    func sync() async {
        #if DEBUG
        if Demo.isOn { return }
        #endif
        guard state.alertsOn else { return }
        problems = await AlarmCenter.sync(state).map(\.text)
    }
}
