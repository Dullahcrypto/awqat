import ActivityKit
import AlarmKit
import SwiftUI
import WidgetKit

@main
struct AwqatWidgets: WidgetBundle {
    var body: some Widget {
        PrayerWidget()
        AlarmActivity()
    }
}

struct Moment: TimelineEntry {
    var date: Date
    var state: AppState
}

struct Timing: TimelineProvider {
    func placeholder(in context: Context) -> Moment { Moment(date: Date(), state: AppState()) }
    func getSnapshot(in context: Context, completion: @escaping (Moment) -> Void) { completion(Moment(date: Date(), state: Storage.load())) }

    /// One picture for each time the next prayer or the sky's color changes, for two days ahead.
    func getTimeline(in context: Context, completion: @escaping (Timeline<Moment>) -> Void) {
        let state = Storage.load(), now = Date(), calendar = Calendar.current
        var moments: Set<Date> = [now]
        for offset in 0...2 {
            let day = calendar.date(byAdding: .day, value: offset, to: now)!
            let sun = SunTimes(on: day, at: state.place)
            for slot in Schedule.slots(on: day, state) { moments.formUnion([slot.main, slot.adhan]) }
            moments.insert(Schedule.at(sun.sunrise, on: day, calendar))
            moments.insert(calendar.startOfDay(for: day))
        }
        let entries = moments.filter { $0 >= now }.sorted().map { Moment(date: $0, state: state) }
        completion(Timeline(entries: entries, policy: .atEnd))
    }
}

struct PrayerWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "prayer", provider: Timing()) { PrayerWidgetView(entry: $0) }
            .configurationDisplayName("Next prayer")
            .description("Which prayer is next, when, and how long you have.")
            .supportedFamilies([.systemSmall, .systemMedium, .systemLarge, .accessoryRectangular, .accessoryCircular, .accessoryInline])
            .contentMarginsDisabled()
    }
}

struct PrayerWidgetView: View {
    @Environment(\.widgetFamily) private var family
    var entry: Moment

    var body: some View {
        let face: Face = switch family {
        case .systemMedium: .medium
        case .systemLarge: .large
        case .accessoryRectangular: .lockWide
        case .accessoryCircular: .lockRound
        case .accessoryInline: .lockLine
        default: .small
        }
        WidgetFace(face: face, state: entry.state, now: entry.date)
            .containerBackground(for: .widget) { Palette.current(entry.state, at: entry.date).ground }
    }
}

/// Shown on the Lock Screen and in the Dynamic Island after "Ring again".
struct AlarmActivity: Widget {
    var body: some WidgetConfiguration {
        ActivityConfiguration(for: AlarmAttributes<AwqatAlarm>.self) { context in
            HStack {
                VStack(alignment: .leading) {
                    Text("\(context.attributes.metadata?.prayer ?? "Fajr") rings again").font(.words(17, .semibold))
                    Remaining(state: context.state).font(.words(28, .semibold))
                }
                Spacer()
                Masjid().fill(Palette.glow).frame(width: 56, height: 44)
            }
            .padding(18).foregroundStyle(Color(0xF4EEDF)).activityBackgroundTint(Color(0x2C3163))
        } dynamicIsland: { context in
            DynamicIsland {
                DynamicIslandExpandedRegion(.leading) { Text(context.attributes.metadata?.prayer ?? "Fajr").font(.words(17, .semibold)) }
                DynamicIslandExpandedRegion(.trailing) { Remaining(state: context.state).font(.words(17, .semibold)) }
            } compactLeading: {
                Masjid().fill(Palette.glow).frame(width: 22, height: 18)
            } compactTrailing: {
                Remaining(state: context.state).frame(maxWidth: 44)
            } minimal: {
                Masjid().fill(Palette.glow).frame(width: 20, height: 16)
            }
        }
    }
}

private struct Remaining: View {
    var state: AlarmPresentationState
    var body: some View {
        if case let .countdown(count) = state.mode {
            Text(timerInterval: Date()...max(Date(), count.fireDate), countsDown: true).monospacedDigit()
        }
    }
}
