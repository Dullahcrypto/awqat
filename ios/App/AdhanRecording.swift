import AVFoundation

/// Copies a recording into the folder iPhone alarms read from, cut to the length Apple allows (under 30 seconds).
enum AdhanRecording {
    static let seconds = 29.0

    static func save(_ url: URL) async throws -> String {
        try await Task.detached {
            let open = url.startAccessingSecurityScopedResource()
            defer { if open { url.stopAccessingSecurityScopedResource() } }
            let folder = try FileManager.default.url(for: .libraryDirectory, in: .userDomainMask, appropriateFor: nil, create: true).appending(path: "Sounds", directoryHint: .isDirectory)
            try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
            // A new name each time, so the alarms notice the change.
            let name = "adhan-\(Int(Date().timeIntervalSince1970)).caf"
            try cut(url, to: folder.appending(path: name))
            for old in try FileManager.default.contentsOfDirectory(at: folder, includingPropertiesForKeys: nil) where old.lastPathComponent.hasPrefix("adhan-") && old.lastPathComponent != name {
                try? FileManager.default.removeItem(at: old)
            }
            return name
        }.value
    }

    static func cut(_ source: URL, to target: URL) throws {
        let input = try AVAudioFile(forReading: source)
        let format = input.processingFormat
        let total = AVAudioFrameCount(min(Double(input.length), seconds * format.sampleRate))
        guard total > 0, let buffer = AVAudioPCMBuffer(pcmFormat: format, frameCapacity: total) else { throw CocoaError(.fileReadCorruptFile) }
        try input.read(into: buffer, frameCount: total)
        // Fade out the last second, so a longer recording doesn't stop mid-word with a click.
        let fade = min(Int(format.sampleRate), Int(buffer.frameLength))
        if let channels = buffer.floatChannelData, input.length > AVAudioFramePosition(total) {
            for c in 0..<Int(format.channelCount) {
                for i in 0..<fade { channels[c][Int(buffer.frameLength) - 1 - i] *= Float(i) / Float(fade) }
            }
        }
        let output = try AVAudioFile(forWriting: target, settings: [
            AVFormatIDKey: kAudioFormatLinearPCM, AVSampleRateKey: format.sampleRate, AVNumberOfChannelsKey: format.channelCount,
            AVLinearPCMBitDepthKey: 16, AVLinearPCMIsFloatKey: false, AVLinearPCMIsBigEndianKey: false
        ], commonFormat: format.commonFormat, interleaved: format.isInterleaved)
        try output.write(from: buffer)
    }
}
