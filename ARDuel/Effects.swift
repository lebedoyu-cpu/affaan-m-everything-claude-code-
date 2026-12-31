import AVFoundation
import GameCore
import UIKit

/// Sounds synthesised in code (no audio assets) and haptics.
@MainActor
final class Effects {
    private let engine = AVAudioEngine()
    private let format = AVAudioFormat(standardFormatWithSampleRate: 44_100, channels: 1)!
    private var players: [AVAudioPlayerNode] = []
    private var nextPlayer = 0
    private var shots: [Weapon: AVAudioPCMBuffer] = [:]
    private var hit: AVAudioPCMBuffer?
    private let light = UIImpactFeedbackGenerator(style: .light)
    private let heavy = UIImpactFeedbackGenerator(style: .heavy)

    init() {
        for _ in 0..<6 {
            let node = AVAudioPlayerNode()
            engine.attach(node)
            engine.connect(node, to: engine.mainMixerNode, format: format)
            players.append(node)
        }
        shots[.blaster] = sweep(from: 1400, to: 300, seconds: 0.16)
        shots[.rifle] = sweep(from: 900, to: 200, seconds: 0.08)
        shots[.railgun] = sweep(from: 2400, to: 80, seconds: 0.45)
        hit = sweep(from: 1800, to: 2200, seconds: 0.05)
    }

    func shot(_ weapon: Weapon, isMine: Bool) {
        play(shots[weapon], volume: isMine ? 0.6 : 0.3)
        if isMine { light.impactOccurred() }
    }

    func hitLanded() { play(hit, volume: 0.8) }
    func hitTaken() { heavy.impactOccurred() }

    private func play(_ buffer: AVAudioPCMBuffer?, volume: Float) {
        guard let buffer else { return }
        if !engine.isRunning {
            // Ambient: respects the silent switch and doesn't stop the user's music.
            try? AVAudioSession.sharedInstance().setCategory(.ambient)
            try? AVAudioSession.sharedInstance().setActive(true)
            guard (try? engine.start()) != nil else { return }
        }
        let node = players[nextPlayer]
        nextPlayer = (nextPlayer + 1) % players.count
        node.volume = volume
        node.scheduleBuffer(buffer, at: nil, options: .interrupts)
        node.play()
    }

    private func sweep(from start: Double, to end: Double, seconds: Double) -> AVAudioPCMBuffer? {
        let count = Int(format.sampleRate * seconds)
        guard let buffer = AVAudioPCMBuffer(pcmFormat: format, frameCapacity: AVAudioFrameCount(count)),
              let samples = buffer.floatChannelData?[0] else { return nil }
        buffer.frameLength = AVAudioFrameCount(count)
        var phase = 0.0
        for i in 0..<count {
            let t = Double(i) / Double(count)
            phase += 2 * .pi * (start + (end - start) * t) / format.sampleRate
            samples[i] = Float(sin(phase) * (1 - t) * (1 - t))
        }
        return buffer
    }
}
