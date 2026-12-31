import Foundation
import GameCore
import MultipeerConnectivity
import Observation
import UIKit

/// Ties network, AR and rules together and exposes what the screens show.
@MainActor
@Observable
final class GameModel {
    enum Mode { case menu, browsing, joining, room }

    private(set) var mode: Mode = .menu
    private(set) var rooms: [MCPeerID] = []
    private(set) var match = MatchState()
    private(set) var weapon: Weapon = .blaster
    private(set) var arsenal = GameModel.fullArsenal
    private(set) var trackingHint: String?
    private(set) var isSynced = false
    private(set) var isHost = false
    /// Increases on every hit; the HUD animates on change.
    private(set) var hitsLanded = 0
    private(set) var hitsTaken = 0
    private(set) var lastHitWasHeadshot = false
    /// Radians clockwise from straight ahead towards whoever hit us last.
    private(set) var damageBearing: Float = 0
    private(set) var killFeed: [KillEntry] = []
    /// Short message about our own kill.
    private(set) var banner: String?
    private(set) var killerName: String?
    /// Name of the shielded player in the crosshair: shots at them are wasted.
    private(set) var shieldedTarget: String?
    private(set) var matchLength: TimeInterval = 0
    private(set) var ar: ARController?
    var problem: Problem?

    struct KillEntry: Identifiable {
        let id = UUID()
        let text: String
    }

    enum Problem {
        case cameraDenied
        case other(String)
    }

    let myID = PlayerID()

    var me: PlayerState? { match.player(myID) }
    var currentWeapon: WeaponState { arsenal[weapon] ?? WeaponState(weapon) }
    var isPractice: Bool { droneID != nil }
    var canStart: Bool { isHost && match.canStart }

    private static var fullArsenal: [Weapon: WeaponState] {
        Dictionary(uniqueKeysWithValues: Weapon.allCases.map { ($0, WeaponState($0)) })
    }

    private struct Remote {
        var shown: Pose
        var latest: Pose
        var receivedAt: TimeInterval
    }

    @ObservationIgnored private var engine: MatchEngine?
    @ObservationIgnored private var network: PeerNetwork?
    @ObservationIgnored private var peers: [MCPeerID: PlayerID] = [:]
    @ObservationIgnored private var remotes: [PlayerID: Remote] = [:]
    @ObservationIgnored private var timer: Timer?
    @ObservationIgnored private var isTriggerHeld = false
    @ObservationIgnored private var lastTick: TimeInterval = 0
    @ObservationIgnored private var nextPoseAt: TimeInterval = 0
    @ObservationIgnored private var nextStateAt: TimeInterval = 0
    @ObservationIgnored private var bannerEndsAt: TimeInterval = 0
    private var droneID: PlayerID?
    @ObservationIgnored private var nextDroneShotAt: TimeInterval = 0
    @ObservationIgnored private let effects = Effects()

    private var now: TimeInterval { ProcessInfo.processInfo.systemUptime }

    /// 0…1 while the current weapon reloads.
    var reloadProgress: Double? {
        currentWeapon.reloadEndsAt.map { min(max(1 - ($0 - now) / weapon.reloadTime, 0), 1) }
    }

    // MARK: Menu and room

    func hostRoom(name: String) {
        guard checkSupport() else { return }
        let name = PlayerName.sanitized(name)
        isHost = true
        openNetwork(name: name, role: .host)
        var engine = MatchEngine()
        engine.addPlayer(id: myID, name: name)
        self.engine = engine
        mode = .room
        publishState()
    }

    func browseRooms(name: String) {
        guard checkSupport() else { return }
        openNetwork(name: PlayerName.sanitized(name), role: .client)
        mode = .browsing
    }

    func join(_ room: MCPeerID) {
        mode = .joining
        network?.join(room)
    }

    /// Solo game against a drone; needs only one phone.
    func practice(name: String) {
        guard checkSupport() else { return }
        isHost = true
        let drone = PlayerID()
        droneID = drone
        var engine = MatchEngine()
        engine.addPlayer(id: myID, name: PlayerName.sanitized(name))
        engine.addPlayer(id: drone, name: "Дрон")
        engine.setSynced(drone, true)
        self.engine = engine
        mode = .room
        beginSync()
    }

    func beginSync() {
        network?.stopDiscovery()
        runEngine { engine, _ in engine.beginSync() }
    }

    func startMatch() { runEngine { $0.start(now: $1) } }

    func leave() {
        timer?.invalidate()
        timer = nil
        network?.disconnect()
        network = nil
        ar?.stop()
        ar = nil
        engine = nil
        droneID = nil
        peers = [:]
        remotes = [:]
        rooms = []
        killFeed = []
        banner = nil
        killerName = nil
        shieldedTarget = nil
        matchLength = 0
        match = MatchState()
        isHost = false
        isSynced = false
        isTriggerHeld = false
        trackingHint = nil
        mode = .menu
        UIApplication.shared.isIdleTimerDisabled = false
    }

