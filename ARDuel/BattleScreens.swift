import GameCore
import RealityKit
import SwiftUI

/// Everything drawn over the camera.
struct BattleView: View {
    @Environment(GameModel.self) private var game
    @State private var asksToLeave = false
    let ar: ARController

    var body: some View {
        ZStack {
            ARContainer(ar: ar).ignoresSafeArea()
            switch game.match.phase {
            case .lobby, .syncing: SyncPanel()
            case .countdown: CountdownPanel()
            case .playing:
                if game.me?.isAlive == false { RespawnPanel() } else { HUDView() }
            case .finished: ResultsPanel()
            }
            if game.match.phase != .finished { topBar }
            if asksToLeave { leaveDialog }
        }
        .foregroundStyle(Color.ink)
    }

    private var topBar: some View {
        VStack(alignment: .trailing, spacing: 6) {
            HStack {
                Button { asksToLeave = true } label: {
                    Image(systemName: "xmark").font(.system(size: 18, weight: .medium)).frame(width: 46, height: 46)
                        .background(Color.hud, in: RoundedRectangle(cornerRadius: 4))
                }
                .accessibilityLabel("Выйти из матча")
                Spacer()
            }
            .overlay { if game.match.phase == .playing, game.me?.isAlive == true { ScoreBar().padding(.horizontal, 52) } }
            if let hint = game.trackingHint { HUDLabel(text: hint, size: 16).frame(maxWidth: .infinity) }
            ForEach(game.killFeed) { HUDLabel(text: $0.text, size: 16) }
            Spacer()
        }
        .padding(.horizontal, 16)
        .padding(.top, 6)
    }

    private var leaveDialog: some View {
        let consequence = game.isPractice ? "Тренировка закончится."
            : game.isHost ? "Вернуться в эту игру не получится. Вы хост, поэтому матч закончится для всех."
            : "Вернуться в эту игру не получится."
        return GameDialog(title: "Выйти из матча?", message: consequence) {
            Button("Остаться") { asksToLeave = false }.buttonStyle(.game(.main))
            Button("Выйти") { game.leave() }.buttonStyle(.game(.plain))
        }
    }
}

/// Our score, the clock and the strongest opponent.
private struct ScoreBar: View {
    @Environment(GameModel.self) private var game

    var body: some View {
        HStack(spacing: 0) {
            if let me = game.me { cell("\(me.name) \(me.kills)") }
            Color.rule.frame(width: 1)
            Text(Duration.seconds(game.match.timeLeft), format: .time(pattern: .minuteSecond))
                .font(.game(22, .bold)).monospacedDigit().fixedSize().padding(.horizontal, 12)
            Color.rule.frame(width: 1)
            if let rival = game.match.ranking.first(where: { $0.id != game.myID }) { cell("\(rival.name) \(rival.kills)") }
        }
        .frame(height: 46)
        .background(Color.hud, in: RoundedRectangle(cornerRadius: 4))
    }

    private func cell(_ text: String) -> some View {
        Text(text).font(.game(18, .semibold)).lineLimit(1).truncationMode(.middle).padding(.horizontal, 12)
    }
}

private struct SyncPanel: View {
    @Environment(GameModel.self) private var game

    private var pending: [String] { game.match.players.filter { !$0.isSynced }.map(\.name) }

    var body: some View {
        VStack(spacing: 0) {
            ScanFrame().stroke(Color.ink, lineWidth: 3).frame(width: 220, height: 200)
                .frame(maxHeight: .infinity).accessibilityHidden(true)
            VStack(alignment: .leading, spacing: 0) {
                Text(game.isPractice ? "Осмотрите комнату" : "Сканируйте одно место").font(.game(28, .bold))
                Text(game.isPractice ? "Медленно ведите телефоном по стенам и предметам."
                                     : "Встаньте рядом и медленно ведите телефонами по предметам.")
                    .font(.game(17)).foregroundStyle(Color.inkSoft).padding(.top, 6).padding(.bottom, 12)
                ForEach(game.match.players) { player in
                    InfoRow(title: player.name, value: player.isSynced ? "Готово" : "Сканирует",
                            valueColor: player.isSynced ? .ink : .inkDim)
                }
                Group {
                    if game.isHost {
                        Button(pending.isEmpty ? "В бой" : "Ждём: \(pending.joined(separator: ", "))") { game.startMatch() }
                            .buttonStyle(.game(.main)).disabled(!game.canStart)
                    } else {
                        Text(game.isSynced ? "Готово. Матч начнёт хост." : "Продолжайте сканировать")
                            .font(.game(18, .semibold)).foregroundStyle(Color.inkDim).frame(maxWidth: .infinity, minHeight: 54)
                    }
                }
                .lineLimit(1)
                .padding(.top, 16)
            }
            .padding(20)
            .background { Color.ground.opacity(0.94).ignoresSafeArea() }
        }
    }
}

