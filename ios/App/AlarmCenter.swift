import ActivityKit
import AlarmKit
import AppIntents
import CryptoKit
import SwiftUI
import UserNotifications

/// Puts the plan on the phone: loud alerts through AlarmKit, quiet ones as notifications.
enum AlarmCenter {
    struct Problem: Error, Equatable, Sendable { var text: String }

    private static let signatures = "alarmSignatures"

    // MARK: Permission

    static func askForPermission(_ state: AppState) async -> [Problem] {
        var problems: [Problem] = []
        if state.alerts.hasLoud {
            let answer = try? await AlarmManager.shared.requestAuthorization()
            if answer != .authorized { problems.append(Problem(text: "Loud alarms are off for Awqat. Turn on Alarms for it in Settings.")) }
        }
        if state.alerts.modes.values.contains(.quiet) {
            let ok = (try? await UNUserNotificationCenter.current().requestAuthorization(options: [.alert, .sound])) ?? false
            if !ok { problems.append(Problem(text: "Reminders are off for Awqat. Turn on Notifications for it in Settings.")) }
        }
        return problems
    }

    // MARK: Sync

    /// Makes the phone's alarms match the settings. Safe to call as often as needed: it only touches what changed.
    /// One at a time, since two at once would try to set the same alarm twice.
    @discardableResult
    static func sync(_ state: AppState, now: Date = Date()) async -> [Problem] {
        await Turn.shared.take { await match(state, now: now) }
    }

    private actor Turn {
        static let shared = Turn()
        private var last: Task<[Problem], Never>?
        func take(_ work: @escaping @Sendable () async -> [Problem]) async -> [Problem] {
            let before = last
            let mine = Task { _ = await before?.value; return await work() }
            last = mine
            return await mine.value
        }
    }

    private static func match(_ state: AppState, now: Date) async -> [Problem] {
        let plan = AlertPlan.make(state, now: now)
        async let quiet: Void = syncQuiet(plan.filter { $0.kind == .quiet })
        let problems = await syncLoud(plan.filter { $0.kind != .quiet }, state)
        await quiet
        return problems
    }

    private static func syncLoud(_ plan: [PlannedAlert], _ state: AppState) async -> [Problem] {
        let manager = AlarmManager.shared
        var known = Storage.defaults.dictionary(forKey: signatures) as? [String: String] ?? [:]
        let existing = (try? manager.alarms) ?? []
        let wanted = Dictionary(plan.map { (id($0.key), $0) }, uniquingKeysWith: { a, _ in a })
        var kept = Set<UUID>()

        for alarm in existing {
            // One that is ringing, or counting down after "Ring again", is left to finish.
            if alarm.state == .alerting || alarm.state == .countdown { kept.insert(alarm.id); continue }
            if let alert = wanted[alarm.id], known[alarm.id.uuidString] == signature(alert, state) { kept.insert(alarm.id); continue }
            // AlarmKit does not replace an alarm in place, so the old one goes first.
            try? manager.cancel(id: alarm.id)
            known[alarm.id.uuidString] = nil
        }

        var failed: [Prayer] = []
        if !wanted.isEmpty, manager.authorizationState == .authorized {
            for (id, alert) in wanted.sorted(by: { $0.value.key < $1.value.key }) where !kept.contains(id) {
                do {
                    _ = try await manager.schedule(id: id, configuration: configuration(alert, id, state))
                    known[id.uuidString] = signature(alert, state)
                } catch { if alert.kind == .loud, !failed.contains(alert.prayer) { failed.append(alert.prayer) } }
            }
        }
        Storage.defaults.set(known, forKey: signatures)
        if !wanted.isEmpty, manager.authorizationState != .authorized {
            return [Problem(text: "Loud alarms are off for Awqat. Turn on Alarms for it in Settings.")]
        }
        return failed.isEmpty ? [] : [Problem(text: "Your phone didn’t set the alarm for \(failed.map(\.name).formatted(.list(type: .and))). Try again.")]
    }

    private static func syncQuiet(_ plan: [PlannedAlert]) async {
        let center = UNUserNotificationCenter.current()
        center.removeAllPendingNotificationRequests()
        // The phone keeps 64 at most, so the soonest dated ones go first and weekly ones always fit.
        let sorted = plan.sorted { a, b in
            switch (a.when, b.when) {
            case (.weekly, .once): true
            case let (.once(x), .once(y)): x < y
            default: false
            }
        }
        var count = 0
        for alert in sorted {
            let content = UNMutableNotificationContent()
            content.title = alert.title
            content.body = alert.body
            content.sound = .default
            func add(_ key: String, _ parts: DateComponents, _ repeats: Bool) async {
                guard count < 60 else { return }
                count += 1
                try? await center.add(UNNotificationRequest(identifier: key, content: content, trigger: UNCalendarNotificationTrigger(dateMatching: parts, repeats: repeats)))
            }
            switch alert.when {
            case let .weekly(hour, minute, days) where days.count == 7:
                await add(alert.key, DateComponents(hour: hour, minute: minute), true)
            case let .weekly(hour, minute, days):
                for day in days { await add("\(alert.key)-\(day)", DateComponents(hour: hour, minute: minute, weekday: day), true) }
            case let .once(date):
                await add(alert.key, Calendar.current.dateComponents([.year, .month, .day, .hour, .minute], from: date), false)
            }
        }
    }