    private func checkSupport() -> Bool {
        if !ARController.isSupported { problem = .other("Этот iPhone не поддерживает AR.") }
        return ARController.isSupported
    }

    private func fail(_ message: String) {
        leave()
        problem = .other(message)
    }

    // MARK: Network

    private func openNetwork(name: String, role: PeerNetwork.Role) {
        let network = PeerNetwork(name: name)
        self.network = network
        network.onRoomsChanged = { [weak self] in self?.rooms = $0 }
        network.onError = { [weak self] in self?.fail($0) }
        network.onPacket = { [weak self] in self?.receive($0, from: $1) }
        network.onConnected = { [weak self] peer in
            guard let self else { return }
            self.network?.send(.hello(id: self.myID, name: name), to: [peer])
            if peer == self.network?.hostPeer {
                self.network?.stopDiscovery()
                self.mode = .room
            }
        }
        network.onDisconnected = { [weak self] in self?.peerLeft($0) }
        network.start(role)
    }

    private func peerLeft(_ peer: MCPeerID) {
        if !isHost, peer == network?.hostPeer {
            fail(mode == .joining ? "Не удалось войти в комнату." : "Связь с хостом потеряна.")
            return
        }
        guard let id = peers.removeValue(forKey: peer) else { return }
        remotes[id] = nil
        ar?.hideAvatar(id)
        runEngine { engine, _ in engine.removePlayer(id) }
    }

    private func receive(_ packet: Packet, from peer: MCPeerID) {
        switch packet {
        case .arCollaboration(let data): ar?.receiveCollaboration(data)
        case .game(let message): receive(message, from: peer)
        }
    }

    private func receive(_ message: GameMessage, from peer: MCPeerID) {
        let isFromHost = !isHost && peer == network?.hostPeer
        switch message {
        case .hello(let id, let name):
            // One identity per connection: nobody can speak for another player.
            guard peers[peer] == nil, id != myID, !peers.values.contains(id) else { return }
            peers[peer] = id
            runEngine { engine, _ in
                engine.addPlayer(id: id, name: PlayerName.sanitized(name))
                return []
            }
        case .pose(let pose):
            guard let id = peers[peer] else { return }
            remotes[id] = Remote(shown: remotes[id]?.shown ?? pose, latest: pose, receivedAt: now)
        case .shot(let weapon, let from, let to):
            ar?.showShot(weapon, from: from, to: to)
            effects.shot(weapon, isMine: false)
        case .synced:
            guard let id = peers[peer] else { return }
            runEngine { engine, _ in
                engine.setSynced(id, true)
                return []
            }
        case .claim(let target, let weapon, let headshot):
            guard let shooter = peers[peer] else { return }
            runEngine { $0.claimHit(shooter: shooter, target: target, weapon: weapon, headshot: headshot, now: $1) }
        case .state(let state):
            if isFromHost { apply(state) }
        case .event(let event):
            if isFromHost { handle(event) }
        }
    }

    // MARK: Rules (host)

    /// Runs a rules change and tells everyone about it. Does nothing on clients.
    private func runEngine(_ change: (inout MatchEngine, TimeInterval) -> [GameEvent]) {
        guard var engine else { return }
        let events = change(&engine, now)
        self.engine = engine
        publishState()
        broadcast(events)
    }

    private func publishState() {
        guard let state = engine?.state else { return }
        nextStateAt = now + 0.2
        network?.send(.state(state))
        apply(state)
    }

    private func broadcast(_ events: [GameEvent]) {
        for event in events {
            network?.send(.event(event))
            handle(event)
        }
    }

    // MARK: State and events (everyone)

    private func apply(_ state: MatchState) {
        if state.phase == .playing { matchLength = MatchRules.duration - state.timeLeft }
        match = state
        if state.phase == .syncing, ar == nil { startAR() }
    }

    private func handle(_ event: GameEvent) {
        switch event {
        case .hit(let shooter, let target, _, let headshot):
            if shooter == myID {
                hitsLanded += 1
                lastHitWasHeadshot = headshot
                effects.hitLanded()
            }
            if target == myID {
                hitsTaken += 1
                if let pose = ar?.localPose, let enemy = remotes[shooter]?.shown {
                    damageBearing = pose.bearing(to: enemy.position)
                }
                effects.hitTaken()
            }
        case .kill(let shooter, let target, let headshot):
            let names = [shooter, target].map { match.player($0)?.name ?? "?" }
            addToFeed("\(names[0]) → \(names[1])")
            if shooter == myID { show(banner: (headshot ? "В голову: " : "Убийство: ") + names[1]) }
            if target == myID {
                killerName = names[0]
                isTriggerHeld = false
            }
        case .respawn(let player):
            if player == myID { arsenal = Self.fullArsenal }
        case .phase(let phase):
            isTriggerHeld = false
            if phase == .countdown {
                arsenal = Self.fullArsenal
                killFeed = []
            }
        }
    }