/// Four corner brackets.
private struct ScanFrame: Shape {
    func path(in r: CGRect) -> Path {
        let arm: CGFloat = 40
        var path = Path()
        for (x, dx) in [(r.minX, arm), (r.maxX, -arm)] {
            for (y, dy) in [(r.minY, arm), (r.maxY, -arm)] {
                path.move(to: CGPoint(x: x, y: y + dy))
                path.addLine(to: CGPoint(x: x, y: y))
                path.addLine(to: CGPoint(x: x + dx, y: y))
            }
        }
        return path
    }
}

private struct CountdownPanel: View {
    @Environment(GameModel.self) private var game

    var body: some View {
        ZStack {
            Color.ground.opacity(0.5).ignoresSafeArea()
            VStack(spacing: 0) {
                Text(game.isPractice ? "Приготовьтесь" : "Разойдитесь").font(.game(22, .semibold))
                Text("\(max(1, Int(game.match.timeLeft.rounded(.up))))").font(.game(220, .bold)).monospacedDigit()
            }
            VStack {
                Spacer()
                Text("\(Int(MatchRules.duration / 60)) минут или \(MatchRules.killLimit) убийств").font(.game(18)).padding(.bottom, 24)
            }
        }
    }
}

private struct RespawnPanel: View {
    @Environment(GameModel.self) private var game

    var body: some View {
        ZStack {
            Color.ground.opacity(0.8).ignoresSafeArea()
            VStack(spacing: 6) {
                if let killer = game.killerName { Text("Попадание: \(killer)").font(.game(20)).foregroundStyle(Color.inkSoft) }
                Text("Возрождение через").font(.game(26, .bold))
                Text("\(max(1, Int((game.me?.respawnIn ?? 0).rounded(.up))))").font(.game(170, .bold)).monospacedDigit()
                Text("Отойдите в другое место. После возрождения щит держится \(Int(MatchRules.spawnShield)) секунды.")
                    .font(.game(17)).foregroundStyle(Color.inkSoft).multilineTextAlignment(.center)
            }
            .padding(20)
        }
    }
}

private struct ResultsPanel: View {
    @Environment(GameModel.self) private var game

    var body: some View {
        ZStack {
            Color.ground.opacity(0.88).ignoresSafeArea()
            VStack(alignment: .leading, spacing: 10) {
                Spacer()
                Text("Матч окончен, \(Text(Duration.seconds(game.matchLength), format: .time(pattern: .minuteSecond)))")
                    .font(.game(17)).foregroundStyle(Color.inkSoft)
                Text(game.match.winner.map { "Победа: \($0.name)" } ?? "Ничья")
                    .font(.game(46, .bold)).lineLimit(1).minimumScaleFactor(0.5).padding(.bottom, 24)
                Grid(horizontalSpacing: 20, verticalSpacing: 14) {
                    GridRow {
                        Text("Игрок").frame(maxWidth: .infinity, alignment: .leading)
                        Text("Убийства").gridColumnAlignment(.trailing)
                        Text("Смерти").gridColumnAlignment(.trailing)
                    }
                    .font(.game(15)).foregroundStyle(Color.inkSoft)
                    ForEach(game.match.ranking) { player in
                        Color.rule.frame(height: 1).gridCellColumns(3)
                        GridRow {
                            Text(player.name).lineLimit(1).frame(maxWidth: .infinity, alignment: .leading)
                            Text("\(player.kills)").monospacedDigit()
                            Text("\(player.deaths)").monospacedDigit()
                        }
                        .font(.game(20, player.id == game.match.winner?.id ? .bold : .medium))
                    }
                }
                Spacer()
                Spacer()
                if game.isHost {
                    Button("Реванш") { game.startMatch() }.buttonStyle(.game(.main)).disabled(!game.canStart)
                } else {
                    Text("Реванш начинает хост").font(.game(18)).foregroundStyle(Color.inkDim).frame(maxWidth: .infinity)
                }
                Button("Выйти") { game.leave() }.buttonStyle(.game(.text))
            }
            .padding(20)
        }
    }
}

