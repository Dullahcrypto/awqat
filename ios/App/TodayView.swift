import SwiftUI

struct TodayView: View {
    @Environment(AppModel.self) private var model
    @State private var picking: Picking?

    enum Picking: Identifiable { case look; var id: Self { self } }

    var body: some View {
        TimelineView(.everyMinute) { timeline in
            page(timeline.date.addingTimeInterval(shift))
        }
        .toolbar(.hidden, for: .navigationBar)
        .sheet(item: $picking) { _ in LookSheet() }
    }

    private var shift: TimeInterval {
        #if DEBUG
        Demo.shift
        #else
        0
        #endif
    }

    private func page(_ now: Date) -> some View {
        let p = Palette.current(model.state, at: now)
        let slots = Schedule.slots(on: now, model.state), next = Schedule.next(after: now, model.state)
        return ScrollView {
            VStack(alignment: .leading, spacing: 0) {
                HStack(alignment: .top) {
                    VStack(alignment: .leading, spacing: 0) {
                        Text(now.formatted(.dateTime.weekday(.wide).day().month(.wide))).font(.words(16, .semibold))
                        Text("\(Clock.hijri(now)), \(model.state.place.name)").font(.words(15, .regular, .subheadline))
                    }
                    Spacer()
                    Button { picking = .look } label: { Image(systemName: "paintpalette").font(.system(size: 18)).frame(width: 44, height: 44).overlay(Circle().stroke(p.line, lineWidth: 1.5)) }
                        .accessibilityLabel("Change the look")
                }
                .padding(.horizontal, 24)
                SkyArc(now: now, state: model.state, palette: p).frame(height: 186).padding(.horizontal, 25).padding(.top, 14)
                VStack(alignment: .leading, spacing: 0) {
                    HStack(alignment: .lastTextBaseline) {
                        Text(next.name).font(.display(40, .largeTitle)).lineLimit(1).minimumScaleFactor(0.6)
                        Spacer()
                        Text(Clock.left(now, to: next.main)).font(.words(17, .semibold))
                    }
                    Text(Clock.short(next.main)).font(.display(84, .largeTitle)).lineLimit(1).minimumScaleFactor(0.5).contentTransition(.numericText())
                    Text("\(next.label). \(alertNote(next))").font(.words(16))
                }
                .padding(.horizontal, 24).padding(.top, 14)
                .accessibilityElement(children: .combine)
                strip(slots, next, now, p).padding(.horizontal, 14).padding(.top, 20)
                ForEach(model.problems, id: \.self) { problem in
                    Button { model.path.append(.alerts) } label: {
                        Text(problem).font(.words(16, .medium)).multilineTextAlignment(.leading).frame(maxWidth: .infinity, alignment: .leading).padding(16).background(p.card, in: RoundedRectangle(cornerRadius: 20))
                    }
                    .padding(.horizontal, 18).padding(.top, 14)
                }
                HStack(alignment: .top) {
                    ForEach([(WebPage.hadith, "text.quote"), (.sirah, "map"), (.duas, "hands.sparkles"), (.tasbih, "circle.hexagonpath"), (.names, "star")], id: \.0) { page, icon in
                        Button { model.path.append(.web(page)) } label: {
                            VStack(spacing: 6) {
                                Image(systemName: icon).font(.system(size: 21)).frame(width: 52, height: 52).background(p.card, in: RoundedRectangle(cornerRadius: 18))
                                Text(page.title).font(.words(14, .medium, .footnote)).lineLimit(1).minimumScaleFactor(0.8)
                            }
                            .frame(maxWidth: .infinity)
                        }
                    }
                }
                .padding(.horizontal, 14).padding(.top, 24)
            }
            .buttonStyle(.plain)
            .frame(maxWidth: 520).frame(maxWidth: .infinity)
            .padding(.top, 10).padding(.bottom, 20)
        }
        .scrollBounceBehavior(.basedOnSize)
        .safeAreaInset(edge: .bottom) { bar(p) }
        .background(p.ground.ignoresSafeArea())
        .foregroundStyle(p.ink)
        .animation(.easeInOut(duration: 0.9), value: p)
        .preferredColorScheme(p.isDark ? .dark : .light)
    }

