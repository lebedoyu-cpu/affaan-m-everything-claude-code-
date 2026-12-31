import GameCore
import RealityKit
import UIKit

/// PLACEHOLDER visuals. All 3D looks live in this file, so approved skins only replace what is here.
@MainActor
enum Skin {
    static func avatar(_ shape: TargetShape) -> Entity {
        switch shape {
        case .human: return ball(radius: 0.06)
        case .drone: return ball(radius: 0.25) // same size as its hitbox
        }
    }

    /// A beam along the Z axis, centred on its origin.
    static func tracer(length: Float) -> Entity {
        ModelEntity(mesh: .generateBox(size: [0.01, 0.01, length]),
                    materials: [UnlitMaterial(color: .white)])
    }

    private static func ball(radius: Float) -> Entity {
        ModelEntity(mesh: .generateSphere(radius: radius),
                    materials: [SimpleMaterial(color: .gray, isMetallic: false)])
    }
}

@MainActor
final class Avatar {
    let root: Entity
    private let shape: TargetShape

    init(shape: TargetShape) {
        self.shape = shape
        root = Skin.avatar(shape)
    }

    /// People get a marker floating above the head; the drone is drawn where it is.
    func position(for pose: Pose) -> Vec3 {
        switch shape {
        case .human: return shape.headPosition(for: pose) + Vec3(0, 0.35, 0)
        case .drone: return pose.position
        }
    }
}
