import BackgroundTasks
import SwiftUI

@main
struct AwqatApp: App {
    static let refresh = "com.dullahcrypto.awqat.refresh"
    @Environment(\.scenePhase) private var scenePhase
    @State private var model = AppModel()

    var body: some Scene {
        WindowGroup {
            #if DEBUG
            if Demo.name == "widgets" { WidgetGallery() } else { RootView().environment(model) }
            #else
            RootView().environment(model)
            #endif
        }
        .onChange(of: scenePhase) { _, phase in
            if phase == .active { model.reload(); Task { await model.sync() } }
            if phase == .background {
                let request = BGAppRefreshTaskRequest(identifier: Self.refresh)
                request.earliestBeginDate = Date(timeIntervalSinceNow: 12 * 3600)
                try? BGTaskScheduler.shared.submit(request)
            }
        }
        .backgroundTask(.appRefresh(Self.refresh)) { await AlarmCenter.sync(Storage.load()) }
    }
}
