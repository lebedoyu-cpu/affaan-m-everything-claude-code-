import GameCore
import RealityKit
import UIKit

/// All 3D looks. Models are built in code from extruded outlines, so there are no model files.
///
/// Outlines use drawing units (Y down); `Sketch` converts them to metres.
@MainActor
enum Skin {
    enum Tone {
        case metal, armor, dark, visor, signal

        var material: RealityKit.Material {
            switch self {
            case .metal: return SimpleMaterial(color: UIColor(hex: 0x6A7073), roughness: 0.55, isMetallic: false)
            case .armor: return SimpleMaterial(color: UIColor(hex: 0x3C4245), roughness: 0.7, isMetallic: false)
            case .dark: return SimpleMaterial(color: UIColor(hex: 0x1C2022), roughness: 0.6, isMetallic: false)
            case .visor: return SimpleMaterial(color: UIColor(hex: 0x6B4A2C), roughness: 0.15, isMetallic: false)
            // Unlit, so the markings stay visible in a dim room.
            case .signal: return UnlitMaterial(color: UIColor(hex: 0xE2552F))
            }
        }
    }

    /// Collects parts drawn in 2D and gives them depth.
    struct Sketch {
        let root = Entity()
        let center: SIMD2<Float>
        let scale: Float
        /// Character fronts are drawn as seen by a viewer, whose right is the model's left.
        var mirrored = false

        @MainActor
        func add(_ outline: [SIMD2<Float>], _ z: ClosedRange<Float>, _ tone: Tone, taper: Float = 1) {
            let points = outline.map { p -> SIMD2<Float> in
                let d = (p - center) * scale
                return [mirrored ? -d.x : d.x, -d.y]
            }
            let solid = Solid(outline: points, z: z, taper: taper)
            var mesh = MeshDescriptor()
            mesh.positions = MeshBuffers.Positions(solid.positions)
            mesh.normals = MeshBuffers.Normals(solid.normals)
            mesh.primitives = .triangles(solid.indices)
            guard let resource = try? MeshResource.generate(from: [mesh]) else { return }
            root.addChild(ModelEntity(mesh: resource, materials: [tone.material]))
        }

        @MainActor
        func box(_ x: ClosedRange<Float>, _ y: ClosedRange<Float>, _ z: ClosedRange<Float>, _ tone: Tone) {
            add([[x.lowerBound, y.lowerBound], [x.upperBound, y.lowerBound],
                 [x.upperBound, y.upperBound], [x.lowerBound, y.upperBound]], z, tone)
        }

        @MainActor
        func disc(_ c: SIMD2<Float>, _ radius: Float, _ z: ClosedRange<Float>, _ tone: Tone) {
            add((0..<20).map { i in
                let a = Float(i) / 20 * 2 * .pi
                return c + SIMD2(cos(a), sin(a)) * radius
            }, z, tone)
        }
    }

    // MARK: Player

    /// Helmet and armour. Origin is the centre of the head, front is −Z.
    static func soldier() -> Entity {
        let root = Entity()

        let helmet = Sketch(center: [222, 275], scale: 0.0052, mirrored: true)
        let shell: [SIMD2<Float>] = [[193, 292], [193, 268], [199, 250], [210, 241], [234, 241],
                                     [245, 250], [251, 268], [251, 292], [243, 309], [201, 309]]
        helmet.add(shell, -0.12...0.03, .metal, taper: 0.9)
        helmet.add(shell.map { [$0.x, min($0.y, 300)] }, 0.03...0.09, .metal)
        // Rounds off the back of the head: narrower towards +Z, so it is built front-to-back.
        let back = Sketch(center: [222, 275], scale: 0.0052)
        back.add(shell.map { [222 + ($0.x - 222) * 0.8, 272 + (min($0.y, 300) - 272) * 0.8] }, -0.16 ... -0.09, .armor, taper: 0.8)
        back.root.orientation = simd_quatf(angle: .pi, axis: [0, 1, 0])
        helmet.root.addChild(back.root)
        helmet.add([[210, 243], [234, 243], [229, 262], [215, 262]], -0.135...0.06, .armor)
        helmet.box(221...223, 239...262, -0.137...0.06, .metal)
        helmet.add([[196, 271], [222, 266], [248, 271], [248, 285], [240, 293], [204, 293], [196, 285]],
                   -0.155 ... -0.06, .dark, taper: 0.94)
        helmet.add([[202, 274], [220, 270], [216, 288], [206, 288], [202, 283]], -0.158 ... -0.15, .visor)
        helmet.add([[204, 296], [240, 296], [236, 309], [208, 309]], -0.145 ... -0.08, .armor, taper: 0.95)
        helmet.box(212...232, 299...300.5, -0.149 ... -0.14, .dark)
        helmet.box(213...231, 303...304.5, -0.149 ... -0.14, .dark)
        helmet.box(188...195, 268...288, -0.04...0.04, .dark)
        helmet.box(249...256, 268...288, -0.04...0.04, .dark)
        helmet.box(252...253, 250...268, -0.003...0.003, .dark)
        root.addChild(helmet.root)

        let vest = Sketch(center: [222, 318], scale: 0.0063, mirrored: true)
        vest.add([[196, 320], [248, 320], [254, 334], [254, 384], [244, 398], [200, 398], [190, 384], [190, 334]],
                 -0.12...0.14, .armor)
        vest.add([[203, 330], [241, 330], [245, 344], [245, 366], [238, 374], [206, 374], [199, 366], [199, 344]],
                 -0.155 ... -0.12, .metal, taper: 0.94)
        vest.add([[196, 378], [211, 378], [211, 394], [200, 394], [194, 386]], -0.165 ... -0.12, .dark)
        vest.box(214...230, 378...395, -0.165 ... -0.12, .dark)
        vest.add([[233, 378], [248, 378], [250, 386], [244, 394], [233, 394]], -0.165 ... -0.12, .dark)
        vest.box(229...240, 341...345, -0.16 ... -0.15, .signal)
        vest.box(214...230, 340...344, 0.14...0.145, .signal) // visible from behind
        vest.add([[174, 322], [194, 317], [193, 343], [173, 351]], -0.08...0.08, .metal, taper: 0.92)
        vest.add([[270, 322], [250, 317], [251, 343], [271, 351]], -0.08...0.08, .metal, taper: 0.92)
        vest.root.position.y = -0.21
        root.addChild(vest.root)
        return root
    }

