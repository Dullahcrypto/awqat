import Foundation
import CoreGraphics

/// A piece of text found in a photo. The box runs from 0 to 1, with y going down the page.
struct TextPiece: Equatable, Sendable {
    var text: String
    var box: CGRect
}

/// Turns the text found on a prayer board into times.
enum BoardParser {
    private static let names: [(String, [String])] = [
        ("jumuah", ["jumuah", "jumah", "jummah", "jumaa", "jumat", "jumuat", "friday"]),
        ("fajr", ["fajr", "fajir", "fajar", "subh", "subhi", "asuba"]),
        ("dhuhr", ["dhuhr", "zuhr", "zuhur", "duhr", "dhuhur", "zuhri", "azahar"]),
        ("asr", ["asr", "asar", "asri", "laasar"]),
        ("maghrib", ["maghrib", "magrib", "maghreb", "magariba"]),
        ("isha", ["isha", "ishai", "ishaa", "esha"])
    ]
    /// The hours each prayer can fall in, used to add 12 to "1:10" but not to "5:35" for Fajr.
    private static let hours: [String: ClosedRange<Int>] = [
        "fajr": 3...7, "dhuhr": 11...15, "jumuah": 11...15, "asr": 14...18, "maghrib": 17...20, "isha": 18...23
    ]

    static func parse(_ pieces: [TextPiece]) -> Board {
        struct Name { var key: String; var box: CGRect }
        struct Time { var hour: Int; var minute: Int; var x: CGFloat; var y: CGFloat }
        var found: [Name] = [], times: [Time] = []

        for piece in pieces {
            if let key = name(in: piece.text) { found.append(Name(key: key, box: piece.box)) }
            let all = clockTimes(in: piece.text)
            for (i, t) in all.enumerated() {
                // Several times in one piece of text sit from left to right.
                let x = piece.box.minX + piece.box.width * (CGFloat(i) + 1) / CGFloat(all.count + 1)
                times.append(Time(hour: t.0, minute: t.1, x: x, y: piece.box.midY))
            }
        }

        var board = Board()
        for item in found {
            // Times on the same row as the name, or just under it on boards laid out in columns.
            let height = max(item.box.height, 0.02)
            var row = times.filter { abs($0.y - item.box.midY) < height * 0.7 && closest($0.y, found.map(\.box)) == item.box }
            if row.isEmpty {
                row = times.filter { $0.y > item.box.midY && $0.y - item.box.midY < height * 3 && abs($0.x - item.box.midX) < max(item.box.width, 0.08) }
            }
            let valid = row.sorted { $0.x < $1.x }.compactMap { minutes($0.hour, $0.minute, for: item.key) }
            // With an adhan and an iqama column, iqama is the later one.
            guard let time = valid.max() else { continue }
            if item.key == "jumuah" { board.jumuah = time } else if let p = Prayer(rawValue: item.key), board.iqama[p] == nil { board.iqama[p] = time }
        }
        return board
    }

    static func minutes(_ hour: Int, _ minute: Int, for key: String) -> Int? {
        guard minute < 60, hour < 24, let range = hours[key] else { return nil }
        for h in [hour, hour + 12] where range.contains(h) { return h * 60 + minute }
        return nil
    }

    static func name(in text: String) -> String? {
        let words = text.lowercased().folding(options: .diacriticInsensitive, locale: nil)
            .replacingOccurrences(of: "['’‘`-]", with: "", options: .regularExpression)
            .components(separatedBy: CharacterSet.letters.inverted).filter { $0.count > 2 }
        for (key, spellings) in names where words.contains(where: { w in spellings.contains(w) }) { return key }
        // One wrong letter is allowed in the longer names, since boards are often handwritten.
        for (key, spellings) in names where words.contains(where: { w in w.count > 3 && spellings.contains { $0.count > 3 && distance($0, w) == 1 } }) { return key }
        return nil
    }

    static func clockTimes(in text: String) -> [(Int, Int)] {
        let fixed = text.replacingOccurrences(of: "(?<=[0-9:.])[oO]|[oO](?=[0-9:.])", with: "0", options: .regularExpression)
        guard let r = try? NSRegularExpression(pattern: "(?<![0-9])([0-9]{1,2})\\s*[:.;]\\s*([0-9]{2})(?![0-9])") else { return [] }
        return r.matches(in: fixed, range: NSRange(fixed.startIndex..., in: fixed)).compactMap { m in
            guard let a = Range(m.range(at: 1), in: fixed), let b = Range(m.range(at: 2), in: fixed), let h = Int(fixed[a]), let mi = Int(fixed[b]) else { return nil }
            return (h, mi)
        }
    }

    private static func closest(_ y: CGFloat, _ boxes: [CGRect]) -> CGRect? { boxes.min { abs($0.midY - y) < abs($1.midY - y) } }

    private static func distance(_ a: String, _ b: String) -> Int {
        let a = Array(a), b = Array(b)
        var row = Array(0...b.count)
        for i in 1...a.count {
            var last = row[0]; row[0] = i
            for j in 1...b.count { let old = row[j]; row[j] = min(old + 1, row[j - 1] + 1, last + (a[i - 1] == b[j - 1] ? 0 : 1)); last = old }
        }
        return row[b.count]
    }
}
