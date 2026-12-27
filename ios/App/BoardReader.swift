import UIKit
import Vision

/// Reads a photo on the phone first. Only if that misses a prayer does it ask the Awqat worker's AI reader.
enum BoardReader {
    private static let worker = URL(string: "https://awqat.abdvllhalimii.workers.dev/scan")!

    static func read(_ photo: UIImage) async -> Board {
        let onPhone = BoardParser.parse(await pieces(in: photo))
        if onPhone.iqama.count == Prayer.allCases.count { return onPhone }
        guard let online = try? await askWorker(photo) else { return onPhone }
        // What the phone read itself wins; the AI fills the gaps.
        var board = online
        board.iqama.merge(onPhone.iqama) { _, phone in phone }
        board.jumuah = onPhone.jumuah ?? online.jumuah
        return board
    }

    static func pieces(in photo: UIImage) async -> [TextPiece] {
        guard let image = photo.upright.cgImage else { return [] }
        return await Task.detached {
            let request = VNRecognizeTextRequest()
            request.recognitionLevel = .accurate
            request.usesLanguageCorrection = false
            request.customWords = ["Fajr", "Subh", "Dhuhr", "Zuhr", "Zuhur", "Asr", "Maghrib", "Magrib", "Isha", "Jumu'ah", "Jumat", "Iqama", "Adhan"]
            try? VNImageRequestHandler(cgImage: image).perform([request])
            return (request.results ?? []).compactMap { r in
                guard let text = r.topCandidates(1).first?.string else { return nil }
                let b = r.boundingBox
                return TextPiece(text: text, box: CGRect(x: b.minX, y: 1 - b.maxY, width: b.width, height: b.height))
            }
        }.value
    }

    private struct Answer: Decodable {
        struct Time: Decodable { var adhan: String?; var iqama: String? }
        var times: [String: Time]
    }

    private static func askWorker(_ photo: UIImage) async throws -> Board {
        guard let jpeg = photo.upright.shrunk(to: 1600).jpegData(compressionQuality: 0.85) else { throw CocoaError(.fileReadCorruptFile) }
        var request = URLRequest(url: worker, timeoutInterval: 30)
        request.httpMethod = "POST"
        request.setValue("application/json", forHTTPHeaderField: "Content-Type")
        request.httpBody = try JSONSerialization.data(withJSONObject: ["image": jpeg.base64EncodedString(), "mediaType": "image/jpeg", "today": AlertPlan.dayKey(Date())])
        let (data, response) = try await URLSession.shared.data(for: request)
        guard (response as? HTTPURLResponse)?.statusCode == 200 else { throw URLError(.badServerResponse) }
        var board = Board()
        for (key, time) in try JSONDecoder().decode(Answer.self, from: data).times {
            let text = (time.iqama?.isEmpty == false ? time.iqama : time.adhan) ?? ""
            guard let (h, m) = BoardParser.clockTimes(in: text).first, let minutes = BoardParser.minutes(h, m, for: key) else { continue }
            if key == "jumuah" { board.jumuah = minutes } else if let p = Prayer(rawValue: key) { board.iqama[p] = minutes }
        }
        return board
    }
}

extension UIImage {
    /// The same picture with its rotation baked in, since the text reader ignores it.
    var upright: UIImage {
        guard imageOrientation != .up else { return self }
        return redrawn(size)
    }
    func shrunk(to longest: CGFloat) -> UIImage {
        let s = longest / max(size.width, size.height)
        return s >= 1 ? self : redrawn(CGSize(width: size.width * s, height: size.height * s))
    }
    private func redrawn(_ size: CGSize) -> UIImage {
        let format = UIGraphicsImageRendererFormat()
        format.scale = 1
        return UIGraphicsImageRenderer(size: size, format: format).image { _ in draw(in: CGRect(origin: .zero, size: size)) }
    }
}
