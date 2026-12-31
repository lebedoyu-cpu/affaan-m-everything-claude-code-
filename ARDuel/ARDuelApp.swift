import SwiftUI

@main
struct ARDuelApp: App {
    @State private var game = GameModel()

    var body: some Scene {
        WindowGroup { RootView().environment(game) }
    }
}