    private func alertNote(_ slot: Slot) -> String {
        guard model.state.alertsOn else { return "Alerts are off." }
        let at = Clock.text(slot.main.addingTimeInterval(Double(-model.state.alerts.lead * 60)))
        switch model.state.alerts.mode(slot.prayer) {
        case .loud: return "Loud alarm at \(at)."
        case .quiet: return "Quiet reminder at \(at)."
        case .off: return "No alert for this one."
        }
    }

    private func strip(_ slots: [Slot], _ next: Slot, _ now: Date, _ p: Palette) -> some View {
        Button { model.path.append(.alerts) } label: {
            HStack(spacing: 2) {
                ForEach(slots) { slot in
                    let on = slot.main == next.main
                    let mode = model.state.alertsOn ? model.state.alerts.mode(slot.prayer) : .off
                    VStack(spacing: 3) {
                        Text(slot.name).font(.words(14, .medium, .footnote)).lineLimit(1).minimumScaleFactor(0.7)
                        Text(Clock.short(slot.main)).font(.display(19, .headline)).lineLimit(1).minimumScaleFactor(0.7)
                        Image(systemName: mode == .loud ? "bell.and.waves.left.and.right" : mode == .quiet ? "bell" : "bell.slash").font(.system(size: 14))
                    }
                    .foregroundStyle(on ? p.onButton : p.ink)
                    .padding(.vertical, 10).padding(.horizontal, 3).frame(maxWidth: .infinity)
                    .background(on ? p.button : .clear, in: RoundedRectangle(cornerRadius: 18))
                    .accessibilityElement(children: .ignore)
                    .accessibilityLabel("\(slot.name) \(Clock.text(slot.main)), alert \(mode.rawValue)")
                }
            }
            .contentShape(Rectangle())
        }
        .accessibilityHint("Opens the alerts")
    }

    private func bar(_ p: Palette) -> some View {
        let fill = p.isDark ? Color(0xF4EEDF) : p.ink, ink = p.isDark ? Color(0x1E2233) : p.ground
        func item(_ title: String, _ go: @escaping () -> Void) -> some View {
            Button(action: go) { Text(title).lineLimit(1).fixedSize().frame(maxWidth: .infinity, minHeight: 48).contentShape(Rectangle()) }
        }
        return HStack(spacing: 0) {
            item("Qur’an") { model.path.append(.web(.quran)) }
            item("Qibla") { model.path.append(.web(.qibla)) }
            Button { model.path.append(.snap) } label: {
                Label("Snap", systemImage: "camera").font(.words(16, .semibold)).lineLimit(1).fixedSize().padding(.horizontal, 18).frame(minHeight: 48)
                    .foregroundStyle(p.isDark ? Palette.glow : Color(0x24301F)).background(p.isDark ? Color(0x1E2233) : Palette.glow, in: Capsule())
            }
            .accessibilityLabel("Snap prayer time")
            item("Alerts") { model.path.append(.alerts) }
            item("More") { model.path.append(.more) }
        }
        .font(.words(15, .medium)).foregroundStyle(ink).buttonStyle(.plain)
        .padding(.horizontal, 9).frame(height: 66).background(fill, in: Capsule())
        .dynamicTypeSize(...DynamicTypeSize.xLarge)
        .frame(maxWidth: 480).padding(.horizontal, 18).padding(.bottom, 4)
    }
}

/// The sun's path from sunrise to sunset. After sunset the moon takes it.
struct SkyArc: View {
    @Environment(\.accessibilityReduceMotion) private var still
    @State private var pulse = false
    var now: Date
    var state: AppState
    var palette: Palette

