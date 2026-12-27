import SwiftUI

/// What each widget shows. The app draws these too, to check them.
enum Face { case small, medium, large, lockWide, lockRound, lockLine }

struct WidgetFace: View {
    var face: Face
    var state: AppState
    var now: Date

    var body: some View {
        let next = Schedule.next(after: now, state), slots = Schedule.slots(on: now, state), p = Palette.current(state, at: now)
        switch face {
        case .small: small(next, p)
        case .medium: medium(next, slots, p)
        case .large: large(next, slots, p)
        case .lockWide:
            HStack(spacing: 8) {
                VStack(alignment: .leading, spacing: 0) {
                    Text(next.name).font(.system(size: 16, weight: .semibold))
                    Text("\(next.label) \(Clock.text(next.main))").font(.system(size: 14))
                    countdown(next).font(.system(size: 14))
                }
                Spacer(minLength: 0)
                Masjid().frame(width: 40, height: 32)
            }
        case .lockRound:
            VStack(spacing: 0) {
                Text(next.name).font(.system(size: 12, weight: .medium)).minimumScaleFactor(0.6)
                Text(Clock.short(next.main)).font(.system(size: 17, weight: .semibold)).minimumScaleFactor(0.6)
            }.lineLimit(1)
        case .lockLine: Text("\(next.name) \(Clock.short(next.main))")
        }
    }

    private func countdown(_ next: Slot) -> some View {
        Text(timerInterval: min(now, next.main)...next.main, countsDown: true).monospacedDigit()
    }

    private func small(_ next: Slot, _ p: Palette) -> some View {
        ZStack(alignment: .bottomTrailing) {
            MasjidPicture(fill: p.masjid).frame(width: 92, height: 76)
            VStack(alignment: .leading, spacing: 0) {
                Text(next.name).font(.display(27)).lineLimit(1).minimumScaleFactor(0.6)
                Text(Clock.text(next.main)).font(.words(17, .semibold))
                Spacer(minLength: 0)
                countdown(next).font(.words(15, .medium)).frame(maxWidth: 70, alignment: .leading).padding(.bottom, 14)
            }
            .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading).padding([.top, .leading], 16)
        }
        .foregroundStyle(p.ink)
    }

    private func medium(_ next: Slot, _ slots: [Slot], _ p: Palette) -> some View {
        VStack(alignment: .leading, spacing: 0) {
            HStack(alignment: .top) {
                VStack(alignment: .leading, spacing: 0) {
                    Text(next.name).font(.display(30)).lineLimit(1).minimumScaleFactor(0.6)
                    HStack(spacing: 6) { Text("\(next.label) \(Clock.text(next.main))").font(.words(15, .semibold)); countdown(next).font(.words(15)) }
                }
                Spacer()
                MasjidPicture(fill: p.masjid, moon: p.isDark ? Palette.glow : nil).frame(width: 84, height: 64)
            }
            Spacer(minLength: 4)
            strip(next, slots, p)
        }
        .padding(16).foregroundStyle(p.ink)
    }

    private func large(_ next: Slot, _ slots: [Slot], _ p: Palette) -> some View {
        ZStack(alignment: .bottom) {
            VStack(spacing: 0) {
                HStack { Spacer(); MasjidPicture(fill: p.masjid, moon: p.isDark ? Palette.glow : nil).frame(width: 210, height: 190) }
                p.masjid.frame(height: 88)
            }
            VStack(alignment: .leading, spacing: 0) {
                Text(Clock.hijri(now)).font(.words(15))
                Text(next.name).font(.display(44)).lineLimit(1).minimumScaleFactor(0.6)
                Text("\(next.label) \(Clock.text(next.main))").font(.words(17, .semibold))
                countdown(next).font(.words(17))
                Spacer()
                strip(next, slots, p)
            }
            .padding(18).frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
        }
        .foregroundStyle(p.ink)
    }

    private func strip(_ next: Slot, _ slots: [Slot], _ p: Palette) -> some View {
        HStack(spacing: 2) {
            ForEach(slots) { slot in
                let on = slot.main == next.main
                VStack(spacing: 2) {
                    Text(slot.name).font(.words(13, .medium)).minimumScaleFactor(0.7)
                    Text(Clock.short(slot.main)).font(.words(16, .semibold)).minimumScaleFactor(0.7)
                }
                .lineLimit(1).padding(.vertical, 8).padding(.horizontal, 3).frame(maxWidth: .infinity)
                .foregroundStyle(on ? p.onButton : p.ink).background(on ? p.button : .clear, in: RoundedRectangle(cornerRadius: 14))
            }
        }
    }
}
