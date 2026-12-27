import Foundation

/// One alarm or reminder the phone should hold.
struct PlannedAlert: Equatable, Sendable {
    enum Kind: String, Sendable { case loud, backup, quiet }
    enum When: Equatable, Sendable {
        /// Every week on these days (1 is Sunday).
        case weekly(hour: Int, minute: Int, days: [Int])
        case once(Date)
    }
    var key: String
    var kind: Kind
    var prayer: Prayer
    var when: When
    var title: String
    var body: String
}

/// Works out every alarm and reminder from the settings. Holds no Apple alarm code, so it can be tested on its own.
enum AlertPlan {
    /// How far ahead dated alerts are set. Weekly ones never run out.
    static let daysAhead = 10
    static let backupMinutes = 5

    static func dayKey(_ date: Date, _ calendar: Calendar = .current) -> String {
        let c = calendar.dateComponents([.year, .month, .day], from: date)
        return String(format: "%04d-%02d-%02d", c.year!, c.month!, c.day!)
    }

    /// Opening the app between Fajr's alert and its backup means awake, even if the phone never passed on the Stop.
    /// After "Ring again" it doesn't, since that asks for one more ring.
    static func isUp(_ state: AppState, now: Date, calendar: Calendar = .current) -> Bool {
        guard state.alertsOn, state.alerts.mode(.fajr) == .loud, state.alerts.fajrBackup,
              state.fajrStoppedOn != dayKey(now, calendar), !(state.backupMovedTo.map { $0 > now } ?? false),
              let fajr = Schedule.slots(on: now, state, calendar).first else { return false }
        let alert = fajr.main.addingTimeInterval(Double(-state.alerts.lead * 60))
        return now >= alert && now < alert.addingTimeInterval(Double(backupMinutes * 60))
    }

    static func make(_ state: AppState, now: Date, calendar: Calendar = .current) -> [PlannedAlert] {
        guard state.alertsOn else { return [] }
        let lead = state.alerts.lead
        let everyDay = Array(1...7)
        var out: [PlannedAlert] = []

        func words(_ name: String, _ time: String, _ label: String) -> (String, String) {
            (lead == 0 ? "\(name) now" : "\(name) in \(lead) minutes", "\(label) is at \(time).")
        }

        for prayer in Prayer.allCases {
            let mode = state.alerts.mode(prayer)
            guard mode != .off else { continue }
            let kind: PlannedAlert.Kind = mode == .loud ? .loud : .quiet

            func weekly(_ key: String, _ name: String, _ minutes: Int, _ days: [Int]) {
                let t = max(0, minutes - lead)
                let (title, body) = words(name, Clock.text(minutes), "Iqama")
                out.append(PlannedAlert(key: key, kind: kind, prayer: prayer, when: .weekly(hour: t / 60, minute: t % 60, days: days), title: title, body: body))
            }

            if let minutes = state.board?.iqama[prayer] {
                if prayer == .dhuhr, let jumuah = state.board?.jumuah {
                    weekly("dhuhr", prayer.name, minutes, everyDay.filter { $0 != 6 })
                    weekly("jumuah", "Jumu’ah", jumuah, [6])
                } else {
                    weekly(prayer.rawValue, prayer.name, minutes, everyDay)
                }
            } else {
                // No board time: the calculated time moves a little each day, so each day gets its own alert.
                for offset in 0..<daysAhead {
                    let day = calendar.date(byAdding: .day, value: offset, to: now)!
                    guard let slot = Schedule.slots(on: day, state, calendar).first(where: { $0.prayer == prayer }) else { continue }
                    let at = slot.main.addingTimeInterval(Double(-lead * 60))
                    guard at > now else { continue }
                    let (title, body) = words(slot.name, Clock.text(slot.main), slot.label)
                    out.append(PlannedAlert(key: "\(prayer.rawValue)-\(dayKey(day, calendar))", kind: kind, prayer: prayer, when: .once(at), title: title, body: body))
                }
            }
        }

        // The backup is always dated, so stopping Fajr can cancel one day's backup and leave the others.
        if state.alerts.mode(.fajr) == .loud, state.alerts.fajrBackup {
            for offset in 0..<daysAhead {
                let day = calendar.date(byAdding: .day, value: offset, to: now)!
                let key = dayKey(day, calendar)
                guard key != state.fajrStoppedOn, let fajr = Schedule.slots(on: day, state, calendar).first else { continue }
                var at = fajr.main.addingTimeInterval(Double((backupMinutes - lead) * 60))
                if let moved = state.backupMovedTo, calendar.isDate(moved, inSameDayAs: day) { at = moved }
                guard at > now else { continue }
                out.append(PlannedAlert(key: "backup-\(key)", kind: .backup, prayer: .fajr, when: .once(at), title: "Fajr, time to get up", body: "\(fajr.label) is at \(Clock.text(fajr.main))."))
            }
        }
        return out
    }
}
