import GameCore
import SwiftUI

struct RootView: View {
    @Environment(GameModel.self) private var game
    @Environment(\.openURL) private var openURL

    var body: some View {
        ZStack {
            Color.ground.ignoresSafeArea()
            switch game.mode {
            case .menu: MenuView()
            case .browsing, .joining: BrowserView()
            case .room:
                if let ar = game.ar { BattleView(ar: ar) } else { LobbyView() }
            }
            if let problem = game.problem { dialog(for: problem) }
        }
        .preferredColorScheme(.dark)
    }

    @ViewBuilder
    private func dialog(for problem: GameModel.Problem) -> some View {
        switch problem {
        case .cameraDenied:
            GameDialog(title: "Нет доступа к камере",
                       message: "Без камеры игра не видит комнату и соперников. Включите доступ в Настройках.") {
                Button("Открыть Настройки") {
                    game.problem = nil
                    if let url = URL(string: UIApplication.openSettingsURLString) { openURL(url) }
                }
                .buttonStyle(.game(.main))
                Button("Закрыть") { game.problem = nil }.buttonStyle(.game(.plain))
            }
        case .other(let message):
            GameDialog(title: "Не получилось", message: message) {
                Button("Закрыть") { game.problem = nil }.buttonStyle(.game(.main))
            }
        }
    }
}

struct MenuView: View {
    @Environment(GameModel.self) private var game
    @AppStorage("playerName") private var name = ""

    var body: some View {
        VStack(alignment: .leading, spacing: 10) {
            Image("Armor").resizable().scaledToFit()
                .frame(maxWidth: .infinity, maxHeight: .infinity)
                .mask(LinearGradient(stops: [.init(color: .black, location: 0.6), .init(color: .clear, location: 1)],
                                     startPoint: .top, endPoint: .bottom))
                .accessibilityHidden(true)
            Text("AR Duel").font(.game(52, .bold)).accessibilityAddTraits(.isHeader)
            Text("Имя в игре").font(.game(15)).foregroundStyle(Color.inkDim)
            TextField("Имя в игре", text: $name, prompt: Text("Игрок").foregroundStyle(Color.inkDim))
                .font(.game(18))
                .autocorrectionDisabled()
                .submitLabel(.done)
                .padding(.horizontal, 14)
                .frame(height: 50)
                .background(Color.panel, in: RoundedRectangle(cornerRadius: 4))
                .overlay { RoundedRectangle(cornerRadius: 4).strokeBorder(Color.rule) }
                .padding(.bottom, 8)
            Button("Создать игру") { game.hostRoom(name: name) }.buttonStyle(.game(.main))
            Button("Найти игру") { game.browseRooms(name: name) }.buttonStyle(.game(.plain))
            Button("Тренировка с дроном") { game.practice(name: name) }.buttonStyle(.game(.plain))
        }
        .foregroundStyle(Color.ink)
        .padding(20)
    }
}

/// Title, scrolling content and buttons pinned to the bottom.
private struct PageLayout<Content: View, Footer: View>: View {
    let title: String
    let subtitle: String
    @ViewBuilder let content: Content
    @ViewBuilder let footer: Footer

    var body: some View {
        VStack(spacing: 10) {
            ScrollView {
                VStack(alignment: .leading, spacing: 0) {
                    Text(title).font(.game(34, .bold)).accessibilityAddTraits(.isHeader)
                    Text(subtitle).font(.game(17)).foregroundStyle(Color.inkDim).padding(.top, 6).padding(.bottom, 24)
                    content
                }
                .frame(maxWidth: .infinity, alignment: .leading)
                .padding(.top, 24)
            }
            footer
        }
        .foregroundStyle(Color.ink)
        .padding(.horizontal, 20)
        .padding(.bottom, 12)
    }
}

struct BrowserView: View {
    @Environment(GameModel.self) private var game

    var body: some View {
        PageLayout(title: "Игры рядом",
                   subtitle: game.mode == .joining ? "Подключаемся…" : "Ищем по Wi-Fi и Bluetooth.") {
            ForEach(Array(game.rooms.enumerated()), id: \.element) { index, room in
                HStack {
                    Text(room.displayName).font(.game(20, .semibold)).lineLimit(1)
                    Spacer()
                    Button("Войти") { game.join(room) }
                        .buttonStyle(.game(index == 0 ? .main : .plain))
                        .frame(width: 96)
                        .disabled(game.mode == .joining)
                }
                .frame(minHeight: 76)
                .overlay(alignment: .bottom) { Color.rule.frame(height: 1) }
            }
            Text("Не видно друга? Включите у обоих Wi-Fi и Bluetooth и разрешите приложению доступ к локальной сети.")
                .font(.game(17)).foregroundStyle(Color.inkDim).padding(.top, 28)
        } footer: {
            Button("Назад") { game.leave() }.buttonStyle(.game(.text))
        }
    }
}

struct LobbyView: View {
    @Environment(GameModel.self) private var game

    private var hostName: String { game.match.players.first?.name ?? "" }
    private var count: Int { game.match.players.count }

    var body: some View {
        PageLayout(title: hostName.isEmpty ? "Входим…" : "Комната: \(hostName)",
                   subtitle: game.isHost ? "Открыта для игроков рядом. Мест занято: \(count) из \(MatchRules.maxPlayers)."
                                         : "Вы в игре. Матч начнёт хост.") {
            // The host is always the first to be added.
            ForEach(Array(game.match.players.enumerated()), id: \.element.id) { index, player in
                InfoRow(title: player.name,
                        value: index == 0 ? "Хост" : player.id == game.myID ? "Вы" : "На связи")
            }
            ForEach(count..<max(count, MatchRules.maxPlayers), id: \.self) { _ in
                InfoRow(title: "Свободно", titleColor: .inkDim)
            }
            VStack(spacing: 0) {
                InfoRow(title: "Время матча", value: "\(Int(MatchRules.duration / 60)) минут", titleColor: .inkDim, valueColor: .ink)
                InfoRow(title: "Победа", value: "\(MatchRules.killLimit) убийств", titleColor: .inkDim, valueColor: .ink)
                InfoRow(title: "Возрождение", value: "\(Int(MatchRules.respawnDelay)) секунд", titleColor: .inkDim, valueColor: .ink)
            }
            .padding(.top, 28)
            Text("Освободите место").font(.game(20, .bold)).padding(.top, 28)
            Text("Играйте подальше от лестниц, стекла и дороги. Смотрите под ноги, а не только в экран.")
                .font(.game(17)).foregroundStyle(Color.inkSoft).padding(.top, 4)
        } footer: {
            if game.isHost {
                Button("Все в сборе") { game.beginSync() }.buttonStyle(.game(.main)).disabled(count < MatchRules.minPlayers)
            }
            Button("Выйти") { game.leave() }.buttonStyle(.game(.text))
        }
    }
}
