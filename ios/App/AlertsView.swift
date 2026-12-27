import SwiftUI
import UniformTypeIdentifiers

struct AlertsView: View {
    @Environment(AppModel.self) private var model
    @State private var picking = false
    @State private var note: String?
    @State private var busy = false
    private let p = Palette.sky(.day)

    var body: some View {
        let alerts = model.state.alerts
        Screen(title: "Choose the alerts", palette: p) {
            stepper(alerts.lead)
            VStack(spacing: 0) {
                ForEach(Prayer.allCases) { prayer in
                    row(prayer.name, alerts.mode(prayer) == .off ? "No alert" : alertTime(prayer)) {
                        Choice(options: [("Loud", AlertMode.loud), ("Quiet", .quiet), ("Off", .off)], picked: alerts.mode(prayer), group: "\(prayer.name) alert") { mode in
                            model.change { $0.alerts.modes[prayer] = mode }
                        }
                    }
                }
                row("Loud sound", soundNote) {
                    Choice(options: [("Tone", LoudSound.tone), ("Adhan", .adhan)], picked: alerts.sound, group: "Loud sound") { sound in
                        model.change { $0.alerts.sound = sound }
                        if sound == .adhan, model.state.adhanFile == nil { picking = true }
                    }
                }
                row("Fajr backup tone", backupNote) {
                    Toggle("Fajr backup tone", isOn: Binding(get: { alerts.fajrBackup && alerts.mode(.fajr) == .loud }, set: { on in model.change { $0.alerts.fajrBackup = on } }))
                        .labelsHidden().tint(p.ink).disabled(alerts.mode(.fajr) != .loud)
                }
            }
            if alerts.sound == .adhan {
                Button { picking = true } label: { Label(model.state.adhanFile == nil ? "Choose an adhan recording" : "Change the adhan recording", systemImage: "waveform") }
                    .buttonStyle(LineButton(ink: p.ink, line: p.line))
            }
            Text(note ?? "Loud alerts ring even on silent.").font(.words(16)).foregroundStyle(p.soft)
            ForEach(model.problems, id: \.self) { problem in
                VStack(alignment: .leading, spacing: 8) {
                    Text(problem).font(.words(16, .medium))
                    Button("Open Settings") { UIApplication.shared.open(URL(string: UIApplication.openSettingsURLString)!) }.font(.words(16, .semibold)).underline()
                }
                .padding(16).frame(maxWidth: .infinity, alignment: .leading).background(p.card, in: RoundedRectangle(cornerRadius: 20))
            }
        } bottom: {
            Button {
                busy = true
                Task {
                    if await model.turnOnAlerts() { model.path = [] }
                    busy = false
                }
            } label: { Label(model.state.alertsOn ? "Save my alerts" : "Turn on my alerts", systemImage: "bell") }
                .buttonStyle(MainButton(fill: p.button, ink: p.onButton)).disabled(busy)
        }
        .fileImporter(isPresented: $picking, allowedContentTypes: [.audio]) { result in
            guard case let .success(url) = result else { return }
            Task {
                do {
                    let file = try await AdhanRecording.save(url)
                    model.change { $0.adhanFile = file; $0.alerts.sound = .adhan }
                    note = "Your recording is ready. The first 29 seconds will play."
                } catch { note = "That file couldn’t be used. Try an MP3, M4A or WAV recording." }
            }
        }
        // Leaving with the back button keeps what was chosen, so the alarms follow it too.
        .onDisappear { Task { await model.sync() } }
    }

    private var soundNote: String {
        guard model.state.alerts.sound == .adhan else { return "Your phone’s alarm tone" }
        return model.state.adhanFile == nil ? "Tone, until you add one" : "Plays once, 29 seconds"
    }
    private var backupNote: String {
        let alerts = model.state.alerts
        guard alerts.mode(.fajr) == .loud else { return "Only when Fajr is loud" }
        guard alerts.fajrBackup else { return "Off" }
        let fajr = Schedule.slots(on: Date(), model.state)[0].main
        return "At \(Clock.text(fajr.addingTimeInterval(Double((AlertPlan.backupMinutes - alerts.lead) * 60)))), unless you stop it"
    }
    private func alertTime(_ prayer: Prayer) -> String {
        guard let slot = Schedule.slots(on: Date(), model.state).first(where: { $0.prayer == prayer }) else { return "" }
        return Clock.text(slot.main.addingTimeInterval(Double(-model.state.alerts.lead * 60)))
    }

    private func stepper(_ lead: Int) -> some View {
        HStack {
            step("minus", "Fewer minutes") { model.change { $0.alerts.lead = max(0, $0.alerts.lead - 5) } }.disabled(lead == 0).opacity(lead == 0 ? 0.4 : 1)
            Spacer()
            VStack(spacing: 0) {
                Text(lead == 0 ? "On time" : "\(lead) minutes").font(.display(30)).contentTransition(.numericText())
                Text(model.state.board == nil ? (lead == 0 ? "at the adhan" : "before the adhan") : (lead == 0 ? "at iqama" : "before iqama")).font(.words(15, .regular, .subheadline))
            }
            .accessibilityElement(children: .combine)
            Spacer()
            step("plus", "More minutes") { model.change { $0.alerts.lead = min(30, $0.alerts.lead + 5) } }.disabled(lead == 30).opacity(lead == 30 ? 0.4 : 1)
        }
        .padding(14).background(p.card, in: RoundedRectangle(cornerRadius: 24))
        .animation(.easeOut(duration: 0.2), value: lead)
    }
    private func step(_ icon: String, _ label: String, _ act: @escaping () -> Void) -> some View {
        Button(action: act) { Image(systemName: icon).font(.system(size: 20, weight: .medium)).frame(width: 52, height: 52).background(p.ground, in: Circle()) }.accessibilityLabel(label)
    }
    private func row<Trailing: View>(_ name: String, _ note: String, @ViewBuilder trailing: () -> Trailing) -> some View {
        HStack(spacing: 8) {
            VStack(alignment: .leading, spacing: 1) {
                Text(name).font(.display(22, .title3)).lineLimit(1).minimumScaleFactor(0.7)
                Text(note).font(.words(15, .regular, .subheadline)).foregroundStyle(p.soft)
            }
            Spacer(minLength: 4)
            trailing()
        }
        .frame(minHeight: 66)
    }
}

/// A row of options with one picked.
struct Choice<Value: Hashable>: View {
    var options: [(String, Value)]
    var picked: Value
    var group: String
    var pick: (Value) -> Void
    private let p = Palette.sky(.day)

    var body: some View {
        HStack(spacing: 4) {
            ForEach(options, id: \.1) { name, value in
                let on = value == picked
                Button { withAnimation(.easeOut(duration: 0.2)) { pick(value) } } label: {
                    Text(name).font(.words(16, on ? .semibold : .medium)).fixedSize().padding(.horizontal, 13).frame(minWidth: 52, minHeight: 44)
                        .foregroundStyle(on ? .white : p.ink)
                        .background(on ? (name == "Quiet" ? p.ink : name == "Off" ? Color(0x6A705C) : Palette.loud) : .clear, in: Capsule())
                }
                .buttonStyle(.plain).accessibilityLabel("\(group), \(name)").accessibilityAddTraits(on ? .isSelected : [])
            }
        }
        .padding(4).background(p.card, in: Capsule())
    }
}
