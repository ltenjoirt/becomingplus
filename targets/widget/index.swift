import WidgetKit
import SwiftUI

// ─────────────────────────────────────────────────────────────────────────────
// Becoming+ — today's Foundation on the Lock Screen.
//
// A reminder, not a task list. The IDENTITY leads — the quality the user chose
// to practice today is what they are carrying all day — with the truth beneath
// it as the reason why.
//
// Deliberately absent — Scripture text, the LIVE action, reflection answers,
// streaks, progress. A lock screen is visible to anyone who picks up the phone,
// and four sections at glance size is a summary nobody reads.
//
// ── Where the data comes from ────────────────────────────────────────────────
//
// The app writes one small JSON snapshot into the shared App Group whenever
// today's Foundation is saved (see lib/widgetBridge.ts). This target NEVER
// derives content of its own: no verse selection, no truth generation, no
// clock-based rotation. It is a view of what the app already recorded.
//
// ── Staleness ────────────────────────────────────────────────────────────────
//
// The snapshot carries the local date it belongs to. If that is not today, the
// widget shows the empty prompt rather than yesterday's truth — the app clears
// it at rollover too, and this is the second guard for the case where the app
// has not been opened.
// ─────────────────────────────────────────────────────────────────────────────

// Named DayFoundation, not Foundation: the latter is the framework this file
// imports, and Xcode's generated asset symbols resolve `Foundation.Bundle`
// against whatever that name binds to.
private let appGroup = "group.com.andrewmckenzie.becomingplus"
private let storageKey = "todaysFoundation"

struct DayFoundation: Codable {
    var date: String
    var identity: String
    var carryTruth: String
    var status: String

    static let empty = DayFoundation(date: "", identity: "", carryTruth: "", status: "empty")

    /// The snapshot only counts if it belongs to the local day being drawn.
    ///
    /// An identity alone is enough: BECOME is the first step, so a Foundation
    /// part-built still has the thing this widget is mostly for.
    func forToday(_ todayKey: String) -> DayFoundation {
        (date == todayKey && !identity.isEmpty) ? self : .empty
    }
}

private func localDateKey(_ date: Date = Date()) -> String {
    let f = DateFormatter()
    f.calendar = Calendar.current
    f.locale = Locale(identifier: "en_US_POSIX")
    f.timeZone = TimeZone.current
    f.dateFormat = "yyyy-MM-dd"
    return f.string(from: date)
}

private func readFoundation() -> DayFoundation {
    guard
        let defaults = UserDefaults(suiteName: appGroup),
        let raw = defaults.string(forKey: storageKey),
        let data = raw.data(using: .utf8),
        let decoded = try? JSONDecoder().decode(DayFoundation.self, from: data)
    else { return .empty }
    return decoded.forToday(localDateKey())
}

struct Entry: TimelineEntry {
    let date: Date
    let foundation: DayFoundation
}

struct Provider: TimelineProvider {
    func placeholder(in context: Context) -> Entry {
        Entry(date: Date(), foundation: DayFoundation(
            date: localDateKey(), identity: "Patient",
            carryTruth: "Slow progress is still progress.", status: "building"))
    }

    func getSnapshot(in context: Context, completion: @escaping (Entry) -> Void) {
        completion(Entry(date: Date(), foundation: readFoundation()))
    }

    /// One entry now, and a refresh at the next local midnight — which is the
    /// only moment the content can go stale without the app telling us.
    func getTimeline(in context: Context, completion: @escaping (Timeline<Entry>) -> Void) {
        let now = Date()
        let entry = Entry(date: now, foundation: readFoundation())
        let midnight = Calendar.current.nextDate(
            after: now, matching: DateComponents(hour: 0, minute: 0),
            matchingPolicy: .nextTime) ?? now.addingTimeInterval(3600)
        completion(Timeline(entries: [entry], policy: .after(midnight)))
    }
}

struct FoundationWidgetView: View {
    @Environment(\.widgetFamily) var family
    let entry: Entry

    /// No identity means no Foundation yet — BECOME is the first step.
    private var hasFoundation: Bool { !entry.foundation.identity.isEmpty }

    /// With a Foundation, the day's own screen. Without one, the step that
    /// starts it — the widget asked the question, so it opens where it is
    /// answered. Both are existing routes.
    private var destination: URL? {
        URL(string: hasFoundation
            ? "beforeplus://today"
            : "beforeplus://today?step=become")
    }

    var body: some View {
        // Spacing is 0 and every gap is set explicitly below. An
        // accessoryRectangular slot is roughly 72pt tall and has to hold four
        // lines of text — the default stack spacing alone was enough to push
        // the second line of the thought out of the frame, which is what the
        // trailing "…" was.
        VStack(alignment: .leading, spacing: 0) {
            Text("BECOMING+")
                .font(.system(size: 8.5, weight: .semibold))
                .kerning(0.6)
                .widgetAccentable()

            if hasFoundation {
                Text("YOU'RE BECOMING")
                    .font(.system(size: 8.5, weight: .semibold))
                    .kerning(0.5)
                    .widgetAccentable()
                    .padding(.top, 1)

                // The strongest line on the widget: what they are practising.
                // It scales down rather than truncating, so even the longest
                // identity the app offers stays whole on one line.
                Text(entry.foundation.identity)
                    .font(.system(size: 16, weight: .bold))
                    .lineLimit(1)
                    .minimumScaleFactor(0.7)
                    .padding(.top, 1)

                // Two lines, tight, and allowed to shrink slightly before it
                // gives up any words. `fixedSize` vertically stops the stack
                // squeezing it back to one line when the slot is short.
                if !entry.foundation.carryTruth.isEmpty && family != .accessoryInline {
                    Text(entry.foundation.carryTruth)
                        .font(.system(size: 10.5, weight: .regular))
                        .lineSpacing(0)
                        .lineLimit(2)
                        .minimumScaleFactor(0.75)
                        .fixedSize(horizontal: false, vertical: true)
                        .padding(.top, 2)
                }
            } else {
                Text("Who do you need to become today?")
                    .font(.system(size: 13, weight: .semibold))
                    .lineSpacing(0)
                    .lineLimit(2)
                    .minimumScaleFactor(0.8)
                    .fixedSize(horizontal: false, vertical: true)
                    .padding(.top, 2)
                Text("Tap to build today's Foundation.")
                    .font(.system(size: 10, weight: .regular))
                    .lineLimit(1)
                    .minimumScaleFactor(0.8)
                    .padding(.top, 2)
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .privacySensitive()
        .widgetBackgroundCompat()
        .widgetURL(destination)
    }
}

private extension View {
    /// iOS 17 requires a widget to declare its own background; iOS 16 has no
    /// such modifier at all. Guarded rather than raising the widget's minimum,
    /// so devices on 16.x — which the app itself supports — still get it.
    @ViewBuilder
    func widgetBackgroundCompat() -> some View {
        if #available(iOS 17.0, *) {
            self.containerBackground(.clear, for: .widget)
        } else {
            self
        }
    }
}

@main
struct BecomingFoundationWidget: Widget {
    let kind = "BecomingFoundationWidget"

    var body: some WidgetConfiguration {
        StaticConfiguration(kind: kind, provider: Provider()) { entry in
            FoundationWidgetView(entry: entry)
        }
        .configurationDisplayName("Today's Foundation")
        .description("The truth you're carrying today.")
        .supportedFamilies([.accessoryRectangular, .accessoryInline])
    }
}