    // MARK: Building one alarm

    private static func configuration(_ alert: PlannedAlert, _ id: UUID, _ state: AppState) -> AlarmManager.AlarmConfiguration<AwqatAlarm> {
        let again = AlarmButton(text: "Ring again in 5 min", textColor: .white, systemImageName: "arrow.clockwise")
        let title = LocalizedStringResource(stringLiteral: alert.title)
        let ringing: AlarmPresentation.Alert
        if #available(iOS 26.1, *) {
            ringing = .init(title: title, secondaryButton: again, secondaryButtonBehavior: .countdown)
        } else {
            ringing = .init(title: title, stopButton: AlarmButton(text: "Stop", textColor: .white, systemImageName: "stop.fill"), secondaryButton: again, secondaryButtonBehavior: .countdown)
        }
        let presentation = AlarmPresentation(
            alert: ringing,
            countdown: .init(title: LocalizedStringResource(stringLiteral: "\(alert.prayer.name) rings again")))
        let attributes = AlarmAttributes(presentation: presentation, metadata: AwqatAlarm(prayer: alert.prayer.name), tintColor: Color(red: 0.91, green: 0.71, blue: 0.30))

        let schedule: Alarm.Schedule
        switch alert.when {
        case let .weekly(hour, minute, days):
            schedule = .relative(.init(time: .init(hour: hour, minute: minute), repeats: .weekly(days.map(weekday))))
        case let .once(date):
            schedule = .fixed(date)
        }
        return .init(countdownDuration: .init(preAlert: nil, postAlert: 5 * 60), schedule: schedule, attributes: attributes,
                     stopIntent: StopAlarm(id: id.uuidString, prayer: alert.prayer.rawValue),
                     secondaryIntent: RingAgain(id: id.uuidString, prayer: alert.prayer.rawValue),
                     sound: sound(alert, state))
    }

    private static func sound(_ alert: PlannedAlert, _ state: AppState) -> AlertConfiguration.AlertSound {
        guard alert.kind == .loud, state.alerts.sound == .adhan, let file = state.adhanFile else { return .default }
        return .named(file)
    }

    private static func signature(_ alert: PlannedAlert, _ state: AppState) -> String {
        let file = alert.kind == .loud && state.alerts.sound == .adhan ? state.adhanFile ?? "" : ""
        return "\(alert.when)|\(alert.title)|\(file)"
    }

    private static func weekday(_ n: Int) -> Locale.Weekday {
        [.sunday, .monday, .tuesday, .wednesday, .thursday, .friday, .saturday][n - 1]
    }

    /// The same key always gives the same id, so an alarm can be found again later.
    static func id(_ key: String) -> UUID {
        var b = Array(Insecure.MD5.hash(data: Data("awqat.\(key)".utf8)))
        b[6] = b[6] & 0x0F | 0x30
        b[8] = b[8] & 0x3F | 0x80
        return UUID(uuid: (b[0], b[1], b[2], b[3], b[4], b[5], b[6], b[7], b[8], b[9], b[10], b[11], b[12], b[13], b[14], b[15]))
    }

    // MARK: What the buttons do

    /// Stop means awake: today's backup is no longer needed.
    static func fajrStopped(now: Date = Date()) async {
        var state = Storage.load()
        state.fajrStoppedOn = AlertPlan.dayKey(now)
        state.backupMovedTo = nil
        Storage.save(state)
        try? AlarmManager.shared.cancel(id: id("backup-\(AlertPlan.dayKey(now))"))
        await sync(state, now: now)
    }

    /// "Ring again" plays the adhan in 5 minutes, so the backup moves to 5 minutes after that.
    static func fajrRingsAgain(now: Date = Date()) async {
        var state = Storage.load()
        guard state.alerts.fajrBackup else { return }
        state.backupMovedTo = now.addingTimeInterval(10 * 60)
        Storage.save(state)
        await sync(state, now: now)
    }
}

/// These are public because the phone looks them up by name when an alarm's button is pressed, and iOS 26.5 can't find them otherwise.
public struct StopAlarm: LiveActivityIntent {
    public static let title: LocalizedStringResource = "Stop"
    public static let isDiscoverable = false
    @Parameter(title: "Alarm") public var id: String
    @Parameter(title: "Prayer") public var prayer: String

    public init() {}
    public init(id: String, prayer: String) { self.id = id; self.prayer = prayer }

    public func perform() async throws -> some IntentResult {
        if let id = UUID(uuidString: id) { try? AlarmManager.shared.stop(id: id) }
        if prayer == Prayer.fajr.rawValue { await AlarmCenter.fajrStopped() }
        return .result()
    }
}

public struct RingAgain: LiveActivityIntent {
    public static let title: LocalizedStringResource = "Ring again"
    public static let isDiscoverable = false
    @Parameter(title: "Alarm") public var id: String
    @Parameter(title: "Prayer") public var prayer: String

    public init() {}
    public init(id: String, prayer: String) { self.id = id; self.prayer = prayer }

    public func perform() async throws -> some IntentResult {
        if prayer == Prayer.fajr.rawValue { await AlarmCenter.fajrRingsAgain() }
        return .result()
    }
}
