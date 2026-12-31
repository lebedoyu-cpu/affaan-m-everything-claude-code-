import Foundation

/// A convex outline extruded along Z: the building block of all 3D models.
public struct Solid: Sendable {
    public private(set) var positions: [Vec3] = []
    public private(set) var normals: [Vec3] = []
    public private(set) var indices: [UInt32] = []

    /// - Parameters:
    ///   - outline: convex polygon, any winding.
    ///   - taper: scale of the front (low Z) end relative to the back.
    public init(outline: [SIMD2<Float>], z: ClosedRange<Float>, taper: Float = 1) {
        guard outline.count >= 3 else { return }
        let area = Self.signedArea(outline)
        let ring = area < 0 ? outline.reversed() : outline
        let center = ring.reduce(.zero, +) / Float(ring.count)
        let back = ring.map { Vec3($0.x, $0.y, z.upperBound) }
        let front = ring.map { point -> Vec3 in
            let p = center + (point - center) * taper
            return Vec3(p.x, p.y, z.lowerBound)
        }
        addFace(back)
        addFace(front.reversed())
        for i in ring.indices {
            let j = (i + 1) % ring.count
            addFace([front[i], front[j], back[j], back[i]])
        }
    }

    static func signedArea(_ p: [SIMD2<Float>]) -> Float {
        p.indices.reduce(0) { sum, i in
            let a = p[i], b = p[(i + 1) % p.count]
            return sum + (a.x * b.y - b.x * a.y) / 2
        }
    }

    /// Adds a flat convex face, counter-clockwise as seen from outside. Vertices are not shared, so edges stay sharp.
    private mutating func addFace(_ corners: [Vec3]) {
        let u = corners[1] - corners[0], v = corners[2] - corners[0]
        let cross = Vec3(u.y * v.z - u.z * v.y, u.z * v.x - u.x * v.z, u.x * v.y - u.y * v.x)
        let first = UInt32(positions.count)
        positions += corners
        normals += Array(repeating: cross.unit ?? Vec3(0, 1, 0), count: corners.count)
        for i in 1..<UInt32(corners.count - 1) { indices += [first, first + i, first + i + 1] }
    }
}
