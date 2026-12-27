import AlarmKit

/// What an alarm carries to the widgets. The alarm code itself is only in the app, so its buttons always reach the app.
struct AwqatAlarm: AlarmMetadata {
    var prayer: String
}
