import XCTest
@testable import GameCore

final class HitTests: XCTestCase {
    /// Stands 3 m ahead of the origin, looking back at it.
    let enemy = Pose(position: Vec3(0, 0, -3), forward: Vec3(0, 0, 1))

    func shoot(at point: Vec3, _ shape: TargetShape = .human) -> RayHit? {
        shape.hit(by: Ray(origin: .zero, direction: point)!, pose: enemy)
    }

    func testBodyIsBehindPhoneAndHeadScoresHeadshot() {
        let head = TargetShape.human.headPosition(for: enemy)
        XCTAssertEqual(head.z, -3.35, accuracy: 1e-4)
        XCTAssertEqual(shoot(at: head)?.isHeadshot, true)
        XCTAssertEqual(shoot(at: head)!.distance, head.magnitude, accuracy: 0.01)
    }

    func testBodyShot() {
        XCTAssertEqual(shoot(at: Vec3(0, -0.7, -3.35))?.isHeadshot, false)
        XCTAssertEqual(shoot(at: Vec3(0.2, -0.7, -3.35))?.isHeadshot, false)
    }

    func testMisses() {
        XCTAssertNil(shoot(at: Vec3(0.6, -0.7, -3.35)))
        XCTAssertNil(shoot(at: Vec3(0, 1, -3.35)))
        XCTAssertNil(shoot(at: Vec3(0, 0, 3)), "target is behind the shooter")
    }

    func testVerticalRayAlongBody() {
        let above = Ray(origin: Vec3(0, 3, -3.35), direction: Vec3(0, -1, 0))!
        XCTAssertEqual(TargetShape.human.hit(by: above, pose: enemy)?.isHeadshot, true)
    }

    func testDrone() {
        XCTAssertNotNil(shoot(at: Vec3(0.1, 0, -3), .drone))
        XCTAssertNil(shoot(at: Vec3(0, -0.7, -3), .drone))
    }

    func testDegenerateInput() {
        XCTAssertNil(Ray(origin: .zero, direction: .zero))
        let down = Pose(position: .zero, forward: Vec3(0, -1, 0))
        XCTAssertNil(down.heading)
        XCTAssertEqual(TargetShape.human.headPosition(for: down).z, 0)
    }

    func testBearing() {
        let me = Pose(position: .zero, forward: Vec3(0, 0, -1))
        XCTAssertEqual(me.bearing(to: Vec3(0, 0, -5)), 0, accuracy: 1e-4)
        XCTAssertEqual(me.bearing(to: Vec3(5, 0, 0)), .pi / 2, accuracy: 1e-4)
        XCTAssertEqual(me.bearing(to: Vec3(-5, 0, 0)), -.pi / 2, accuracy: 1e-4)
    }
}

final class WeaponTests: XCTestCase {
    func testCooldownAndReload() {
        var gun = WeaponState(.railgun)
        XCTAssertTrue(gun.fire(now: 10))
        XCTAssertFalse(gun.fire(now: 11))
        XCTAssertTrue(gun.fire(now: 11.5))
        XCTAssertTrue(gun.fire(now: 13))
        XCTAssertTrue(gun.isReloading, "empty magazine reloads itself")
        XCTAssertFalse(gun.fire(now: 15))
        XCTAssertTrue(gun.fire(now: 15.5))
        XCTAssertEqual(gun.ammo, 2)
    }

    func testReloadIgnoredWhenFull() {
        var gun = WeaponState(.rifle)
        gun.reload(now: 0)
        XCTAssertFalse(gun.isReloading)
    }
}

final class MatchTests: XCTestCase {
    let a = PlayerID(), b = PlayerID()

    func playing() -> MatchEngine {
        var m = MatchEngine()
        m.addPlayer(id: a, name: "A")
        m.addPlayer(id: b, name: "B")
        _ = m.beginSync()
        m.setSynced(a, true)
        m.setSynced(b, true)
        XCTAssertEqual(m.start(now: 0), [.phase(.countdown)])
        XCTAssertEqual(m.tick(now: 5), [.phase(.playing)])
        return m
    }

    func testStartNeedsEveryoneSynced() {
        var m = MatchEngine()
        m.addPlayer(id: a, name: "A")
        XCTAssertEqual(m.beginSync(), [])
        m.addPlayer(id: b, name: "B")
        XCTAssertEqual(m.beginSync(), [.phase(.syncing)])
        XCTAssertFalse(m.addPlayer(id: PlayerID(), name: "late"))
        m.setSynced(a, true)
        XCTAssertEqual(m.start(now: 0), [])
        m.setSynced(b, true)
        XCTAssertEqual(m.start(now: 0), [.phase(.countdown)])
    }

    func testRoomIsLimited() {
        var m = MatchEngine()
        for _ in 0..<MatchRules.maxPlayers { XCTAssertTrue(m.addPlayer(id: PlayerID(), name: "x")) }
        XCTAssertFalse(m.addPlayer(id: PlayerID(), name: "x"))
    }

    func testKillRespawnAndShield() {
        var m = playing()
        let events = m.claimHit(shooter: a, target: b, weapon: .railgun, headshot: true, now: 6)
        XCTAssertEqual(events, [.hit(shooter: a, target: b, damage: 100, headshot: true),
                                .kill(shooter: a, target: b, headshot: true)])
        XCTAssertEqual(m.claimHit(shooter: b, target: a, weapon: .blaster, headshot: false, now: 7), [],
                       "the dead cannot shoot")
        XCTAssertEqual(m.tick(now: 10.9), [])
        XCTAssertEqual(m.tick(now: 11), [.respawn(player: b)])
        XCTAssertEqual(m.state.player(b)?.health, 100)
        XCTAssertEqual(m.state.player(b)?.isShielded, true)
        XCTAssertEqual(m.claimHit(shooter: a, target: b, weapon: .blaster, headshot: false, now: 12), [])
        XCTAssertEqual(m.claimHit(shooter: a, target: b, weapon: .blaster, headshot: false, now: 13).count, 1)
    }

