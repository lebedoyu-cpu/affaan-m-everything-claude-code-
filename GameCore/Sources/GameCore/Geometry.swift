import Foundation

// Everything here is in "arena space": metres, Y up, origin at the shared AR anchor.

public typealias Vec3 = SIMD3<Float>

extension SIMD3 where Scalar == Float {
    func dotted(_ o: Vec3) -> Float { x * o.x + y * o.y + z * o.z }
    var magnitude: Float { dotted(self).squareRoot() }
    /// `nil` when the vector is too short to have a meaningful direction.
    var unit: Vec3? {
        let m = magnitude
        return m > 1e-4 ? self / m : nil
    }
}

public struct Ray: Equatable, Sendable {
    public var origin: Vec3
    /// Unit length.
    public var direction: Vec3

    public init?(origin: Vec3, direction: Vec3) {
        guard let unit = direction.unit else { return nil }
        self.origin = origin
        self.direction = unit
    }

    public func point(at distance: Float) -> Vec3 { origin + direction * distance }
}

/// Position and look direction of a player's phone.
public struct Pose: Codable, Equatable, Sendable {
    public var position: Vec3
    public var forward: Vec3

    public init(position: Vec3, forward: Vec3) {
        self.position = position
        self.forward = forward
    }

    /// Horizontal look direction; `nil` when looking straight up or down.
    public var heading: Vec3? {
        let flat = Vec3(forward.x, 0, forward.z)
        return flat.magnitude > 0.1 ? flat.unit : nil
    }

    /// Clockwise angle in radians from where the player looks to `point` (0 = ahead, +π/2 = right).
    public func bearing(to point: Vec3) -> Float {
        guard let ahead = heading else { return 0 }
        let right = Vec3(-ahead.z, 0, ahead.x)
        let delta = point - position
        return atan2(delta.dotted(right), delta.dotted(ahead))
    }

    /// Moves a fraction of the way to `target`; smooths out network jitter.
    public func approaching(_ target: Pose, fraction: Float) -> Pose {
        let f = min(max(fraction, 0), 1)
        let dir = forward + (target.forward - forward) * f
        return Pose(position: position + (target.position - position) * f,
                    forward: dir.unit ?? target.forward)
    }
}

public struct RayHit: Equatable, Sendable {
    public var distance: Float
    public var isHeadshot: Bool
}

public enum TargetShape: Sendable {
    /// A person holding the phone in front of them.
    case human
    /// The flying practice drone.
    case drone

    static let headRadius: Float = 0.17
    static let bodyRadius: Float = 0.27
    static let droneRadius: Float = 0.25
    /// The phone is held at arm's length, so the body is behind it.
    static let armReach: Float = 0.35

    public func headPosition(for pose: Pose) -> Vec3 {
        let back = pose.heading.map { $0 * -Self.armReach } ?? .zero
        return pose.position + back + Vec3(0, 0.12, 0)
    }

    public func hit(by ray: Ray, pose: Pose) -> RayHit? {
        switch self {
        case .drone:
            return Self.distance(ray, from: pose.position, to: pose.position, radius: Self.droneRadius)
                .map { RayHit(distance: $0, isHeadshot: false) }
        case .human:
            let head = headPosition(for: pose)
            if let d = Self.distance(ray, from: head, to: head, radius: Self.headRadius) {
                return RayHit(distance: d, isHeadshot: true)
            }
            let chest = head - Vec3(0, 0.45, 0)
            let knees = head - Vec3(0, 1.25, 0)
            return Self.distance(ray, from: chest, to: knees, radius: Self.bodyRadius)
                .map { RayHit(distance: $0, isHeadshot: false) }
        }
    }

    /// Distance along `ray` to its closest approach to segment `a`–`b`, if that is within `radius`.
    static func distance(_ ray: Ray, from a: Vec3, to b: Vec3, radius: Float) -> Float? {
        let segment = b - a
        let offset = ray.origin - a
        let lengthSq = segment.dotted(segment)
        let along = ray.direction.dotted(segment)
        let toOrigin = ray.direction.dotted(offset)

        var s: Float = 0
        if lengthSq > 1e-6 {
            let denominator = lengthSq - along * along
            if denominator > 1e-6 {
                s = (segment.dotted(offset) - along * toOrigin) / denominator
            }
            s = min(max(s, 0), 1)
        }
        var t = s * along - toOrigin
        if t < 0 {
            // Closest approach is behind the shooter: only the muzzle itself can still touch.
            t = 0
            if lengthSq > 1e-6 { s = min(max(segment.dotted(offset) / lengthSq, 0), 1) }
        }
        let gap = ray.point(at: t) - (a + segment * s)
        return gap.magnitude <= radius ? t : nil
    }
}
