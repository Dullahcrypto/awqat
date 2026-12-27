import Foundation

enum Prayer: String, CaseIterable, Codable, Identifiable, Sendable {
    case fajr, dhuhr, asr, maghrib, isha
    var id: String { rawValue }
    var name: String { rawValue.capitalized }
}

/// The times on the masjid's board, as minutes after midnight on the phone's clock.
struct Board: Codable, Equatable, Hashable, Sendable {
    var iqama: [Prayer: Int] = [:]
    var jumuah: Int?
    var savedAt = Date()

    /// The prayers whose time is different on another board.
    func changes(to other: Board) -> [Prayer] {
        Prayer.allCases.filter { other.iqama[$0] != nil && other.iqama[$0] != iqama[$0] }
    }
}

enum AlertMode: String, Codable, CaseIterable, Sendable { case loud, quiet, off }
enum LoudSound: String, Codable, CaseIterable, Sendable { case tone, adhan }

struct AlertSettings: Codable, Equatable, Sendable {
    /// Minutes before iqama.
    var lead = 10
    var modes: [Prayer: AlertMode] = [.fajr: .loud, .dhuhr: .quiet, .asr: .quiet, .maghrib: .quiet, .isha: .quiet]
    var sound = LoudSound.adhan
    var fajrBackup = true

    func mode(_ prayer: Prayer) -> AlertMode { modes[prayer] ?? .quiet }
    var hasLoud: Bool { modes.values.contains(.loud) }
}

struct Place: Codable, Equatable, Hashable, Identifiable, Sendable {
    var state: String
    var latitude: Double
    var longitude: Double
    var id: String { state }
    var name: String { state == "FCT" ? "Abuja" : state }
}

enum Look: String, Codable, CaseIterable, Sendable {
    case auto, sky, clay, ink, paper
    var name: String { self == .ink ? "Ink and brass" : rawValue.capitalized }
}

struct AppState: Codable, Equatable, Sendable {
    var setUp = false
    var board: Board?
    var alerts = AlertSettings()
    var alertsOn = false
    var place = Place.abuja
    var look = Look.sky
    /// The recording chosen for loud alerts, in the app's Library/Sounds folder.
    var adhanFile: String?
    /// The day Fajr was stopped, so its backup tone is not set again that day.
    var fajrStoppedOn: String?
    /// Where today's backup moved to after "Ring again".
    var backupMovedTo: Date?
}

enum Storage {
    static let group = "group.com.dullahcrypto.awqat"
    private static let key = "state"
    static var defaults: UserDefaults { UserDefaults(suiteName: group) ?? .standard }

    static func load() -> AppState {
        guard let data = defaults.data(forKey: key), let state = try? JSONDecoder().decode(AppState.self, from: data) else { return AppState() }
        return state
    }
    static func save(_ state: AppState) {
        if let data = try? JSONEncoder().encode(state) { defaults.set(data, forKey: key) }
    }
}
