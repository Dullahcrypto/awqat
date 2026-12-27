import AVFoundation
import UIKit
import XCTest
@testable import Awqat

final class AwqatTests: XCTestCase {
    private var lagos: Calendar { var c = Calendar(identifier: .gregorian); c.timeZone = TimeZone(identifier: "Africa/Lagos")!; return c }
    private func date(_ y: Int, _ m: Int, _ d: Int, _ h: Int = 12, _ min: Int = 0) -> Date { lagos.date(from: DateComponents(year: y, month: m, day: d, hour: h, minute: min))! }
    private var board: Board { Board(iqama: [.fajr: 340, .dhuhr: 795, .asr: 960, .maghrib: 1110, .isha: 1185]) }
    private func ready() -> AppState { var s = AppState(); s.setUp = true; s.alertsOn = true; s.board = board; return s }

    /// Expected times come from adhan-js, the calculator in the web app.
    func testCalculatedTimesMatchTheWebApp() {
        let expected: [(Double, Double, Int, Int, Int, [Int])] = [
            (9.0765, 7.3986, 2026, 12, 28, [329, 404, 753, 952, 1100, 1171]),
            (9.0765, 7.3986, 2027, 3, 20, [325, 395, 759, 953, 1121, 1187]),
            (9.0765, 7.3986, 2027, 6, 21, [295, 373, 753, 960, 1132, 1205]),
            (6.6018, 3.3515, 2026, 12, 28, [341, 416, 769, 970, 1120, 1191]),
            (6.6018, 3.3515, 2027, 3, 20, [342, 411, 775, 966, 1137, 1202]),
            (6.6018, 3.3515, 2027, 6, 21, [317, 393, 769, 976, 1144, 1216]),
            (13.0059, 5.2476, 2026, 12, 28, [343, 419, 762, 956, 1102, 1173]),
            (13.0059, 5.2476, 2027, 3, 20, [333, 403, 768, 966, 1130, 1196]),
            (13.0059, 5.2476, 2027, 6, 21, [295, 374, 762, 967, 1148, 1222])
        ]
        for (lat, lon, y, m, d, want) in expected {
            let s = SunTimes(year: y, month: m, day: d, latitude: lat, longitude: lon, offsetHours: 1)
            for (got, want) in zip([s.fajr, s.sunrise, s.dhuhr, s.asr, s.maghrib, s.isha], want) {
                XCTAssertLessThanOrEqual(abs(got - want), 1, "\(lat) \(y)-\(m)-\(d): \(got) and \(want)")
            }
        }
    }

    func testFajrIsLoudWithABackupFiveMinutesLater() {
        let plan = AlertPlan.make(ready(), now: date(2026, 12, 28, 4), calendar: lagos)
        XCTAssertEqual(plan.first { $0.key == "fajr" }?.when, .weekly(hour: 5, minute: 30, days: Array(1...7)))
        XCTAssertEqual(plan.first { $0.key == "fajr" }?.kind, .loud)
        XCTAssertEqual(plan.first { $0.key == "backup-2026-12-28" }?.when, .once(date(2026, 12, 28, 5, 35)))
        XCTAssertEqual(plan.filter { $0.kind == .backup }.count, 10)
        XCTAssertEqual(plan.filter { $0.kind == .quiet }.map(\.key), ["dhuhr", "asr", "maghrib", "isha"])
    }

    func testStoppingFajrDropsOnlyTodaysBackup() {
        var s = ready()
        s.fajrStoppedOn = "2026-12-28"
        let keys = AlertPlan.make(s, now: date(2026, 12, 28, 5, 31), calendar: lagos).map(\.key)
        XCTAssertFalse(keys.contains("backup-2026-12-28"))
        XCTAssertTrue(keys.contains("backup-2026-12-29"))
        XCTAssertTrue(keys.contains("fajr"))
    }

    func testOpeningTheAppAfterFajrRingsMeansAwake() {
        var s = ready()
        XCTAssertFalse(AlertPlan.isUp(s, now: date(2026, 12, 28, 5, 29), calendar: lagos))
        XCTAssertTrue(AlertPlan.isUp(s, now: date(2026, 12, 28, 5, 31), calendar: lagos))
        XCTAssertFalse(AlertPlan.isUp(s, now: date(2026, 12, 28, 5, 35), calendar: lagos))
        s.backupMovedTo = date(2026, 12, 28, 5, 41)
        XCTAssertFalse(AlertPlan.isUp(s, now: date(2026, 12, 28, 5, 32), calendar: lagos))
        s.backupMovedTo = nil
        s.fajrStoppedOn = "2026-12-28"
        XCTAssertFalse(AlertPlan.isUp(s, now: date(2026, 12, 28, 5, 32), calendar: lagos))
    }

    func testRingAgainMovesTheBackup() {
        var s = ready()
        s.backupMovedTo = date(2026, 12, 28, 5, 41)
        let plan = AlertPlan.make(s, now: date(2026, 12, 28, 5, 31), calendar: lagos)
        XCTAssertEqual(plan.first { $0.key == "backup-2026-12-28" }?.when, .once(date(2026, 12, 28, 5, 41)))
    }

