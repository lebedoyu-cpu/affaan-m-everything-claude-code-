import Foundation
import GameCore
@preconcurrency import MultipeerConnectivity

/// Serverless connection between nearby iPhones over Wi‑Fi / Bluetooth.
@MainActor
final class PeerNetwork: NSObject {
    enum Role { case host, client }

    var onRoomsChanged: (([MCPeerID]) -> Void)?
    var onConnected: ((MCPeerID) -> Void)?
    var onDisconnected: ((MCPeerID) -> Void)?
    var onPacket: ((Packet, MCPeerID) -> Void)?
    var onError: ((String) -> Void)?

    private(set) var hostPeer: MCPeerID?
    /// The host turns this off once the match begins.
    var acceptsPlayers = true

    // Must match NSBonjourServices in Info.plist.
    private static let service = "ar-duel"
    private let session: MCSession
    private let me: MCPeerID
    private var advertiser: MCNearbyServiceAdvertiser?
    private var browser: MCNearbyServiceBrowser?
    private var rooms: [MCPeerID] = []

    init(name: String) {
        me = MCPeerID(displayName: name)
        session = MCSession(peer: me, securityIdentity: nil, encryptionPreference: .required)
        super.init()
        session.delegate = self
    }

    func start(_ role: Role) {
        switch role {
        case .host:
            let advertiser = MCNearbyServiceAdvertiser(peer: me, discoveryInfo: nil, serviceType: Self.service)
            advertiser.delegate = self
            advertiser.startAdvertisingPeer()
            self.advertiser = advertiser
        case .client:
            let browser = MCNearbyServiceBrowser(peer: me, serviceType: Self.service)
            browser.delegate = self
            browser.startBrowsingForPeers()
            self.browser = browser
        }
    }

    func join(_ room: MCPeerID) {
        hostPeer = room
        browser?.invitePeer(room, to: session, withContext: nil, timeout: 15)
    }

    /// Hides the room and stops looking for others; existing connections stay.
    func stopDiscovery() {
        acceptsPlayers = false
        advertiser?.stopAdvertisingPeer()
        browser?.stopBrowsingForPeers()
    }

    func disconnect() {
        stopDiscovery()
        session.delegate = nil
        session.disconnect()
    }

    func send(_ message: GameMessage, to peers: [MCPeerID]? = nil, reliably: Bool = true) {
        send(.game(message), to: peers, reliably: reliably)
    }

    func send(_ packet: Packet, to peers: [MCPeerID]? = nil, reliably: Bool = true) {
        let targets = peers ?? session.connectedPeers
        guard !targets.isEmpty, let data = try? packet.encoded() else { return }
        // A failed send means the peer is dropping out, which arrives as a disconnect.
        try? session.send(data, toPeers: targets, with: reliably ? .reliable : .unreliable)
    }
}

// MultipeerConnectivity calls back on private queues; everything hops to main in arrival order.
extension PeerNetwork: MCSessionDelegate {
    nonisolated func session(_ session: MCSession, peer peerID: MCPeerID, didChange state: MCSessionState) {
        DispatchQueue.main.async {
            switch state {
            case .connected: self.onConnected?(peerID)
            case .notConnected: self.onDisconnected?(peerID)
            default: break
            }
        }
    }

    nonisolated func session(_ session: MCSession, didReceive data: Data, fromPeer peerID: MCPeerID) {
        guard let packet = Packet(data) else { return }
        DispatchQueue.main.async { self.onPacket?(packet, peerID) }
    }

    nonisolated func session(_ session: MCSession, didReceive stream: InputStream,
                             withName streamName: String, fromPeer peerID: MCPeerID) {}
    nonisolated func session(_ session: MCSession, didStartReceivingResourceWithName resourceName: String,
                             fromPeer peerID: MCPeerID, with progress: Progress) {}
    nonisolated func session(_ session: MCSession, didFinishReceivingResourceWithName resourceName: String,
                             fromPeer peerID: MCPeerID, at localURL: URL?, withError error: Error?) {}
}

extension PeerNetwork: MCNearbyServiceAdvertiserDelegate {
    nonisolated func advertiser(_ advertiser: MCNearbyServiceAdvertiser,
                                didReceiveInvitationFromPeer peerID: MCPeerID, withContext context: Data?,
                                invitationHandler: @escaping (Bool, MCSession?) -> Void) {
        DispatchQueue.main.async {
            let hasRoom = self.session.connectedPeers.count < MatchRules.maxPlayers - 1
            invitationHandler(self.acceptsPlayers && hasRoom, self.session)
        }
    }

    nonisolated func advertiser(_ advertiser: MCNearbyServiceAdvertiser,
                                didNotStartAdvertisingPeer error: Error) {
        DispatchQueue.main.async { self.onError?(error.localizedDescription) }
    }
}

extension PeerNetwork: MCNearbyServiceBrowserDelegate {
    nonisolated func browser(_ browser: MCNearbyServiceBrowser, foundPeer peerID: MCPeerID,
                             withDiscoveryInfo info: [String: String]?) {
        DispatchQueue.main.async {
            guard !self.rooms.contains(peerID) else { return }
            self.rooms.append(peerID)
            self.onRoomsChanged?(self.rooms)
        }
    }

    nonisolated func browser(_ browser: MCNearbyServiceBrowser, lostPeer peerID: MCPeerID) {
        DispatchQueue.main.async {
            self.rooms.removeAll { $0 == peerID }
            self.onRoomsChanged?(self.rooms)
        }
    }

    nonisolated func browser(_ browser: MCNearbyServiceBrowser, didNotStartBrowsingForPeers error: Error) {
        DispatchQueue.main.async { self.onError?(error.localizedDescription) }
    }
}
