import Foundation

public enum GameMessage: Codable, Equatable, Sendable {
    // Any phone → everyone
    case hello(id: PlayerID, name: String)
    case pose(Pose)
    case shot(weapon: Weapon, from: Vec3, to: Vec3)
    // Client → host
    case synced
    case claim(target: PlayerID, weapon: Weapon, headshot: Bool)
    // Host → clients
    case state(MatchState)
    case event(GameEvent)
}

/// One network packet: game messages share the connection with ARKit's opaque map data.
public enum Packet: Equatable, Sendable {
    case game(GameMessage)
    case arCollaboration(Data)

    public func encoded() throws -> Data {
        switch self {
        case .game(let message): return try Data([0]) + JSONEncoder().encode(message)
        case .arCollaboration(let data): return Data([1]) + data
        }
    }

    public init?(_ data: Data) {
        switch data.first {
        case 0:
            guard let message = try? JSONDecoder().decode(GameMessage.self, from: Data(data.dropFirst()))
            else { return nil }
            self = .game(message)
        case 1: self = .arCollaboration(Data(data.dropFirst()))
        default: return nil
        }
    }
}

public enum PlayerName {
    /// Fits a name into what Bonjour accepts (1–63 UTF-8 bytes) and what the HUD can show.
    public static func sanitized(_ raw: String) -> String {
        var name = String(raw.trimmingCharacters(in: .whitespacesAndNewlines).prefix(16))
        while name.utf8.count > 63 { name.removeLast() }
        return name.isEmpty ? "Игрок" : name
    }
}
