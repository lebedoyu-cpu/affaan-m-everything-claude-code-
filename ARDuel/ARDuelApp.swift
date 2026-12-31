import SwiftUI

@main
struct ARDuelApp: App {
    @State private var game = GameModel()

    var body: some Scene {
        WindowGroup {
            #if DEBUG && targetEnvironment(simulator)
            DemoView().environment(game)
            #else
            RootView().environment(game)
            #endif
        }
    }
}
