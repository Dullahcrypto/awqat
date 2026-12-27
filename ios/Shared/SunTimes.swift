import Foundation

/// Calculated prayer times: Muslim World League angles (Fajr 18, Isha 17) and the standard Asr shadow,
/// the same method the web app uses.
struct SunTimes: Equatable, Sendable {
    /// Minutes after midnight on the local clock.
    var fajr, sunrise, dhuhr, asr, maghrib, isha: Int

    subscript(_ prayer: Prayer) -> Int {
        switch prayer {
        case .fajr: fajr
        case .dhuhr: dhuhr
        case .asr: asr
        case .maghrib: maghrib
        case .isha: isha
        }
    }

    init(year: Int, month: Int, day: Int, latitude: Double, longitude: Double, offsetHours: Double) {
        func sin(_ d: Double) -> Double { Foundation.sin(d * .pi / 180) }
        func cos(_ d: Double) -> Double { Foundation.cos(d * .pi / 180) }
        func acos(_ x: Double) -> Double { Foundation.acos(max(-1, min(1, x))) * 180 / .pi }
        func fix(_ a: Double, _ b: Double) -> Double { a - b * (a / b).rounded(.down) }

        // Julian day at local noon, counted from J2000.
        let a = (14 - month) / 12, y = year + 4800 - a, m = month + 12 * a - 3
        let julian = Double(day + (153 * m + 2) / 5 + 365 * y + y / 4 - y / 100 + y / 400 - 32045)
        let d = julian - 2451545 - longitude / 360

        let g = fix(357.529 + 0.98560028 * d, 360), q = fix(280.459 + 0.98564736 * d, 360)
        let l = fix(q + 1.915 * sin(g) + 0.02 * sin(2 * g), 360), e = 23.439 - 0.00000036 * d
        let ra = fix(atan2(cos(e) * sin(l), cos(l)) * 180 / .pi / 15, 24)
        let declination = asin(sin(e) * sin(l)) * 180 / .pi
        let equation = fix(q / 15 - ra + 12, 24) - 12
        let noon = 12 + offsetHours - longitude / 15 - equation

        func hours(below angle: Double) -> Double {
            acos((-sin(angle) - sin(declination) * sin(latitude)) / (cos(declination) * cos(latitude))) / 15
        }
        let shadow = 1 + tan(abs(latitude - declination) * .pi / 180)
        let asrAltitude = atan(1 / shadow) * 180 / .pi
        func minutes(_ h: Double) -> Int { Int((fix(h, 24) * 60).rounded()) }

        fajr = minutes(noon - hours(below: 18))
        sunrise = minutes(noon - hours(below: 0.833))
        dhuhr = minutes(noon) + 1
        asr = minutes(noon + hours(below: -asrAltitude))
        maghrib = minutes(noon + hours(below: 0.833))
        isha = minutes(noon + hours(below: 17))
    }

    init(on date: Date, at place: Place, calendar: Calendar = .current) {
        let c = calendar.dateComponents([.year, .month, .day], from: date)
        let noon = calendar.date(bySettingHour: 12, minute: 0, second: 0, of: date) ?? date
        self.init(year: c.year!, month: c.month!, day: c.day!, latitude: place.latitude, longitude: place.longitude,
                  offsetHours: Double(calendar.timeZone.secondsFromGMT(for: noon)) / 3600)
    }
}
