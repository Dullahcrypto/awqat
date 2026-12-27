import SwiftUI

extension Color {
    init(_ hex: UInt32) {
        self.init(.sRGB, red: Double(hex >> 16 & 0xFF) / 255, green: Double(hex >> 8 & 0xFF) / 255, blue: Double(hex & 0xFF) / 255)
    }
}

struct Palette: Equatable {
    var ground, ink, soft, card, line, masjid: Color
    /// The color for the one thing that matters on a screen, and what is written on it.
    var button, onButton: Color
    var isDark: Bool

    static let glow = Color(0xFFE7B0)
    static let sun = Color(0xE9B44C)
    static let loud = Color(0xA9442E)

    static func sky(_ phase: Phase) -> Palette {
        switch phase {
        case .fajr: Palette(ground: Color(0x2C3163), ink: Color(0xF4EEDF), soft: Color(0xCBC7C9), card: Color(0x3C406D), line: Color(0x7F84B5), masjid: Color(0x1E2249), button: glow, onButton: Color(0x1E2249), isDark: true)
        case .day: Palette(ground: Color(0xF2E7C9), ink: Color(0x24301F), soft: Color(0x4A513C), card: Color(0xE3D9BC), line: Color(0x7C8470), masjid: Color(0xD5C79C), button: Color(0x24301F), onButton: Color(0xF2E7C9), isDark: false)
        case .asr: Palette(ground: Color(0xE7BF8B), ink: Color(0x2E2214), soft: Color(0x4F3C25), card: Color(0xDDB27C), line: Color(0x4F3C25), masjid: Color(0xC99C62), button: Color(0x2E2214), onButton: Color(0xE7BF8B), isDark: false)
        case .maghrib: Palette(ground: Color(0xA9442E), ink: .white, soft: Color(0xF7E3DD), card: Color(0x93392A), line: Color(0xE0A596), masjid: Color(0x7E2E1F), button: glow, onButton: Color(0x4A170D), isDark: true)
        case .isha: Palette(ground: Color(0x121729), ink: Color(0xE9E4D6), soft: Color(0xB9B6AE), card: Color(0x232737), line: Color(0x5E6273), masjid: Color(0x232B47), button: glow, onButton: Color(0x121729), isDark: true)
        }
    }
    static let clay = Palette(ground: Color(0xEEE3D0), ink: Color(0x2A1F1A), soft: Color(0x624B3C), card: Color(0xF6EBDD), line: Color(0x8A7160), masjid: Color(0xD8C3A5), button: Color(0xA84B29), onButton: .white, isDark: false)
    static let ink = Palette(ground: Color(0x0F1522), ink: Color(0xEDE6D6), soft: Color(0xA3A9B8), card: Color(0x151D2E), line: Color(0x4A556E), masjid: Color(0x1C2740), button: Color(0xD2A65A), onButton: Color(0x0F1522), isDark: true)
    static let paper = Palette(ground: Color(0xF4F2EC), ink: Color(0x111111), soft: Color(0x55544E), card: Color(0xE6E3D9), line: Color(0x111111), masjid: Color(0xDAD6C8), button: Color(0x1E6B4F), onButton: .white, isDark: false)

    static func current(_ state: AppState, at date: Date) -> Palette {
        let phase = Schedule.phase(at: date, state)
        switch state.look {
        case .sky: return sky(phase)
        case .clay: return clay
        case .ink: return ink
        case .paper: return paper
        case .auto:
            switch phase {
            case .day: return paper
            case .asr: return clay
            case .isha: return ink
            default: return sky(phase)
            }
        }
    }
}

extension Font {
    static func display(_ size: CGFloat, _ style: TextStyle = .title) -> Font { .custom("YoungSerif-Regular", size: size, relativeTo: style) }
    static func words(_ size: CGFloat, _ weight: Weight = .regular, _ style: TextStyle = .body) -> Font {
        let face = weight == .semibold ? "Outfit-SemiBold" : weight == .medium ? "Outfit-Medium" : "Outfit-Regular"
        return .custom(face, size: size, relativeTo: style)
    }
}

/// Two minarets, two wings and a dome in one flat shape.
struct Masjid: Shape {
    func path(in r: CGRect) -> Path {
        func p(_ x: CGFloat, _ y: CGFloat) -> CGPoint { CGPoint(x: r.minX + x * r.width, y: r.minY + y * r.height) }
        var path = Path()
        path.move(to: p(0.04, 1))
        for (x, y) in [(0.04, 0.34), (0.08, 0.1), (0.12, 0.34), (0.12, 0.62), (0.3, 0.62), (0.3, 0.56)] as [(CGFloat, CGFloat)] { path.addLine(to: p(x, y)) }
        path.addCurve(to: p(0.5, 0.22), control1: p(0.3, 0.32), control2: p(0.42, 0.24))
        path.addCurve(to: p(0.7, 0.56), control1: p(0.58, 0.24), control2: p(0.7, 0.32))
        for (x, y) in [(0.7, 0.62), (0.88, 0.62), (0.88, 0.34), (0.92, 0.1), (0.96, 0.34), (0.96, 1)] as [(CGFloat, CGFloat)] { path.addLine(to: p(x, y)) }
        path.closeSubpath()
        return path
    }
}

struct Crescent: Shape {
    func path(in r: CGRect) -> Path {
        func p(_ x: CGFloat, _ y: CGFloat) -> CGPoint { CGPoint(x: r.minX + x * r.width, y: r.minY + y * r.height) }
        var path = Path()
        path.move(to: p(0.85, 0))
        path.addCurve(to: p(0.85, 1), control1: p(-0.1, 0.1), control2: p(-0.1, 0.9))
        path.addCurve(to: p(0.85, 0), control1: p(0.3, 0.75), control2: p(0.3, 0.25))
        path.closeSubpath()
        return path
    }
}

struct MasjidPicture: View {
    var fill: Color
    var moon: Color?
    var body: some View {
        GeometryReader { g in
            let h = g.size.height
            Masjid().fill(fill)
            if let moon {
                Crescent().fill(moon).frame(width: h * 0.1, height: h * 0.14).position(x: g.size.width / 2, y: h * 0.12)
            }
        }
        .accessibilityHidden(true)
    }
}
