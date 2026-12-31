import Foundation

public enum Weapon: String, Codable, CaseIterable, Sendable {
    case blaster, rifle, railgun

    public var damage: Int {
        switch self {
        case .blaster: return 20
        case .rifle: return 9
        case .railgun: return 70
        }
    }
    /// Seconds between shots.
    public var interval: TimeInterval {
        switch self {
        case .blaster: return 0.28
        case .rifle: return 0.1
        case .railgun: return 1.4
        }
    }
    public var magazine: Int {
        switch self {
        case .blaster: return 12
        case .rifle: return 30
        case .railgun: return 3
        }
    }
    public var reloadTime: TimeInterval {
        switch self {
        case .blaster: return 1.2
        case .rifle: return 1.9
        case .railgun: return 2.4
        }
    }
    public var isAutomatic: Bool { self == .rifle }

    public func damage(headshot: Bool) -> Int { headshot ? damage * 2 : damage }
}

/// Ammo, cooldown and reload of one weapon in the local player's hands.
public struct WeaponState: Equatable, Sendable {
    public let weapon: Weapon
    public private(set) var ammo: Int
    public private(set) var reloadEndsAt: TimeInterval?
    private var nextShotAt: TimeInterval = 0

    public init(_ weapon: Weapon) {
        self.weapon = weapon
        ammo = weapon.magazine
    }

    public var isReloading: Bool { reloadEndsAt != nil }

    /// Returns whether a shot left the barrel. Emptying the magazine starts a reload.
    public mutating func fire(now: TimeInterval) -> Bool {
        finishReload(now: now)
        guard !isReloading, ammo > 0, now >= nextShotAt else { return false }
        ammo -= 1
        nextShotAt = now + weapon.interval
        if ammo == 0 { reload(now: now) }
        return true
    }

    public mutating func reload(now: TimeInterval) {
        guard !isReloading, ammo < weapon.magazine else { return }
        reloadEndsAt = now + weapon.reloadTime
    }

    public mutating func finishReload(now: TimeInterval) {
        guard let end = reloadEndsAt, now >= end else { return }
        ammo = weapon.magazine
        reloadEndsAt = nil
    }
}
