import XCTest

/// Sets a real loud Fajr alarm a few minutes ahead, waits for it to ring, stops it, and checks what's left.
final class RingTests: XCTestCase {
    private let home = XCUIApplication(bundleIdentifier: "com.apple.springboard")

    func testFajrRingsAndStopCancelsTheBackup() throws {
        continueAfterFailure = false
        let app = XCUIApplication()
        app.launchArguments = ["-ring", "YES"]
        app.launch()
        if let wait = ProcessInfo.processInfo.environment["WAIT"].flatMap(UInt32.init) { sleep(wait) }
        app.buttons["Alerts"].firstMatch.tap()
        XCTAssertTrue(app.buttons["Turn on my alerts"].waitForExistence(timeout: 10))
        app.buttons["Turn on my alerts"].tap()
        for i in 1...2 {
            let allow = home.alerts.buttons.matching(NSPredicate(format: "label == 'Allow'")).firstMatch
            guard allow.waitForExistence(timeout: 15) else { shoot("ask\(i)"); print(home.debugDescription); return XCTFail("No permission question \(i)") }
            shoot("ask\(i)")
            allow.tap()
        }
        let probe = app.staticTexts["probe"]
        wait(for: [expectation(for: NSPredicate(format: "label BEGINSWITH 'alarms 11, backup today true, quiet 4'"), evaluatedWith: probe)], timeout: 30)
        shoot("set")
        XCUIDevice.shared.press(.home)

        let stop = home.buttons.matching(NSPredicate(format: "label CONTAINS 'Stop'")).firstMatch
        let rang = stop.waitForExistence(timeout: 240)
        shoot("ringing")
        guard rang else { print(home.debugDescription); return XCTFail("The alarm didn't ring") }
        stop.tap()
        sleep(3)
        app.activate()
        let gone = expectation(for: NSPredicate(format: "label BEGINSWITH 'alarms 10, backup today false, quiet 4'"), evaluatedWith: probe)
        let result = XCTWaiter.wait(for: [gone], timeout: 45)
        shoot("stopped")
        XCTAssertEqual(result, .completed, "After Stop the phone holds: \(probe.exists ? probe.label : "no answer from the app")")
    }

    private func shoot(_ name: String) {
        try? XCUIScreen.main.screenshot().pngRepresentation.write(to: URL(filePath: "/tmp/ring-\(name).png"))
    }
}