// MARK: - Fighting

struct HUDView: View {
    @Environment(GameModel.self) private var game
    @State private var showsHit = false
    @State private var showsDamage = false

    var body: some View {
        ZStack {
            LinearGradient(colors: [.clear, .ground.opacity(0.94)], startPoint: UnitPoint(x: 0.5, y: 0.65), endPoint: .bottom)
                .ignoresSafeArea()
            if showsDamage {
                Rectangle().stroke(Color.signal, lineWidth: 60).blur(radius: 28).opacity(0.8).ignoresSafeArea()
            }
            // The aim point is the centre of the whole screen, not of the safe area.
            aim.frame(maxWidth: .infinity, maxHeight: .infinity).ignoresSafeArea()
            VStack {
                Spacer()
                if let me = game.me { controls(me) }
            }
            .padding(20)
        }
        .onChange(of: game.hitsLanded) { showsHit = true }
        .onChange(of: game.hitsTaken) { showsDamage = true }
        .task(id: game.hitsLanded) { await hide($showsHit, after: .milliseconds(200)) }
        .task(id: game.hitsTaken) { await hide($showsDamage, after: .seconds(1)) }
        .onDisappear { game.releaseTrigger() }
    }

    private var aim: some View {
        ZStack {
            Crosshair()
            if showsHit { HitMark(isHeadshot: game.lastHitWasHeadshot) }
            if showsDamage { DamageArc().rotationEffect(.radians(Double(game.damageBearing))) }
            if let message { HUDLabel(text: message).offset(y: 130) }
        }
        .allowsHitTesting(false)
    }

    private var message: String? {
        if let banner = game.banner { return banner }
        if showsDamage { return damageText }
        if let name = game.shieldedTarget { return "\(name) под щитом" }
        return game.me?.isShielded == true ? "Вы под щитом" : nil
    }

    private var damageText: String {
        switch game.damageBearing {
        case -.pi / 4 ... .pi / 4: return "Стреляют спереди"
        case .pi / 4 ... 3 * .pi / 4: return "Стреляют справа"
        case -3 * .pi / 4 ... -.pi / 4: return "Стреляют слева"
        default: return "Стреляют сзади"
        }
    }

    private func controls(_ me: PlayerState) -> some View {
        HStack(alignment: .bottom, spacing: 20) {
            VStack(alignment: .leading, spacing: 12) {
                HStack(alignment: .bottom) {
                    HStack(alignment: .firstTextBaseline, spacing: 5) {
                        Text("\(game.currentWeapon.ammo)").font(.game(56, .semibold)).monospacedDigit()
                        Text("/ \(game.weapon.magazine)").font(.game(20)).foregroundStyle(Color.inkSoft)
                    }
                    .fixedSize()
                    .accessibilityElement(children: .ignore)
                    .accessibilityLabel("Патроны: \(game.currentWeapon.ammo) из \(game.weapon.magazine)")
                    Spacer(minLength: 6)
                    Button { game.reload() } label: {
                        Text(game.currentWeapon.isReloading ? "Зарядка" : "Зарядить")
                            .font(.game(16, .semibold)).fixedSize().padding(.horizontal, 12).frame(height: 44)
                            .background(Color.panel, in: RoundedRectangle(cornerRadius: 4))
                            .overlay { RoundedRectangle(cornerRadius: 4).strokeBorder(Color.rule) }
                    }
                }
                HStack(spacing: 12) {
                    GeometryReader { proxy in
                        Rectangle().fill(Color.rule)
                        Rectangle().fill(me.health <= 30 ? Color.signal : .ink)
                            .frame(width: proxy.size.width * CGFloat(me.health) / CGFloat(MatchRules.maxHealth))
                    }
                    .frame(height: 4)
                    Text("\(me.health)").font(.game(18, .semibold)).monospacedDigit()
                }
                .accessibilityElement(children: .ignore)
                .accessibilityLabel("Здоровье: \(me.health)")
                HStack(spacing: 6) { ForEach(Weapon.allCases, id: \.self) { weaponButton($0) } }
            }
            FireButton()
        }
    }

