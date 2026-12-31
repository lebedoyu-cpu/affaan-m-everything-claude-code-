import Foundation

public typealias PlayerID = UUID

public enum MatchPhase: String, Codable, Sendable {
    /// Waiting for players to join.
    case lobby
    /// Room is closed; phones are building a shared map.
    case syncing
    case countdown, playing, finished
}

public struct PlayerState: Codable, Equatable, Identifiable, Sendable {
    public let id: PlayerID
    public var name: String
    public var health: Int
    public var kills: Int
    public var deaths: Int
    public var isSynced: Bool
    public var isShielded = false
    /// Seconds until respawn, 0 while alive.
    public var respawnIn: TimeInterval = 0

    public var isAlive: Bool { health > 0 }

    public init(id: PlayerID, name: String, health: Int = MatchRules.maxHealth, kills: Int = 0, deaths: Int = 0,
                isSynced: Bool = false) {
        self.id = id
        self.name = name
        self.health = health
        self.kills = kills
        self.deaths = deaths
        self.isSynced = isSynced
    }
}

/// What the host broadcasts. Times are relative, so phones need no common clock.
public struct MatchState: Codable, Equatable, Sendable {
    public var phase: MatchPhase = .lobby
    public var timeLeft: TimeInterval = 0
    public var players: [PlayerState] = []

    public init() {}

    public func player(_ id: PlayerID) -> PlayerState? { players.first { $0.id == id } }

    public var ranking: [PlayerState] {
        players.sorted { ($0.kills, $1.deaths, $0.id.uuidString) > ($1.kills, $0.deaths, $1.id.uuidString) }
    }

    /// `nil` on a tie for first place.
    public var winner: PlayerState? {
        let top = ranking
        guard let first = top.first else { return nil }
        if top.count > 1, top[1].kills == first.kills { return nil }
        return first
    }

    public var canStart: Bool {
        (phase == .syncing || phase == .finished)
            && players.count >= MatchRules.minPlayers && players.allSatisfy(\.isSynced)
    }
}

public enum GameEvent: Codable, Equatable, Sendable {
    case hit(shooter: PlayerID, target: PlayerID, damage: Int, headshot: Bool)
    case kill(shooter: PlayerID, target: PlayerID, headshot: Bool)
    case respawn(player: PlayerID)
    case phase(MatchPhase)
}

public enum MatchRules {
    public static let maxHealth = 100
    public static let minPlayers = 2
    public static let maxPlayers = 4
    public static let killLimit = 10
    public static let duration: TimeInterval = 300
    public static let countdown: TimeInterval = 5
    public static let respawnDelay: TimeInterval = 5
    public static let spawnShield: TimeInterval = 2
    /// How far ahead of a weapon's fire rate claims may run when packets arrive in a bunch.
    static let burstTolerance: TimeInterval = 0.5
}

/// The rules. Runs only on the host; `now` is the host's clock.
public struct MatchEngine: Sendable {
    public private(set) var state = MatchState()

    private struct Trigger: Hashable { let player: PlayerID, weapon: Weapon }
    private var phaseEndsAt: TimeInterval = 0
    private var respawnAt: [PlayerID: TimeInterval] = [:]
    private var shieldEndsAt: [PlayerID: TimeInterval] = [:]
    private var nextClaimAt: [Trigger: TimeInterval] = [:]

    public init() {}

    @discardableResult
    public mutating func addPlayer(id: PlayerID, name: String) -> Bool {
        guard state.phase == .lobby, state.players.count < MatchRules.maxPlayers,
              state.player(id) == nil else { return false }
        state.players.append(PlayerState(id: id, name: name))
        return true
    }

    public mutating func removePlayer(_ id: PlayerID) -> [GameEvent] {
        state.players.removeAll { $0.id == id }
        respawnAt[id] = nil
        shieldEndsAt[id] = nil
        let running = state.phase == .playing || state.phase == .countdown
        return running && state.players.count < MatchRules.minPlayers ? [finish()] : []
    }