    func testImpossibleFireRateIsRejected() {
        var m = playing()
        let landed = (0..<20).filter { _ in
            !m.claimHit(shooter: a, target: b, weapon: .rifle, headshot: false, now: 6).isEmpty
        }.count
        XCTAssertLessThanOrEqual(landed, 6)
        XCTAssertGreaterThanOrEqual(landed, 5, "a small network burst is fine")
    }

    func testSwitchingWeaponsIsNotAViolation() {
        var m = playing()
        XCTAssertFalse(m.claimHit(shooter: a, target: b, weapon: .railgun, headshot: false, now: 6).isEmpty)
        XCTAssertFalse(m.claimHit(shooter: a, target: b, weapon: .blaster, headshot: false, now: 6.1).isEmpty)
    }

    func testKillLimitEndsMatchAndRematchResets() {
        var m = playing()
        var now = 6.0
        for _ in 0..<MatchRules.killLimit {
            _ = m.claimHit(shooter: a, target: b, weapon: .railgun, headshot: true, now: now)
            now += 8
            _ = m.tick(now: now - 3)
            _ = m.tick(now: now)
        }
        XCTAssertEqual(m.state.phase, .finished)
        XCTAssertEqual(m.state.winner?.id, a)
        XCTAssertEqual(m.start(now: now), [.phase(.countdown)])
        XCTAssertEqual(m.state.player(a)?.kills, 0)
        XCTAssertEqual(m.state.player(b)?.health, 100)
    }

    func testTimeoutIsATie() {
        var m = playing()
        XCTAssertEqual(m.tick(now: 305), [.phase(.finished)])
        XCTAssertNil(m.state.winner)
    }

    func testOpponentLeaving() {
        var m = playing()
        XCTAssertEqual(m.removePlayer(b), [.phase(.finished)])
        XCTAssertFalse(m.state.canStart)
    }

    func testRankingPrefersFewerDeaths() {
        var s = MatchState()
        s.players = [PlayerState(id: a, name: "A", kills: 2, deaths: 3), PlayerState(id: b, name: "B", kills: 2, deaths: 1)]
        XCTAssertEqual(s.ranking.first?.id, b)
    }
}

final class PacketTests: XCTestCase {
    func testRoundTrip() throws {
        let packets: [Packet] = [
            .game(.pose(Pose(position: Vec3(1, 2, 3), forward: Vec3(0, 0, -1)))),
            .game(.claim(target: PlayerID(), weapon: .rifle, headshot: true)),
            .game(.synced),
            .arCollaboration(Data([1, 2, 3])),
        ]
        for p in packets { XCTAssertEqual(Packet(try p.encoded()), p) }
    }

    func testGarbageIsRejected() {
        XCTAssertNil(Packet(Data()))
        XCTAssertNil(Packet(Data([0, 1, 2])))
        XCTAssertNil(Packet(Data([9])))
    }

    func testNames() {
        XCTAssertEqual(PlayerName.sanitized("  Вася \n"), "Вася")
        XCTAssertEqual(PlayerName.sanitized("   "), "Игрок")
        let long = PlayerName.sanitized(String(repeating: "👨‍👩‍👧‍👦", count: 16))
        XCTAssertLessThanOrEqual(long.utf8.count, 63)
        XCTAssertFalse(long.isEmpty)
    }
}

final class SolidTests: XCTestCase {
    /// Positive only when every face points outwards.
    func volume(_ s: Solid) -> Float {
        stride(from: 0, to: s.indices.count, by: 3).reduce(0) { sum, i in
            let a = s.positions[Int(s.indices[i])], b = s.positions[Int(s.indices[i + 1])], c = s.positions[Int(s.indices[i + 2])]
            let cross = Vec3(b.y * c.z - b.z * c.y, b.z * c.x - b.x * c.z, b.x * c.y - b.y * c.x)
            return sum + a.dotted(cross) / 6
        }
    }
    let square: [SIMD2<Float>] = [[0, 0], [2, 0], [2, 3], [0, 3]]

    func testVolumeForBothWindings() {
        XCTAssertEqual(volume(Solid(outline: square, z: -1...1)), 12, accuracy: 1e-3)
        XCTAssertEqual(volume(Solid(outline: square.reversed(), z: -1...1)), 12, accuracy: 1e-3)
    }

    func testTaper() {
        // Frustum: h/3 * (A1 + A2 + sqrt(A1 * A2))
        XCTAssertEqual(volume(Solid(outline: square, z: 0...3, taper: 0.5)), 6 + 1.5 + 3, accuracy: 1e-3)
    }

    func testNormalsPointOutwards() {
        let s = Solid(outline: square, z: -1...1)
        let center = Vec3(1, 1.5, 0)
        for (p, n) in zip(s.positions, s.normals) {
            XCTAssertGreaterThan((p - center).dotted(n), 0)
            XCTAssertEqual(n.magnitude, 1, accuracy: 1e-4)
        }
    }

    func testDegenerateOutlineIsEmpty() { XCTAssertTrue(Solid(outline: [[0, 0]], z: 0...1).indices.isEmpty) }
}