    // Names are never declined or given a gender: "A → B", not "A killed B".
    private func addToFeed(_ text: String) {
        let entry = KillEntry(text: text)
        killFeed = Array((killFeed + [entry]).suffix(3))
        DispatchQueue.main.asyncAfter(deadline: .now() + 4) { [weak self] in
            self?.killFeed.removeAll { $0.id == entry.id }
        }
    }

    private func show(banner text: String) {
        banner = text
        bannerEndsAt = now + 1.5
    }

    // MARK: AR

    private func startAR() {
        let ar = ARController(placesArena: isHost)
        self.ar = ar
        ar.onCollaborationData = { [weak self] data, critical in
            self?.network?.send(.arCollaboration(data), reliably: critical)
        }
        ar.onTrackingHint = { [weak self] in self?.trackingHint = $0 }
        ar.onFailure = { [weak self] failure in
            self?.leave()
            switch failure {
            case .cameraDenied: self?.problem = .cameraDenied
            case .other(let message): self?.problem = .other(message)
            }
        }
        ar.onArenaReady = { [weak self] in
            guard let self else { return }
            self.isSynced = true
            if self.isHost {
                self.runEngine { engine, _ in
                    engine.setSynced(self.myID, true)
                    return []
                }
            } else if let host = self.network?.hostPeer {
                self.network?.send(.synced, to: [host])
            }
        }
        ar.run()
        UIApplication.shared.isIdleTimerDisabled = true

        lastTick = now
        let timer = Timer(timeInterval: 1.0 / 60, repeats: true) { [weak self] _ in
            MainActor.assumeIsolated { self?.tick() }
        }
        RunLoop.main.add(timer, forMode: .common)
        self.timer = timer
    }

    private func tick() {
        let now = self.now
        let elapsed = Float(now - lastTick)
        lastTick = now

        if var engine {
            let events = engine.tick(now: now)
            self.engine = engine
            if !events.isEmpty || now >= nextStateAt { publishState() }
            broadcast(events)
        }
        if let end = arsenal[weapon]?.reloadEndsAt, now >= end { arsenal[weapon]?.finishReload(now: now) }
        updateDrone(now: now)

        if now >= nextPoseAt, let pose = ar?.localPose {
            nextPoseAt = now + 1.0 / 20
            network?.send(.pose(pose), reliably: false)
        }
        for (id, remote) in remotes {
            let shown = remote.shown.approaching(remote.latest, fraction: elapsed * 15)
            remotes[id]?.shown = shown
            if isTargetable(id, remote, now: now) {
                ar?.showAvatar(id, pose: shown, shape: shape(of: id),
                               isShielded: match.player(id)?.isShielded == true)
            } else {
                ar?.hideAvatar(id)
            }
        }
        if banner != nil, now >= bannerEndsAt { banner = nil }
        let isFighting = match.phase == .playing && me?.isAlive == true
        ar?.holdGun(isFighting ? weapon : nil)
        let shielded = isFighting ? findShieldedTarget() : nil
        if shielded != shieldedTarget { shieldedTarget = shielded }
        if isTriggerHeld, weapon.isAutomatic { fire() }
    }

    /// Alive and recently heard from; a stale pose would mean shooting at a ghost.
    private func isTargetable(_ id: PlayerID, _ remote: Remote, now: TimeInterval) -> Bool {
        match.player(id)?.isAlive == true && now - remote.receivedAt < 1
    }

    private func shape(of id: PlayerID) -> TargetShape { id == droneID ? .drone : .human }

    // MARK: Shooting

    func pressTrigger() {
        guard !isTriggerHeld else { return }
        isTriggerHeld = true
        fire()
    }

    func releaseTrigger() { isTriggerHeld = false }

    func select(_ weapon: Weapon) {
        self.weapon = weapon
        // A reload keeps running in the holster.
        arsenal[weapon]?.finishReload(now: now)
    }

    func reload() { arsenal[weapon]?.reload(now: now) }

    private func findShieldedTarget() -> String? {
        // Costs nothing outside the two seconds after somebody respawns.
        let shielded = match.players.filter { $0.isShielded && $0.isAlive && $0.id != myID }
        guard !shielded.isEmpty, let pose = ar?.localPose,
              let ray = Ray(origin: pose.position, direction: pose.forward) else { return nil }
        return shielded.first { player in
            remotes[player.id].map { shape(of: player.id).hit(by: ray, pose: $0.shown) != nil } ?? false
        }?.name
    }

