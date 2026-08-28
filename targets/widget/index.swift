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
// derives content of its own: no verse selection, no truth generation, and no
// rotation it invented — the CARRY IT WITH YOU lines arrive already chosen, each
// stamped with the local hour the app wants it shown. It is a view of what the
// app already recorded.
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

/// One CARRY IT WITH YOU line, and the local hour it takes over at.
///
/// Both values are decided by the app. This target does not choose, rotate on a
/// clock of its own, or hold any content: it draws whichever line the schedule
/// it was handed has reached.
struct CarryPrompt: Codable {
    var hour: Int
    var text: String
}

struct DayFoundation: Codable {
    var date: String
    var identity: String
    var carryTruth: String
    /// Optional so a snapshot written by an older build still decodes.
    var carry: [CarryPrompt]?
    var status: String

    static let empty = DayFoundation(
        date: "", identity: "", carryTruth: "", carry: [], status: "empty")

    /// The snapshot only counts if it belongs to the local day being drawn.
    ///
    /// An identity alone is enough: BECOME is the first step, so a Foundation
    /// part-built still has the thing this widget is mostly for.
    func forToday(_ todayKey: String) -> DayFoundation {
        (date == todayKey && !identity.isEmpty) ? self : .empty
    }

    /// What to show under the identity at a given hour.
    ///
    /// Before the first prompt, the truth the user accepted this morning. After
    /// it, the last prompt whose hour has passed — so a phone picked up at 9pm
    /// shows the evening line rather than replaying breakfast.
    func line(atHour hour: Int) -> String {
        var body = carryTruth
        for prompt in carry ?? [] where prompt.hour <= hour { body = prompt.text }
        return body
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
    /// The line already resolved for this entry's hour, by DayFoundation.
    let body: String
}

private func entry(_ foundation: DayFoundation, at date: Date) -> Entry {
    let hour = Calendar.current.component(.hour, from: date)
    return Entry(date: date, foundation: foundation, body: foundation.line(atHour: hour))
}

struct Provider: TimelineProvider {
    func placeholder(in context: Context) -> Entry {
        entry(DayFoundation(
            date: localDateKey(), identity: "Patient",
            carryTruth: "Slow progress is still progress.",
            carry: [], status: "building"), at: Date())
    }

    func getSnapshot(in context: Context, completion: @escaping (Entry) -> Void) {
        completion(entry(readFoundation(), at: Date()))
    }

    /// One entry now, one at each remaining Carry hour, and a refresh at the
    /// next local midnight.
    ///
    /// The hours come from the app's snapshot, so the Lock Screen changes to the
    /// same lines the Carry feed is showing inside the app — one system, not
    /// two. Midnight is still the backstop, because it is the only moment the
    /// content can go stale without the app telling us.
    func getTimeline(in context: Context, completion: @escaping (Timeline<Entry>) -> Void) {
        let now = Date()
        let calendar = Calendar.current
        let foundation = readFoundation()

        var entries = [entry(foundation, at: now)]
        for prompt in foundation.carry ?? [] {
            guard
                let at = calendar.date(bySettingHour: prompt.hour, minute: 0, second: 0, of: now),
                at > now
            else { continue }
            entries.append(entry(foundation, at: at))
        }

        let midnight = calendar.nextDate(
            after: now, matching: DateComponents(hour: 0, minute: 0),
            matchingPolicy: .nextTime) ?? now.addingTimeInterval(3600)
        completion(Timeline(entries: entries, policy: .after(midnight)))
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
            ? "becomingplus://today"
            : "becomingplus://today?step=become")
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
                //
                // The morning's truth, then each Carry prompt as the day passes
                // — resolved by the app's schedule, never by this view.
                if !entry.body.isEmpty && family != .accessoryInline {
                    Text(entry.body)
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