    // MARK: Drone

    /// Fits its 25 cm hitbox. Front is −Z.
    static func drone() -> Entity {
        let s = Sketch(center: [100, 86], scale: 0.0026, mirrored: true)
        s.add([[66, 58], [134, 58], [152, 82], [48, 82]], -0.1...0.1, .metal, taper: 0.9)
        s.add([[48, 82], [152, 82], [136, 112], [64, 112]], -0.1...0.1, .armor, taper: 0.9)
        s.box(74...126, 55...60, -0.07...0.07, .dark)
        s.disc([100, 96], 19, -0.125 ... -0.08, .dark)
        s.disc([100, 96], 12, -0.13 ... -0.12, .visor)
        s.box(127...137, 84...88, -0.1 ... -0.08, .signal)
        s.box(95...105, 112...132, -0.015...0.015, .dark)
        for x: Float in [24, 176] {
            for z: Float in [-0.11, 0.11] {
                s.add(x < 100 ? [[66, 66], [66, 74], [x, 60], [x, 54]] : [[134, 66], [134, 74], [x, 60], [x, 54]],
                      (z - 0.01)...(z + 0.01), .armor)
                s.box((x - 5)...(x + 5), 48...62, (z - 0.013)...(z + 0.013), .dark)
                let rotor = Sketch(center: .zero, scale: 1)
                rotor.disc(.zero, 0.075, -0.0015...0.0015, .metal)
                rotor.root.orientation = simd_quatf(angle: .pi / 2, axis: [1, 0, 0])
                rotor.root.position = [(x - 100) * 0.0026, (86 - 47) * 0.0026, z]
                s.root.addChild(rotor.root)
            }
        }
        return s.root
    }

    // MARK: Weapons