    var body: some View {
        let sun = SunTimes(on: now, at: state.place)
        let c = Calendar.current.dateComponents([.hour, .minute], from: now)
        let m = Double(c.hour! * 60 + c.minute!), rise = Double(sun.sunrise), set = Double(sun.maghrib)
        let day = m >= rise && m < set
        let part = day ? (m - rise) / (set - rise) : (m >= set ? m - set : m + 1440 - set) / (1440 - set + rise)
        GeometryReader { g in
            let r = min(g.size.width / 2 - 20, g.size.height - 30), base = CGPoint(x: g.size.width / 2, y: g.size.height - 6)
            let angle = Double.pi * (1 - part), at = CGPoint(x: base.x + r * cos(angle), y: base.y - r * sin(angle))
            MasjidPicture(fill: palette.masjid, moon: nil).frame(width: r, height: r * 0.64).position(x: base.x, y: base.y - r * 0.32)
            Path { $0.addArc(center: base, radius: r, startAngle: .degrees(180), endAngle: .degrees(0), clockwise: false) }
                .stroke(palette.soft, style: StrokeStyle(lineWidth: 1.5, lineCap: .round, dash: [2, 6]))
            Path { $0.move(to: CGPoint(x: 0, y: base.y)); $0.addLine(to: CGPoint(x: g.size.width, y: base.y)) }.stroke(palette.soft.opacity(0.5))
            if day {
                Circle().fill(palette.isDark || state.look == .sky && part > 0.6 ? Palette.glow : Palette.sun).frame(width: 34)
                    .background(Circle().fill(Palette.glow.opacity(pulse ? 0 : 0.7)).scaleEffect(pulse ? 2 : 1))
                    .position(at)
            } else {
                Crescent().fill(palette.isDark ? Palette.glow : palette.ink).frame(width: 24, height: 34).position(at)
            }
        }
        .accessibilityHidden(true)
        .onAppear { if !still { withAnimation(.easeOut(duration: 3).repeatForever(autoreverses: false)) { pulse = true } } }
    }
}

struct LookSheet: View {
    @Environment(AppModel.self) private var model
    @Environment(\.dismiss) private var dismiss

    var body: some View {
        let p = Palette.current(model.state, at: Date())
        ScrollView {
            VStack(alignment: .leading, spacing: 8) {
                Text("Choose a look").font(.display(28)).padding(.bottom, 6)
                ForEach(Look.allCases, id: \.self) { look in
                    Button { model.change { $0.look = look } } label: {
                        HStack(spacing: 14) {
                            HStack(spacing: -10) { ForEach(Array(colors(look).enumerated()), id: \.offset) { _, c in Circle().fill(c).frame(width: 30).overlay(Circle().stroke(p.ink.opacity(0.4))) } }.frame(width: 72, alignment: .leading)
                            VStack(alignment: .leading, spacing: 0) {
                                Text(look.name).font(.words(17, .semibold))
                                Text(note(look)).font(.words(15, .regular, .subheadline)).foregroundStyle(p.soft)
                            }
                            Spacer()
                            if model.state.look == look { Image(systemName: "checkmark").font(.system(size: 17, weight: .semibold)) }
                        }
                        .frame(minHeight: 60).contentShape(Rectangle())
                    }
                    .buttonStyle(.plain).accessibilityAddTraits(model.state.look == look ? .isSelected : [])
                }
                Button("Done") { dismiss() }.buttonStyle(MainButton(fill: p.button, ink: p.onButton)).padding(.top, 8)
            }
            .padding(22)
        }
        .foregroundStyle(p.ink).presentationBackground(p.ground).presentationDetents([.height(500), .large])
        .preferredColorScheme(p.isDark ? .dark : .light)
    }
    private func colors(_ look: Look) -> [Color] {
        switch look {
        case .sky: [Palette.sky(.fajr).ground, Palette.sky(.day).ground, Palette.sky(.maghrib).ground]
        case .clay: [Palette.clay.ground, Palette.clay.button]
        case .ink: [Palette.ink.ground, Palette.ink.button]
        case .paper: [Palette.paper.ground, Palette.paper.button]
        case .auto: [Palette.paper.ground, Palette.clay.button, Palette.ink.ground]
        }
    }
    private func note(_ look: Look) -> String {
        switch look {
        case .sky: "The color follows the prayer"
        case .clay: "Warm sand and red clay"
        case .ink: "Dark blue and brass"
        case .paper: "Plain, with green"
        case .auto: "Changes look through the day"
        }
    }
}
