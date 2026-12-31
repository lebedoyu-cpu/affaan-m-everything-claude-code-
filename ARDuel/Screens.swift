import GameCore
import RealityKit
import SwiftUI

// PLACEHOLDER interface: plain system controls until the visual design is approved.
// Screens only read GameModel, so restyling does not touch game logic.

struct RootView: View {
    @Environment(GameModel.self) private var game

    var body: some View {
        @Bindable var game = game
        Group {
            switch game.mode {
            case .menu: MenuView()
            case .browsing, .joining: BrowserView()
            case .room:
                if let ar = game.ar { BattleView(ar: ar) } else { LobbyView() }
            }
        }
        .alert("Ошибка", isPresented: Binding(get: { game.errorMessage != nil },
                                              set: { if !$0 { game.errorMessage = nil } })) {
            Button("OK") {}
        } message: {
            Text(game.errorMessage ?? "")
        }
    }
}

struct MenuView: View {
    @Environment(GameModel.self) private var game
    @AppStorage("playerName") private var name = ""

    var body: some View {
        Form {
            Section("Имя") { TextField("Игрок", text: $name) }
            Section {
                Button("Создать игру") { game.hostRoom(name: name) }
                Button("Найти игру") { game.browseRooms(name: name) }
                Button("Тренировка с дроном") { game.practice(name: name) }
            } footer: {
                Text("Играйте на открытом месте и следите за тем, что вокруг: людьми, мебелью, ступенями, дорогой.")
            }
        }
    }
}

struct BrowserView: View {
    @Environment(GameModel.self) private var game

    var body: some View {
        List {
            Section("Комнаты рядом") {
                if game.mode == .joining {
                    ProgressView("Подключение…")
                } else if game.rooms.isEmpty {
                    ProgressView("Поиск…")
                }
                ForEach(game.rooms, id: \.self) { room in
                    Button(room.displayName) { game.join(room) }.disabled(game.mode == .joining)
                }
            }
            Button("Назад", role: .cancel) { game.leave() }
        }
    }
}

struct LobbyView: View {
    @Environment(GameModel.self) private var game

    var body: some View {
        List {
            Section("Игроки (\(game.match.players.count)/\(MatchRules.maxPlayers))") {
                ForEach(game.match.players) { Text($0.name) }
            }
            if game.isHost {
                Button("Все в сборе") { game.beginSync() }
                    .disabled(game.match.players.count < MatchRules.minPlayers)
            } else {
                Text("Ждём хоста")
            }
            Button("Выйти", role: .destructive) { game.leave() }
        }
    }
}

struct BattleView: View {
    @Environment(GameModel.self) private var game
    let ar: ARController

    var body: some View {
        ZStack {
            ARContainer(ar: ar).ignoresSafeArea()
            VStack {
                HStack {
                    Button("Выйти") { game.leave() }.buttonStyle(.bordered)
                    Spacer()
                    if let hint = game.trackingHint { Text(hint).font(.footnote).padding(6).background(.regularMaterial) }
                }
                Spacer()
            }
            .padding()
            switch game.match.phase {
            case .lobby, .syncing: SyncPanel()
            case .countdown:
                Text("\(Int(game.match.timeLeft.rounded(.up)))").font(.largeTitle).padding().background(.regularMaterial)
            case .playing: HUDView()
            case .finished: ResultsPanel()
            }
        }
    }
}

struct SyncPanel: View {
    @Environment(GameModel.self) private var game

    var body: some View {
        VStack(spacing: 12) {
            Spacer()
            Text("Встаньте рядом и медленно водите телефонами по одному и тому же месту с предметами.")
            ForEach(game.match.players) { player in
                Label(player.name, systemImage: player.isSynced ? "checkmark.circle.fill" : "circle.dotted")
            }
            if game.isHost {
                Button("В бой") { game.startMatch() }.buttonStyle(.borderedProminent).disabled(!game.canStart)
            } else if game.isSynced {
                Text("Готово, ждём хоста")
            }
        }
        .padding()
        .frame(maxWidth: .infinity)
        .background(alignment: .bottom) { Color.clear.background(.regularMaterial).frame(height: 260).ignoresSafeArea() }
    }
}