    /// Side profile with the barrel towards −Z.
    static func gun(_ weapon: Weapon) -> Entity {
        let s = Sketch(center: [100, 70], scale: 0.0015)
        let body: ClosedRange<Float> = -0.018...0.018
        let slim: ClosedRange<Float> = -0.012...0.012
        let thin: ClosedRange<Float> = -0.008...0.008
        let mark: ClosedRange<Float> = -0.0195...0.0195
        switch weapon {
        case .blaster:
            s.add([[20, 50], [156, 50], [168, 58], [168, 68], [20, 68]], body, .metal)
            s.add([[20, 68], [168, 68], [168, 74], [158, 82], [28, 82]], slim, .armor)
            s.add([[34, 82], [70, 82], [58, 128], [26, 128]], slim, .dark)
            s.box(92...96, 82...98, thin, .dark)
            s.box(68...96, 98...102, thin, .dark)
            s.box(28...40, 42...50, thin, .dark)
            s.box(140...150, 44...50, thin, .dark)
            s.box(168...182, 58...68, thin, .dark)
            s.box(96...112, 58...62, mark, .signal)
        case .rifle:
            s.add([[4, 58], [48, 58], [48, 72], [4, 80]], slim, .armor)
            s.add([[4, 58], [28, 58], [24, 96], [4, 96]], slim, .armor)
            s.box(46...146, 52...68, body, .metal)
            s.add([[46, 68], [146, 68], [146, 76], [134, 82], [56, 82], [46, 76]], slim, .armor)
            s.add([[58, 82], [78, 82], [68, 120], [48, 120]], slim, .dark)
            s.add([[94, 82], [116, 82], [122, 124], [100, 124]], slim, .dark)
            s.box(146...182, 58...66, thin, .dark)
            s.box(182...196, 55...69, slim, .armor)
            s.box(66...126, 46...52, thin, .dark)
            s.box(78...108, 32...46, slim, .armor)
            s.box(107...109, 34...44, thin, .visor)
            s.box(118...134, 58...62, mark, .signal)
        case .railgun:
            s.add([[2, 60], [40, 60], [40, 74], [28, 100], [2, 100]], slim, .armor)
            s.box(38...104, 52...80, body, .metal)
            s.add([[52, 80], [72, 80], [62, 118], [42, 118]], slim, .dark)
            s.box(104...198, 50...58, slim, .metal)
            s.box(104...198, 70...78, slim, .metal)
            s.box(104...190, 58...70, -0.004...0.004, .dark)
            s.box(108...186, 62...65, thin, .signal)
            for x: Float in [118, 136, 154, 172] { s.box((x - 2.5)...(x + 2.5), 49...79, body, .dark) }
            s.box(44...94, 30...44, slim, .dark)
            s.box(92...100, 28...46, slim, .armor)
            s.box(58...66, 44...52, thin, .armor)
            s.box(76...84, 44...52, thin, .armor)
        }
        s.root.orientation = simd_quatf(angle: .pi / 2, axis: [0, 1, 0])
        let holder = Entity()
        holder.addChild(s.root)
        return holder
    }

    // MARK: Effects

    static func shield() -> Entity {
        var material = UnlitMaterial(color: UIColor(hex: 0xECEAE4))
        material.blending = .transparent(opacity: 0.22)
        let bubble = ModelEntity(mesh: .generateBox(size: [0.66, 1.1, 0.6], cornerRadius: 0.28), materials: [material])
        bubble.position.y = -0.28
        return bubble
    }

    /// A shot of the given length along Z, centred on its origin, with the impact at +Z.
    static func shot(_ weapon: Weapon, length: Float) -> Entity {
        let root = Entity()
        let warm = UIColor(hex: 0xF3E3CF), signal = UIColor(hex: 0xE2552F)
        func beam(_ width: Float, _ color: UIColor, from: Float = 0, to: Float = 1, opacity: Float = 1) {
            var material = UnlitMaterial(color: color)
            if opacity < 1 { material.blending = .transparent(opacity: .init(floatLiteral: opacity)) }
            let part = ModelEntity(mesh: .generateBox(size: [width, width, length * (to - from)]), materials: [material])
            part.position.z = length * ((from + to) / 2 - 0.5)
            root.addChild(part)
        }
        func impact(_ radius: Float, _ color: UIColor) {
            let ball = ModelEntity(mesh: .generateSphere(radius: radius), materials: [UnlitMaterial(color: color)])
            ball.position.z = length / 2
            root.addChild(ball)
        }
        switch weapon {
        case .blaster:
            beam(0.008, warm)
            impact(0.025, warm)
        case .rifle:
            for start: Float in [0, 0.35, 0.7] { beam(0.006, warm, from: start, to: start + 0.25) }
            impact(0.015, warm)
        case .railgun:
            beam(0.035, signal, opacity: 0.45)
            beam(0.01, .white)
            impact(0.05, signal)
        }
        return root
    }
}

/// Another player as seen through the camera.
@MainActor
final class Avatar {
    let root = Entity()
    private let shape: TargetShape
    private let shield = Skin.shield()

    init(shape: TargetShape) {
        self.shape = shape
        root.addChild(shape == .human ? Skin.soldier() : Skin.drone())
        root.addChild(shield)
        shield.isEnabled = false
        if shape == .drone { // people-sized by default
            shield.scale = [0.95, 0.5, 0.9]
            shield.position = .zero
        }
    }

    func update(pose: Pose, isShielded: Bool) {
        root.position = shape == .human ? shape.headPosition(for: pose) : pose.position
        // Looking straight up or down gives no heading; keep the last one.
        if let ahead = pose.heading {
            root.orientation = simd_quatf(angle: atan2(-ahead.x, -ahead.z), axis: [0, 1, 0])
        }
        shield.isEnabled = isShielded
    }
}

extension UIColor {
    convenience init(hex: UInt32) {
        self.init(red: CGFloat(hex >> 16 & 0xFF) / 255, green: CGFloat(hex >> 8 & 0xFF) / 255,
                  blue: CGFloat(hex & 0xFF) / 255, alpha: 1)
    }
}