    func testFridayUsesTheJumuahTime() {
        var s = ready()
        s.board?.jumuah = 13 * 60 + 30
        let plan = AlertPlan.make(s, now: date(2026, 12, 28), calendar: lagos)
        XCTAssertEqual(plan.first { $0.key == "jumuah" }?.when, .weekly(hour: 13, minute: 20, days: [6]))
        XCTAssertEqual(plan.first { $0.key == "dhuhr" }?.when, .weekly(hour: 13, minute: 5, days: [1, 2, 3, 4, 5, 7]))
        XCTAssertEqual(Schedule.slots(on: date(2027, 1, 1), s, lagos)[1].name, "Jumu’ah")
    }

    func testNoBoardGivesDatedAlertsWithinThePhonesLimit() {
        var s = ready()
        s.board = nil
        let plan = AlertPlan.make(s, now: date(2026, 12, 28, 0, 1), calendar: lagos)
        XCTAssertLessThanOrEqual(plan.filter { $0.kind == .quiet }.count, 60)
        XCTAssertTrue(plan.allSatisfy { if case .once = $0.when { true } else { false } })
    }

    func testOffMeansNoAlert() {
        var s = ready()
        s.alerts.modes[.fajr] = .off
        XCTAssertFalse(AlertPlan.make(s, now: date(2026, 12, 28), calendar: lagos).contains { $0.prayer == .fajr })
        s.alertsOn = false
        XCTAssertTrue(AlertPlan.make(s, now: date(2026, 12, 28), calendar: lagos).isEmpty)
    }

    func testAfterIshaTheNextPrayerIsTomorrowsFajr() {
        let next = Schedule.next(after: date(2026, 12, 28, 22), ready(), lagos)
        XCTAssertEqual(next.prayer, .fajr)
        XCTAssertEqual(next.main, date(2026, 12, 29, 5, 40))
    }

    func testChangesListsOnlyDifferentTimes() {
        var other = board
        other.iqama[.asr] = 965
        other.iqama[.isha] = nil
        XCTAssertEqual(board.changes(to: other), [.asr])
    }

    func testStateSurvivesSaving() throws {
        var s = ready()
        s.adhanFile = "adhan-1.caf"
        XCTAssertEqual(try JSONDecoder().decode(AppState.self, from: JSONEncoder().encode(s)), s)
    }

    func testParserHandlesSpellingsAndTwoColumns() {
        func piece(_ t: String, _ x: Double, _ y: Double) -> TextPiece { TextPiece(text: t, box: CGRect(x: x, y: y, width: 0.2, height: 0.05)) }
        let one = BoardParser.parse([piece("Subh 5.40", 0.1, 0.1), piece("Zuhur", 0.1, 0.2), piece("1:15", 0.6, 0.205), piece("Asr", 0.1, 0.3), piece("4:0O", 0.6, 0.3), piece("Magrib", 0.1, 0.4), piece("6:30pm", 0.6, 0.4), piece("Isha'i", 0.1, 0.5), piece("7:45", 0.6, 0.49), piece("Jumu'ah", 0.1, 0.6), piece("1:30", 0.6, 0.6)])
        XCTAssertEqual(one.iqama, board.iqama)
        XCTAssertEqual(one.jumuah, 810)
        let two = BoardParser.parse([piece("Fajr", 0.1, 0.1), piece("5:25", 0.4, 0.1), piece("5:40", 0.7, 0.1), piece("Dhuhr", 0.1, 0.2), piece("12:35", 0.4, 0.2), piece("1:15", 0.7, 0.2)])
        XCTAssertEqual(two.iqama, [.fajr: 340, .dhuhr: 795])
    }

    /// Draws a board, reads it back with the phone's own text reader, and checks every time.
    func testReadsADrawnBoard() async {
        let rows = [("Fajr", "5:40"), ("Zuhr", "1:15"), ("Asr", "4:00"), ("Magrib", "6:30"), ("Isha", "7:45")]
        let image = UIGraphicsImageRenderer(size: CGSize(width: 1000, height: 1300)).image { c in
            UIColor(red: 0.11, green: 0.29, blue: 0.23, alpha: 1).setFill()
            c.fill(CGRect(x: 0, y: 0, width: 1000, height: 1300))
            let style: [NSAttributedString.Key: Any] = [.font: UIFont.systemFont(ofSize: 110, weight: .medium), .foregroundColor: UIColor.white]
            for (i, row) in rows.enumerated() {
                (row.0 as NSString).draw(at: CGPoint(x: 90, y: 160 + i * 210), withAttributes: style)
                (row.1 as NSString).draw(at: CGPoint(x: 620, y: 160 + i * 210), withAttributes: style)
            }
        }
        let read = BoardParser.parse(await BoardReader.pieces(in: image))
        XCTAssertEqual(read.iqama, board.iqama)
    }

    func testAdhanIsCutToTheLengthAppleAllows() throws {
        let folder = FileManager.default.temporaryDirectory
        let long = folder.appending(path: "long.caf"), short = folder.appending(path: "short.caf")
        let format = AVAudioFormat(standardFormatWithSampleRate: 44100, channels: 1)!
        let buffer = AVAudioPCMBuffer(pcmFormat: format, frameCapacity: 44100 * 60)!
        buffer.frameLength = buffer.frameCapacity
        for i in 0..<Int(buffer.frameLength) { buffer.floatChannelData![0][i] = sin(Float(i) * 0.06) * 0.5 }
        do { try AVAudioFile(forWriting: long, settings: format.settings).write(from: buffer) }
        try AdhanRecording.cut(long, to: short)
        let result = try AVAudioFile(forReading: short)
        XCTAssertEqual(Double(result.length) / result.fileFormat.sampleRate, 29, accuracy: 0.1)
    }
}