struct HUDView: View {
    @Environment(GameModel.self) private var game
    @State private var showsHit = false
    @State private var showsDamage = false

    var body: some View {
        ZStack {
            Image(systemName: showsHit ? "xmark" : "plus")
                .foregroundStyle(showsHit && game.lastHitWasHeadshot ? .red : .white)
            if showsDamage {
                Image(systemName: "arrow.up").font(.largeTitle).foregroundStyle(.red)
                    .offset(y: -110)
                    .rotationEffect(.radians(Double(game.damageBearing)))
            }
            VStack {
                Text(Duration.seconds(game.match.timeLeft), format: .time(pattern: .minuteSecond))
                    .monospacedDigit()
                Text(game.match.ranking.map { "\($0.name) \($0.kills)" }.joined(separator: "   "))
                ForEach(Array(game.killFeed.enumerated()), id: \.offset) { Text($0.element).font(.caption) }
                Spacer()
                if let me = game.me { controls(me) }
            }
            .padding(.top, 44)
            .padding()
        }
        .onChange(of: game.hitsLanded) { showsHit = true }
        .onChange(of: game.hitsTaken) { showsDamage = true }
        .task(id: game.hitsLanded) { await hide($showsHit, after: .milliseconds(150)) }
        .task(id: game.hitsTaken) { await hide($showsDamage, after: .seconds(1)) }
    }

    @ViewBuilder
    private func controls(_ me: PlayerState) -> some View {
        if me.isAlive {
            VStack {
                if me.isShielded { Text("Щит") }
                ProgressView("Здоровье \(me.health)", value: Double(me.health), total: Double(MatchRules.maxHealth))
                Picker("Оружие", selection: Binding(get: { game.weapon }, set: { game.select($0) })) {
                    ForEach(Weapon.allCases, id: \.self) { Text($0.title).tag($0) }
                }
                .pickerStyle(.segmented)
                HStack {
                    Button(game.currentWeapon.isReloading ? "Зарядка…" : "Перезарядить") { game.reload() }
                    Spacer()
                    Text("\(game.currentWeapon.ammo)/\(game.weapon.magazine)").monospacedDigit()
                    Spacer()
                    Text("ОГОНЬ").padding(28).background(.red, in: Circle()).foregroundStyle(.white)
                        .gesture(DragGesture(minimumDistance: 0)
                            .onChanged { _ in game.pressTrigger() }
                            .onEnded { _ in game.releaseTrigger() })
                        .accessibilityAddTraits(.isButton)
                }
            }
            .padding()
            .background(.regularMaterial)
            .onDisappear { game.releaseTrigger() }
        } else {
            Text("Возрождение через \(Int(me.respawnIn.rounded(.up)))").padding().background(.regularMaterial)
        }
    }

    private func hide(_ flag: Binding<Bool>, after delay: Duration) async {
        guard (try? await Task.sleep(for: delay)) != nil else { return }
        flag.wrappedValue = false
    }
}

struct ResultsPanel: View {
    @Environment(GameModel.self) private var game

    var body: some View {
        VStack(spacing: 12) {
            Text(game.match.winner.map { "Победитель: \($0.name)" } ?? "Ничья").font(.title)
            ForEach(game.match.ranking) { Text("\($0.name)  \($0.kills) / \($0.deaths)") }
            if game.isHost { Button("Реванш") { game.startMatch() }.disabled(!game.canStart) }
        }
        .padding()
        .background(.regularMaterial)
    }
}

struct ARContainer: UIViewRepresentable {
    let ar: ARController

    func makeUIView(context: Context) -> ARView { ar.view }
    func updateUIView(_ view: ARView, context: Context) {}
}

extension Weapon {
    var title: String {
        switch self {
        case .blaster: return "Бластер"
        case .rifle: return "Автомат"
        case .railgun: return "Рельса"
        }
    }
}
