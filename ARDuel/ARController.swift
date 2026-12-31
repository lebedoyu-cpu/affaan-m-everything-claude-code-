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
    // The simulator's ARView has no session; it exists there only so screens can be previewed.
    #if targetEnvironment(simulator)
    private let session = ARSession()
    #else
    private var session: ARSession { view.session }
    #endif
    var onCollaborationData: ((Data, _ isCritical: Bool) -> Void)?
    var onArenaReady: (() -> Void)?
    var onTrackingHint: ((String?) -> Void)?
    var onFailure: ((Failure) -> Void)?

    enum Failure { case cameraDenied, other(String) }

    private static let arenaName = "arena"
    private let placesArena: Bool
    private var arena: ARAnchor?
    private var arenaRoot: AnchorEntity?
    private var hasPlacedArena = false
    private var hint: String?
    private var avatars: [PlayerID: Avatar] = [:]
    private let hand = AnchorEntity(.camera)
    private var guns: [Weapon: Entity] = [:]

    /// Where the gun sits relative to the camera: right, down, forward.
    private static let gunRest = Vec3(0.075, -0.13, -0.34)

    init(placesArena: Bool) {
        self.placesArena = placesArena
        #if targetEnvironment(simulator)
        view = ARView(frame: .zero)
        #else
        view = ARView(frame: .zero, cameraMode: .ar, automaticallyConfigureSession: false)
        #endif
        super.init()
        session.delegate = self
        for weapon in Weapon.allCases {
            let gun = Skin.gun(weapon)
            gun.position = Self.gunRest
            gun.isEnabled = false
            guns[weapon] = gun
            hand.addChild(gun)
        }
        view.scene.addAnchor(hand)
    }

    func run() {
        let config = ARWorldTrackingConfiguration()
        config.isCollaborationEnabled = true
        config.planeDetection = [.horizontal, .vertical]
        config.environmentTexturing = .automatic // lights the armour like the room
        session.run(config)
    }

    func stop() { session.pause() }

    func receiveCollaboration(_ data: Data) {
        guard let update = try? NSKeyedUnarchiver.unarchivedObject(
            ofClass: ARSession.CollaborationData.self, from: data) else { return }
        session.update(with: update)
    }

    // MARK: Coordinates

    /// Where the camera is now, in arena space.
    var localPose: Pose? {
        guard let arena, let camera = session.currentFrame?.camera else { return nil }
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
        return session.raycast(query)
            .map { simd_distance($0.worldTransform.columns.3.xyz, origin) }
            .min()
    }

    // MARK: Rendering

    func showAvatar(_ id: PlayerID, pose: Pose, shape: TargetShape, isShielded: Bool) {
        guard let arenaRoot else { return }
        let avatar = avatars[id] ?? {
            let new = Avatar(shape: shape)
            avatars[id] = new
            arenaRoot.addChild(new.root)
            return new
        }()
        avatar.root.isEnabled = true
        avatar.update(pose: pose, isShielded: isShielded)
    }

    func hideAvatar(_ id: PlayerID) { avatars[id]?.root.isEnabled = false }

    /// `nil` puts the weapon away.
    func holdGun(_ weapon: Weapon?) {
        for (kind, gun) in guns { gun.isEnabled = kind == weapon }
    }

    func recoil(_ weapon: Weapon) {
        guard let gun = guns[weapon] else { return }
        let kick: Float = weapon == .railgun ? 0.06 : 0.02
        gun.position = Self.gunRest + Vec3(0, kick * 0.3, kick)
        gun.move(to: Transform(translation: Self.gunRest), relativeTo: hand, duration: 0.12, timingFunction: .easeOut)
    }

    func showShot(_ weapon: Weapon, from: Vec3, to: Vec3) {
        guard let arenaRoot else { return }
        let length = simd_distance(from, to)
        // Also drops the NaN or absurd values a broken peer could send.
        guard length > 0.05, length < 100 else { return }
        let shot = Skin.shot(weapon, length: length)
        shot.position = (from + to) / 2
        shot.orientation = simd_quatf(from: Vec3(0, 0, 1), to: (to - from) / length)
        arenaRoot.addChild(shot)
        let visible = weapon == .railgun ? 0.25 : 0.08
        DispatchQueue.main.asyncAfter(deadline: .now() + visible) { shot.removeFromParent() }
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
            case .limited(.excessiveMotion): setHint("Двигайте телефон медленнее")
            case .limited(.insufficientFeatures): setHint("Мало деталей. Наведите на предметы")
            case .limited: setHint("Осматриваемся, поводите телефоном")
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
            #if targetEnvironment(simulator)
            let root = AnchorEntity(world: anchor.transform)
            #else
            let root = AnchorEntity(anchor: anchor)
            #endif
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
            onFailure?(denied ? .cameraDenied : .other(error.localizedDescription))
        }
    }
}

extension SIMD4 where Scalar == Float {
    var xyz: SIMD3<Float> { SIMD3(x, y, z) }
}