    private func weaponButton(_ weapon: Weapon) -> some View {
        let isSelected = weapon == game.weapon
        return Button { game.select(weapon) } label: {
            Image("Weapon-\(weapon.rawValue)").resizable().scaledToFit().padding(6)
                .frame(maxWidth: .infinity).frame(height: 46)
                .background(isSelected ? Color.ink : .slot, in: RoundedRectangle(cornerRadius: 4))
        }
        .accessibilityLabel(weapon.title)
        .accessibilityAddTraits(isSelected ? .isSelected : [])
    }

    private func hide(_ flag: Binding<Bool>, after delay: Duration) async {
        guard (try? await Task.sleep(for: delay)) != nil else { return }
        flag.wrappedValue = false
    }
}

/// Fires on touch down; the ring fills up while reloading.
private struct FireButton: View {
    @Environment(GameModel.self) private var game

    var body: some View {
        let isReloading = game.currentWeapon.isReloading
        Text("Огонь")
            .font(.game(19, .bold))
            .foregroundStyle(isReloading ? Color.inkSoft : .ink)
            .frame(width: 104, height: 104)
            .background(Color.ground.opacity(0.55), in: Circle())
            .overlay { Circle().strokeBorder(isReloading ? Color.rule : .ink, lineWidth: 3) }
            .overlay {
                if isReloading {
                    TimelineView(.animation) { _ in
                        Circle().inset(by: 1.5).trim(from: 0, to: game.reloadProgress ?? 1)
                            .stroke(Color.ink, lineWidth: 3).rotationEffect(.degrees(-90))
                    }
                }
            }
            .contentShape(Circle())
            .gesture(DragGesture(minimumDistance: 0)
                .onChanged { _ in game.pressTrigger() }
                .onEnded { _ in game.releaseTrigger() })
            .accessibilityAddTraits(.isButton)
            .accessibilityAction {
                game.pressTrigger()
                game.releaseTrigger()
            }
    }
}

private struct Crosshair: View {
    var body: some View {
        ZStack {
            Ticks(inner: 10, outer: 26).stroke(Color.black.opacity(0.8), lineWidth: 4)
            Ticks(inner: 10, outer: 26).stroke(.white, lineWidth: 2)
            Circle().fill(.white).frame(width: 3.6, height: 3.6)
        }
        .frame(width: 80, height: 80)
        .accessibilityHidden(true)
    }
}

private struct HitMark: View {
    let isHeadshot: Bool

    var body: some View {
        let width: CGFloat = isHeadshot ? 4 : 3
        ZStack {
            Ticks(inner: 11, outer: 25).stroke(Color.black.opacity(0.8), lineWidth: width + 3)
            Ticks(inner: 11, outer: 25).stroke(isHeadshot ? Color.signal : .white, lineWidth: width)
        }
        .frame(width: 80, height: 80)
        .rotationEffect(.degrees(45))
    }
}

/// Four lines pointing at the centre.
private struct Ticks: Shape {
    let inner: CGFloat, outer: CGFloat

    func path(in r: CGRect) -> Path {
        var path = Path()
        for (x, y) in [(0.0, -1.0), (1.0, 0.0), (0.0, 1.0), (-1.0, 0.0)] {
            path.move(to: CGPoint(x: r.midX + x * inner, y: r.midY + y * inner))
            path.addLine(to: CGPoint(x: r.midX + x * outer, y: r.midY + y * outer))
        }
        return path
    }
}

/// Points up; rotate towards the shooter.
private struct DamageArc: View {
    var body: some View {
        ZStack {
            arc.stroke(Color.black.opacity(0.8), lineWidth: 16)
            arc.stroke(Color.signal, lineWidth: 10)
        }
        .frame(width: 220, height: 220)
    }

    private var arc: some Shape { Circle().trim(from: 0.66, to: 0.84) }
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
