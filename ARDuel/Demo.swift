#if DEBUG && targetEnvironment(simulator)
import GameCore
import RealityKit
import SwiftUI

/// Simulator only: `-demo hud` opens one screen with sample data, `-demo models` shows the 3D models.
struct DemoView: View {
    @Environment(GameModel.self) private var game
    private let screen = UserDefaults.standard.string(forKey: "demo") ?? "menu"

    var body: some View {
        if screen == "models" {
            ModelsView().ignoresSafeArea()
        } else {
            RootView().onAppear { game.showDemo(screen) }
        }
    }
}

private struct ModelsView: UIViewRepresentable {
    func makeUIView(context: Context) -> ARView {
        let view = ARView(frame: .zero)
        view.environment.background = .color(UIColor(hex: 0x8B8F90))
        let scene = AnchorEntity(world: .zero)

        func place(_ entity: Entity, _ position: Vec3, turn: Float) {
            entity.position = position
            entity.orientation = simd_quatf(angle: turn, axis: [0, 1, 0])
            scene.addChild(entity)
        }
        // Models face −Z; the camera looks at them from +Z.
        place(Skin.soldier(), [-0.28, 0.75, 0], turn: .pi - 0.35)
        place(Skin.soldier(), [0.28, 0.75, 0], turn: .pi + 1.2)
        place(Skin.drone(), [0, -0.05, 0], turn: .pi + 0.4)
        for (i, weapon) in Weapon.allCases.enumerated() {
            place(Skin.gun(weapon), [0, -0.38 - Float(i) * 0.24, 0.1], turn: -.pi / 2 + 0.3)
        }

        let light = DirectionalLight()
        light.light.intensity = 3500
        light.look(at: .zero, from: [-1, 2, 2], relativeTo: nil)
        scene.addChild(light)
        let camera = PerspectiveCamera()
        camera.look(at: [0, 0, 0], from: [0, 0, 2.6], relativeTo: nil)
        scene.addChild(camera)
        view.scene.addAnchor(scene)
        return view
    }

    func updateUIView(_ view: ARView, context: Context) {}
}
#endif
