import SwiftUI

/// Colours, type and controls shared by every screen.
extension Color {
    static let ink = Color(uiColor: UIColor(hex: 0xECEAE4))
    static let inkSoft = Color(uiColor: UIColor(hex: 0xC9CAC7))
    static let inkDim = Color(uiColor: UIColor(hex: 0xA6A8A6))
    static let ground = Color(uiColor: UIColor(hex: 0x121415))
    static let panel = Color(uiColor: UIColor(hex: 0x1C1F21))
    static let rule = Color(uiColor: UIColor(hex: 0x3A3F42))
    static let slot = Color(uiColor: UIColor(hex: 0x7D8284))
    static let signal = Color(uiColor: UIColor(hex: 0xE2552F))
    static let hud = Color.ground.opacity(0.84)
}

extension Font {
    static func game(_ size: CGFloat, _ weight: Font.Weight = .medium) -> Font {
        .system(size: size, weight: weight).width(.condensed)
    }
}

struct GameButtonStyle: ButtonStyle {
    enum Kind { case main, plain, text }
    let kind: Kind
    @Environment(\.isEnabled) private var isEnabled

    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .font(.game(18, kind == .main ? .bold : .semibold))
            .foregroundStyle(foreground)
            .frame(maxWidth: .infinity, minHeight: 54)
            .background(background, in: RoundedRectangle(cornerRadius: 4))
            .overlay { if kind == .plain { RoundedRectangle(cornerRadius: 4).strokeBorder(Color.rule) } }
            .contentShape(Rectangle())
            .opacity(configuration.isPressed ? 0.7 : 1)
    }

    private var foreground: Color {
        switch kind {
        case .main: return isEnabled ? .ground : .inkDim
        case .plain: return .ink
        case .text: return .inkDim
        }
    }

    private var background: Color {
        switch kind {
        case .main: return isEnabled ? .ink : .rule
        case .plain: return .panel
        case .text: return .clear
        }
    }
}

extension ButtonStyle where Self == GameButtonStyle {
    static func game(_ kind: GameButtonStyle.Kind) -> GameButtonStyle { GameButtonStyle(kind: kind) }
}

/// A line of a list: name on the left, state on the right.
struct InfoRow: View {
    let title: String
    var value = ""
    var titleColor = Color.ink
    var valueColor = Color.inkDim

    var body: some View {
        HStack {
            Text(title).foregroundStyle(titleColor)
            Spacer()
            Text(value).foregroundStyle(valueColor)
        }
        .font(.game(18))
        .lineLimit(1)
        .frame(minHeight: 52)
        .overlay(alignment: .bottom) { Color.rule.frame(height: 1) }
    }
}

/// Dark label over the camera picture.
struct HUDLabel: View {
    let text: String
    var size: CGFloat = 20

    var body: some View {
        Text(text)
            .font(.game(size, .semibold))
            .foregroundStyle(Color.ink)
            .lineLimit(1)
            .padding(.horizontal, 14)
            .padding(.vertical, 7)
            .background(Color.hud, in: RoundedRectangle(cornerRadius: 4))
    }
}

struct GameDialog<Actions: View>: View {
    let title: String
    let message: String
    @ViewBuilder let actions: Actions

    var body: some View {
        ZStack {
            Color.black.opacity(0.72).ignoresSafeArea()
            VStack(alignment: .leading, spacing: 10) {
                Text(title).font(.game(26, .bold)).accessibilityAddTraits(.isHeader)
                Text(message).font(.game(17, .regular)).foregroundStyle(Color.inkSoft).padding(.bottom, 10)
                actions
            }
            .foregroundStyle(Color.ink)
            .padding(20)
            .background(Color.panel, in: RoundedRectangle(cornerRadius: 4))
            .overlay { RoundedRectangle(cornerRadius: 4).strokeBorder(Color.rule) }
            .padding(20)
        }
        .accessibilityAddTraits(.isModal)
    }
}
