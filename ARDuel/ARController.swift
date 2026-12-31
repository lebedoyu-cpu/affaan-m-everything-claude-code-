import ARKit
import GameCore
import RealityKit

/// Owns the AR session: shared map, poses in arena space, wall checks and rendering.
///
/// The host drops one `ARAnchor` ("arena"). ARKit's collaborative session delivers it to the other
/// phones once their maps merge, so receiving it means "synced", and its transform converts between
/// each phone's private world coordinates and the arena space used on the network.
@MainActor
final class ARController: NSObject {
    static var isSupported: Bool { ARWorldTrackingConfiguration.isSupported }

    let view: ARView
    var onCollaborationData: ((Data, _ isCritical: Bool) -> Void)?
    var onArenaReady: (() -> Void)?
    var onTrackingHint: ((String?) -> Void)?
    var onFailure: ((String) -> Void)?

    private static let arenaName = "arena"
    private let placesArena: Bool
    private var arena: ARAnchor?
    private var arenaRoot: AnchorEntity?
    private var hasPlacedArena = false
    private var hint: String?
    private var avatars: [PlayerID: Avatar] = [:]

    init(placesArena: Bool) {
        self.placesArena = placesArena
        view = ARView(frame: .zero, cameraMode: .ar, automaticallyConfigureSession: false)
        super.init()
        view.session.delegate = self
    }

    func run() {
        let config = ARWorldTrackingConfiguration()
        config.isCollaborationEnabled = true
        config.planeDetection = [.horizontal, .vertical]
        config.environmentTexturing = .none
        view.session.run(config)
    }

    func stop() { view.session.pause() }

    func receiveCollaboration(_ data: Data) {
        guard let update = try? NSKeyedUnarchiver.unarchivedObject(
            ofClass: ARSession.CollaborationData.self, from: data) else { return }
        view.session.update(with: update)
    }

    // MARK: Coordinates

    /// Where the camera is now, in arena space.
    var localPose: Pose? {
        guard let arena, let camera = view.session.currentFrame?.camera else { return nil }
        let m = arena.transform.inverse * camera.transform
        return Pose(position: m.columns.3.xyz, forward: -m.columns.2.xyz)
    }

    /// Distance to the nearest detected wall along `ray`.
    func wallDistance(along ray: Ray) -> Float? {
        guard let arena else { return nil }
        let origin = (arena.transform * SIMD4(ray.origin, 1)).xyz
        let direction = (arena.transform * SIMD4(ray.direction, 0)).xyz
        let query = ARRaycastQuery(origin: origin, direction: direction,
                                   allowing: .existingPlaneGeometry, alignment: .vertical)
        return view.session.raycast(query)
            .map { simd_distance($0.worldTransform.columns.3.xyz, origin) }
            .min()
    }

    // MARK: Rendering

    func showAvatar(_ id: PlayerID, pose: Pose, shape: TargetShape) {
        guard let arenaRoot else { return }
        let avatar = avatars[id] ?? {
            let new = Avatar(shape: shape)
            avatars[id] = new
            arenaRoot.addChild(new.root)
            return new
        }()
        avatar.root.isEnabled = true
        avatar.root.position = avatar.position(for: pose)
    }

    func hideAvatar(_ id: PlayerID) { avatars[id]?.root.isEnabled = false }

    func showTracer(from: Vec3, to: Vec3) {
        guard let arenaRoot else { return }
        let length = simd_distance(from, to)
        guard length > 0.05 else { return }
        let tracer = Skin.tracer(length: length)
        tracer.position = (from + to) / 2
        tracer.orientation = simd_quatf(from: Vec3(0, 0, 1), to: (to - from) / length)
        arenaRoot.addChild(tracer)
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.08) { tracer.removeFromParent() }
    }

    private func setHint(_ new: String?) {
        guard new != hint else { return }
        hint = new
        onTrackingHint?(new)
    }
}

// No delegateQueue is set, so ARKit calls these on the main queue.
extension ARController: ARSessionDelegate {
    nonisolated func session(_ session: ARSession, didUpdate frame: ARFrame) {
        MainActor.assumeIsolated {
            switch frame.camera.trackingState {
            case .normal: setHint(nil)
            case .notAvailable: setHint("Запуск камеры…")
            case .limited(.excessiveMotion): setHint("Двигай телефон медленнее")
            case .limited(.insufficientFeatures): setHint("Мало деталей: наведи на предметы, добавь света")
            case .limited: setHint("Осматриваюсь, поводи телефоном")
            }
            guard placesArena, !hasPlacedArena, case .normal = frame.camera.trackingState,
                  frame.worldMappingStatus == .extending || frame.worldMappingStatus == .mapped else { return }
            hasPlacedArena = true
            // Translation only: arena axes stay level.
            var transform = matrix_identity_float4x4
            transform.columns.3 = frame.camera.transform.columns.3
            session.add(anchor: ARAnchor(name: Self.arenaName, transform: transform))
        }
    }

    nonisolated func session(_ session: ARSession, didAdd anchors: [ARAnchor]) {
        MainActor.assumeIsolated {
            guard arena == nil, let anchor = anchors.first(where: { $0.name == Self.arenaName }) else { return }
            arena = anchor
            let root = AnchorEntity(anchor: anchor)
            view.scene.addAnchor(root)
            arenaRoot = root
            onArenaReady?()
        }
    }

    nonisolated func session(_ session: ARSession, didUpdate anchors: [ARAnchor]) {
        MainActor.assumeIsolated {
            if let updated = anchors.first(where: { $0.identifier == arena?.identifier }) { arena = updated }
        }
    }

    nonisolated func session(_ session: ARSession, didOutputCollaborationData data: ARSession.CollaborationData) {
        MainActor.assumeIsolated {
            guard let encoded = try? NSKeyedArchiver.archivedData(
                withRootObject: data, requiringSecureCoding: true) else { return }
            onCollaborationData?(encoded, data.priority == .critical)
        }
    }

    nonisolated func session(_ session: ARSession, didFailWithError error: Error) {
        MainActor.assumeIsolated {
            let denied = (error as? ARError)?.code == .cameraUnauthorized
            onFailure?(denied ? "Нет доступа к камере. Включи его в Настройках." : error.localizedDescription)
        }
    }
}

extension SIMD4 where Scalar == Float {
    var xyz: SIMD3<Float> { SIMD3(x, y, z) }
}
