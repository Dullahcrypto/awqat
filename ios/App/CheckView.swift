import SwiftUI

private struct Editing: Identifiable {
    var key: String
    var name: String
    var minutes: Int
    var id: String { key }
}

/// Every time from the photo, each one a tap away from being fixed.
struct CheckView: View {
    @Environment(AppModel.self) private var model
    @State var board: Board
    @State private var editing: Editing?
    private let p = Palette.sky(.day)

    var body: some View {
        let sun = SunTimes(on: Date(), at: model.state.place)
        let missing = Prayer.allCases.filter { board.iqama[$0] == nil }
        Screen(title: "Check the times", palette: p) {
            Text(board.iqama.isEmpty ? "Tap each prayer and put in the iqama time from the board." :
                    missing.isEmpty ? "These are the iqama times from your photo. Tap one to fix it." :
                    "I couldn’t read \(missing.map(\.name).formatted(.list(type: .and))). Tap to add what’s missing, and check the rest.")
                .font(.words(17)).foregroundStyle(p.soft)
            VStack(spacing: 0) {
                ForEach(Prayer.allCases) { prayer in
                    row(prayer.name, "Adhan about \(Clock.text(sun[prayer]))", board.iqama[prayer], prayer.rawValue, fallback: sun[prayer] + 10)
                }
                row("Jumu’ah", board.jumuah == nil ? "Fridays use the Dhuhr time" : "Fridays only", board.jumuah, "jumuah", fallback: 13 * 60 + 15)
            }
        } bottom: {
            Button("Save these times") {
                model.save(board)
                model.path = model.state.setUp ? [] : [.alerts]
            }
            .buttonStyle(MainButton(fill: p.button, ink: p.onButton)).disabled(board.iqama.isEmpty).opacity(board.iqama.isEmpty ? 0.45 : 1)
        }
        .sheet(item: $editing) { item in
            TimeSheet(name: item.name, minutes: item.minutes, canRemove: item.key == "jumuah" && board.jumuah != nil) { new in
                if let prayer = Prayer(rawValue: item.key) { board.iqama[prayer] = new } else { board.jumuah = new }
            }
        }
    }

    private func row(_ name: String, _ note: String, _ minutes: Int?, _ key: String, fallback: Int) -> some View {
        Button { editing = Editing(key: key, name: name, minutes: minutes ?? fallback) } label: {
            HStack {
                VStack(alignment: .leading, spacing: 1) {
                    Text(name).font(.display(22, .title3))
                    Text(note).font(.words(15, .regular, .subheadline)).foregroundStyle(p.soft)
                }
                Spacer()
                Text(minutes.map { Clock.text($0) } ?? "Add time").font(.words(18, .semibold)).frame(minWidth: 116, minHeight: 48)
                    .background(minutes == nil ? .clear : p.card, in: RoundedRectangle(cornerRadius: 14))
                    .overlay(RoundedRectangle(cornerRadius: 14).stroke(minutes == nil ? p.soft : .clear, lineWidth: 1.5))
            }
            .frame(minHeight: 70).contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("\(name), \(minutes.map { Clock.text($0) } ?? "no time yet"). \(note)")
        .accessibilityHint("Changes the time").accessibilityAddTraits(.isButton)
    }
}

struct TimeSheet: View {
    @Environment(\.dismiss) private var dismiss
    var name: String
    var canRemove = false
    var done: (Int?) -> Void
    @State private var date: Date
    private let p = Palette.sky(.day)

    init(name: String, minutes: Int, canRemove: Bool = false, done: @escaping (Int?) -> Void) {
        self.name = name
        self.canRemove = canRemove
        self.done = done
        _date = State(initialValue: Schedule.at(minutes, on: Date(), .current))
    }

