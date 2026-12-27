import Foundation

/// One prayer on one day.
struct Slot: Equatable, Identifiable, Sendable {
    var prayer: Prayer
    var name: String
    var adhan: Date
    /// From the board. Nil when the time is only calculated.
    var iqama: Date?
    var main: Date { iqama ?? adhan }
    var id: Prayer { prayer }
    var label: String { iqama == nil ? "Adhan" : "Iqama" }
}

enum Phase: String, CaseIterable, Sendable { case fajr, day, asr, maghrib, isha }

enum Schedule {
    static func at(_ minutes: Int, on date: Date, _ calendar: Calendar) -> Date {
        calendar.date(bySettingHour: (minutes / 60) % 24, minute: minutes % 60, second: 0, of: date) ?? date
    }
    static func isFriday(_ date: Date, _ calendar: Calendar) -> Bool { calendar.component(.weekday, from: date) == 6 }

    static func slots(on date: Date, _ state: AppState, _ calendar: Calendar = .current) -> [Slot] {
        let sun = SunTimes(on: date, at: state.place, calendar: calendar)
        return Prayer.allCases.map { p in
            var name = p.name, minutes = state.board?.iqama[p]
            if p == .dhuhr, isFriday(date, calendar) {
                name = "Jumu’ah"
                minutes = state.board?.jumuah ?? minutes
            }
            return Slot(prayer: p, name: name, adhan: at(sun[p], on: date, calendar), iqama: minutes.map { at($0, on: date, calendar) })
        }
    }

    static func next(after now: Date, _ state: AppState, _ calendar: Calendar = .current) -> Slot {
        if let slot = slots(on: now, state, calendar).first(where: { $0.main > now }) { return slot }
        return slots(on: calendar.date(byAdding: .day, value: 1, to: now)!, state, calendar)[0]
    }

    /// Which part of the day it is, for the sky's color.
    static func phase(at now: Date, _ state: AppState, _ calendar: Calendar = .current) -> Phase {
        let s = SunTimes(on: now, at: state.place, calendar: calendar)
        let m = calendar.component(.hour, from: now) * 60 + calendar.component(.minute, from: now)
        switch m {
        case ..<s.fajr: return .isha
        case ..<s.sunrise: return .fajr
        case ..<s.asr: return .day
        case ..<s.maghrib: return .asr
        case ..<s.isha: return .maghrib
        default: return .isha
        }
    }
}

enum Clock {
    static func text(_ date: Date) -> String { date.formatted(date: .omitted, time: .shortened) }
    static func short(_ date: Date) -> String {
        date.formatted(Date.FormatStyle().hour(.defaultDigits(amPM: .omitted)).minute(.twoDigits))
    }
    static func text(_ minutes: Int) -> String { text(Schedule.at(minutes, on: Date(), .current)) }
    static func left(_ from: Date, to: Date) -> String {
        let m = max(0, Int((to.timeIntervalSince(from) / 60).rounded(.up)))
        if m < 60 { return m == 1 ? "in 1 minute" : "in \(m) minutes" }
        return m % 60 == 0 ? "in \(m / 60) h" : "in \(m / 60) h \(m % 60) min"
    }
    static func hijri(_ date: Date) -> String {
        let f = DateFormatter()
        f.calendar = Calendar(identifier: .islamicUmmAlQura)
        f.locale = Locale(identifier: "en_GB")
        f.dateFormat = "d MMMM y"
        return f.string(from: date)
    }
}