    public mutating func setSynced(_ id: PlayerID, _ synced: Bool) {
        update(id) { $0.isSynced = synced }
    }

    /// Closes the room and asks everybody to scan it.
    public mutating func beginSync() -> [GameEvent] {
        guard state.phase == .lobby, state.players.count >= MatchRules.minPlayers else { return [] }
        state.phase = .syncing
        return [.phase(.syncing)]
    }

    /// Starts a match or a rematch.
    public mutating func start(now: TimeInterval) -> [GameEvent] {
        guard state.canStart else { return [] }
        for i in state.players.indices {
            let old = state.players[i]
            state.players[i] = PlayerState(id: old.id, name: old.name, isSynced: true)
        }
        respawnAt = [:]
        shieldEndsAt = [:]
        nextClaimAt = [:]
        state.phase = .countdown
        phaseEndsAt = now + MatchRules.countdown
        state.timeLeft = MatchRules.countdown
        return [.phase(.countdown)]
    }

    public mutating func tick(now: TimeInterval) -> [GameEvent] {
        var events: [GameEvent] = []
        if state.phase == .countdown, now >= phaseEndsAt {
            state.phase = .playing
            phaseEndsAt = now + MatchRules.duration
            events.append(.phase(.playing))
        }
        if state.phase == .playing {
            for i in state.players.indices {
                let id = state.players[i].id
                if let at = respawnAt[id] {
                    if now >= at {
                        respawnAt[id] = nil
                        shieldEndsAt[id] = now + MatchRules.spawnShield
                        state.players[i].health = MatchRules.maxHealth
                        events.append(.respawn(player: id))
                    }
                    state.players[i].respawnIn = max(0, at - now)
                }
                state.players[i].isShielded = now < (shieldEndsAt[id] ?? 0)
            }
            if now >= phaseEndsAt { events.append(finish()) }
        }
        if state.phase == .countdown || state.phase == .playing {
            state.timeLeft = max(0, phaseEndsAt - now)
        }
        return events
    }

    /// Applies a hit reported by the shooter's phone, unless the rules make it impossible.
    public mutating func claimHit(shooter: PlayerID, target: PlayerID, weapon: Weapon,
                                  headshot: Bool, now: TimeInterval) -> [GameEvent] {
        guard state.phase == .playing, shooter != target,
              state.player(shooter)?.isAlive == true,
              let victim = state.player(target), victim.isAlive else { return [] }

        let trigger = Trigger(player: shooter, weapon: weapon)
        let earliest = max(nextClaimAt[trigger] ?? now, now)
        guard earliest - now <= MatchRules.burstTolerance else { return [] }
        nextClaimAt[trigger] = earliest + weapon.interval

        guard now >= (shieldEndsAt[target] ?? 0) else { return [] }

        let damage = min(victim.health, weapon.damage(headshot: headshot))
        update(target) { $0.health -= damage }
        var events: [GameEvent] = [.hit(shooter: shooter, target: target, damage: damage, headshot: headshot)]
        guard state.player(target)?.isAlive == false else { return events }

        update(target) {
            $0.deaths += 1
            $0.respawnIn = MatchRules.respawnDelay
        }
        update(shooter) { $0.kills += 1 }
        respawnAt[target] = now + MatchRules.respawnDelay
        events.append(.kill(shooter: shooter, target: target, headshot: headshot))
        if state.player(shooter)?.kills == MatchRules.killLimit { events.append(finish()) }
        return events
    }

    private mutating func finish() -> GameEvent {
        state.phase = .finished
        state.timeLeft = 0
        return .phase(.finished)
    }

    private mutating func update(_ id: PlayerID, _ change: (inout PlayerState) -> Void) {
        guard let i = state.players.firstIndex(where: { $0.id == id }) else { return }
        change(&state.players[i])
    }
}