    private func fire() {
        guard match.phase == .playing, me?.isAlive == true, let ar, let pose = ar.localPose,
              let ray = Ray(origin: pose.position, direction: pose.forward),
              arsenal[weapon]?.fire(now: now) == true else { return }

        let wall = ar.wallDistance(along: ray)
        var best: (id: PlayerID, hit: RayHit)?
        for (id, remote) in remotes where isTargetable(id, remote, now: now) {
            guard let hit = shape(of: id).hit(by: ray, pose: remote.shown) else { continue }
            // Planes wobble by a few centimetres, so someone right at a wall still counts.
            if let wall, wall < hit.distance - 0.4 { continue }
            if hit.distance < best?.hit.distance ?? .infinity { best = (id, hit) }
        }

        let end = ray.point(at: best?.hit.distance ?? wall ?? 15)
        // From the barrel of the gun held at the lower right.
        let right = pose.heading.map { Vec3(-$0.z, 0, $0.x) } ?? .zero
        let muzzle = pose.position + pose.forward * 0.45 + right * 0.07 - Vec3(0, 0.1, 0)
        ar.showShot(weapon, from: muzzle, to: end)
        ar.recoil(weapon)
        network?.send(.shot(weapon: weapon, from: muzzle, to: end), reliably: false)
        effects.shot(weapon, isMine: true)

        guard let best else { return }
        if isHost {
            runEngine {
                $0.claimHit(shooter: myID, target: best.id, weapon: weapon, headshot: best.hit.isHeadshot, now: $1)
            }
        } else if let host = network?.hostPeer {
            network?.send(.claim(target: best.id, weapon: weapon, headshot: best.hit.isHeadshot), to: [host])
        }
    }

    // MARK: Practice drone

    private func updateDrone(now: TimeInterval) {
        guard let droneID, isSynced else { return }
        let angle = Float(now.truncatingRemainder(dividingBy: 2 * .pi / 0.4)) * 0.4
        let position = Vec3(cos(angle) * 2.5, 0.2 + sin(angle * 3) * 0.3, sin(angle) * 2.5)
        let target = ar?.localPose?.position ?? .zero
        let pose = Pose(position: position, forward: target - position)
        remotes[droneID] = Remote(shown: pose, latest: pose, receivedAt: now)

        guard match.phase == .playing, match.player(droneID)?.isAlive == true, me?.isAlive == true else {
            nextDroneShotAt = now + 2
            return
        }
        guard now >= nextDroneShotAt else { return }
        nextDroneShotAt = now + 1.4
        let hits = Float.random(in: 0..<1) < 0.35
        ar?.showShot(.blaster, from: position, to: target + (hits ? .zero : Vec3(0.5, 0.3, 0.5)))
        effects.shot(.blaster, isMine: false)
        if hits {
            runEngine { $0.claimHit(shooter: droneID, target: myID, weapon: .blaster, headshot: false, now: $1) }
        }
    }
}

#if DEBUG && targetEnvironment(simulator)
extension GameModel {
    /// Fills the model with sample data so a screen can be shown without AR or other phones.
    func showDemo(_ screen: String) {
        let rival = PlayerState(id: PlayerID(), name: "Макс", kills: 3, deaths: 4, isSynced: true)
        var mine = PlayerState(id: myID, name: "Алекс", health: 72, kills: 4, deaths: 3, isSynced: true)
        mode = .room
        isHost = true
        match.timeLeft = 192
        switch screen {
        case "browser":
            rooms = ["Алекс", "Денис"].map { MCPeerID(displayName: $0) }
            mode = .browsing
            return
        case "lobby": match.phase = .lobby
        case "sync": match.phase = .syncing
        case "countdown":
            match.phase = .countdown
            match.timeLeft = 3
        case "hud":
            match.phase = .playing
            addToFeed("Алекс → Макс")
        case "damage":
            match.phase = .playing
            mine.health = 24
            damageBearing = .pi / 2
            arsenal[.blaster] = WeaponState(.blaster)
            _ = arsenal[.blaster]?.fire(now: now)
            reload()
            Timer.scheduledTimer(withTimeInterval: 0.5, repeats: true) { [weak self] _ in
                MainActor.assumeIsolated { self?.hitsTaken += 1 }
            }
        case "dead":
            match.phase = .playing
            mine.health = 0
            mine.respawnIn = 4
            killerName = "Макс"
        case "results":
            match.phase = .finished
            matchLength = 266
        case "error":
            mode = .menu
            problem = .cameraDenied
            return
        default:
            mode = .menu
            return
        }
        match.players = [mine, rival]
        if match.phase != .lobby { ar = ARController(placesArena: true) }
    }
}
#endif