    var body: some View {
        VStack(spacing: 12) {
            Text("\(name) iqama").font(.display(26)).padding(.top, 24)
            DatePicker("\(name) iqama", selection: $date, displayedComponents: .hourAndMinute).datePickerStyle(.wheel).labelsHidden()
            Button("Use this time") {
                let c = Calendar.current.dateComponents([.hour, .minute], from: date)
                done(c.hour! * 60 + c.minute!)
                dismiss()
            }
            .buttonStyle(MainButton(fill: p.button, ink: p.onButton))
            if canRemove {
                Button("Remove this time") { done(nil); dismiss() }.buttonStyle(LineButton(ink: p.ink, line: p.line))
            }
        }
        .padding(.horizontal, 22).padding(.bottom, 12)
        .foregroundStyle(p.ink)
        .presentationDetents([.height(canRemove ? 440 : 380)])
        .presentationBackground(p.ground)
        .preferredColorScheme(.light)
    }
}

/// After a second photo: only what is different, with the old time beside the new one.
struct ChangedView: View {
    @Environment(AppModel.self) private var model
    var board: Board
    private let p = Palette.sky(.day)

    var body: some View {
        let old = model.state.board ?? Board()
        let changed = old.changes(to: board)
        let jumuah = board.jumuah != nil && board.jumuah != old.jumuah
        let same = Prayer.allCases.filter { !changed.contains($0) }
        let count = changed.count + (jumuah ? 1 : 0)
        Screen(title: count == 0 ? "Nothing changed" : "The board changed", palette: p) {
            if let photo = model.photo {
                Image(uiImage: photo).resizable().scaledToFill().frame(maxWidth: .infinity).frame(height: 230)
                    .clipShape(RoundedRectangle(cornerRadius: 28)).accessibilityLabel("Your photo of the board")
            }
            Text(count == 0 ? "Your new photo has the times you already use." :
                    count == 1 ? "One iqama time is different in your new photo." : "\(count) iqama times are different in your new photo.").font(.words(18))
            ForEach(changed) { prayer in card(prayer.name, old.iqama[prayer], board.iqama[prayer]!) }
            if jumuah { card("Jumu’ah", old.jumuah, board.jumuah!) }
            if count > 0, !same.isEmpty {
                Text("\(same.map(\.name).formatted(.list(type: .and))) \(same.count == 1 ? "stays" : "stay") the same.").font(.words(16)).foregroundStyle(p.soft)
            }
        } bottom: {
            if count > 0 {
                Button("Update times and alerts") { model.save(merged(old)); model.path = [] }.buttonStyle(MainButton(fill: p.button, ink: p.onButton))
                HStack(spacing: 10) {
                    Button("Fix a time") { model.path.append(.check(merged(old))) }.buttonStyle(LineButton(ink: p.ink, line: p.line))
                    Button("Keep the old") { model.path = [] }.buttonStyle(LineButton(ink: p.ink, line: p.line))
                }
            } else {
                Button("Done") { model.path = [] }.buttonStyle(MainButton(fill: p.button, ink: p.onButton))
            }
        }
    }

    /// A time the photo didn't show keeps its old value.
    private func merged(_ old: Board) -> Board {
        var b = old
        for (prayer, minutes) in board.iqama { b.iqama[prayer] = minutes }
        b.jumuah = board.jumuah ?? old.jumuah
        return b
    }

    private func card(_ name: String, _ old: Int?, _ new: Int) -> some View {
        HStack {
            VStack(alignment: .leading, spacing: 1) {
                Text(name).font(.display(24, .title3))
                Text("Alert moves to \(Clock.text(max(0, new - model.state.alerts.lead)))").font(.words(16))
            }
            Spacer()
            VStack(alignment: .trailing, spacing: 0) {
                if let old { Text(Clock.text(old)).font(.words(16)).strikethrough() }
                Text(Clock.text(new)).font(.display(24, .title3))
            }
        }
        .padding(.horizontal, 18).padding(.vertical, 16)
        .background(p.card, in: RoundedRectangle(cornerRadius: 24))
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("\(name) changes \(old.map { "from \(Clock.text($0)) " } ?? "")to \(Clock.text(new))")
    }
}
