import { useEffect, useRef } from 'react'
import type { SoundId } from './prefs'

// Âm thanh nền tự tạo bằng Web Audio, không cần file nhạc. Mỗi loại là một chuỗi nút riêng có âm lượng riêng.

type Voice = { gain: GainNode; stop: () => void }

const noise = (ctx: AudioContext, kind: 'white' | 'brown') => {
  const buffer = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate)
  const data = buffer.getChannelData(0)
  let last = 0
  for (let i = 0; i < data.length; i++) {
    const white = Math.random() * 2 - 1
    last = (last + 0.02 * white) / 1.02
    data[i] = kind === 'white' ? white : last * 3.5
  }
  const source = ctx.createBufferSource()
  source.buffer = buffer
  source.loop = true
  return source
}

const filter = (ctx: AudioContext, type: BiquadFilterType, frequency: number, q = 1) => {
  const node = ctx.createBiquadFilter()
  node.type = type
  node.frequency.value = frequency
  node.Q.value = q
  return node
}

// Dao động chậm để âm thanh "thở" như sóng, gió.
const lfo = (ctx: AudioContext, target: AudioParam, rate: number, depth: number) => {
  const osc = ctx.createOscillator()
  osc.frequency.value = rate
  const amount = ctx.createGain()
  amount.gain.value = depth
  osc.connect(amount).connect(target)
  osc.start()
  return osc
}

function build(ctx: AudioContext, id: SoundId, out: GainNode): () => void {
  const timers: number[] = []
  const sources: AudioScheduledSourceNode[] = []
  const play = (source: AudioScheduledSourceNode) => {
    sources.push(source)
    source.start()
  }
  if (id === 'rain' || id === 'white') {
    const src = noise(ctx, 'white')
    const level = ctx.createGain()
    level.gain.value = id === 'rain' ? 0.25 : 0.08
    src.connect(filter(ctx, id === 'rain' ? 'bandpass' : 'lowpass', id === 'rain' ? 2500 : 7000, id === 'rain' ? 0.6 : 0.7)).connect(level).connect(out)
    play(src)
  } else if (id === 'wind' || id === 'waves') {
    const src = noise(ctx, 'brown')
    const level = ctx.createGain()
    level.gain.value = 0.6
    src.connect(filter(ctx, 'lowpass', id === 'wind' ? 650 : 900)).connect(level).connect(out)
    sources.push(lfo(ctx, level.gain, id === 'wind' ? 0.07 : 0.12, id === 'wind' ? 0.3 : 0.55))
    play(src)
  } else if (id === 'cafe') {
    const src = noise(ctx, 'brown')
    const level = ctx.createGain()
    level.gain.value = 0.5
    src.connect(filter(ctx, 'bandpass', 450, 0.8)).connect(level).connect(out)
    sources.push(lfo(ctx, level.gain, 0.4, 0.15))
    play(src)
    // Tiếng cốc chén leng keng thỉnh thoảng.
    timers.push(window.setInterval(() => {
      if (Math.random() > 0.35) return
      const osc = ctx.createOscillator()
      const env = ctx.createGain()
      osc.frequency.value = 1800 + Math.random() * 1600
      env.gain.setValueAtTime(0.05, ctx.currentTime)
      env.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.35)
      osc.connect(env).connect(out)
      osc.start()
      osc.stop(ctx.currentTime + 0.4)
    }, 900))
  } else if (id === 'fire') {
    const src = noise(ctx, 'brown')
    const level = ctx.createGain()
    level.gain.value = 0.45
    src.connect(filter(ctx, 'lowpass', 400)).connect(level).connect(out)
    play(src)
    // Tiếng lách tách: các xung nhiễu rất ngắn.
    timers.push(window.setInterval(() => {
      const count = Math.floor(Math.random() * 3)
      for (let i = 0; i < count; i++) {
        const crack = noise(ctx, 'white')
        const env = ctx.createGain()
        const at = ctx.currentTime + Math.random() * 0.25
        env.gain.setValueAtTime(0.25, at)
        env.gain.exponentialRampToValueAtTime(0.0001, at + 0.03)
        crack.connect(filter(ctx, 'highpass', 1500)).connect(env).connect(out)
        crack.start(at)
        crack.stop(at + 0.05)
      }
    }, 300))
  } else if (id === 'birds') {
    timers.push(window.setInterval(() => {
      if (Math.random() > 0.45) return
      const notes = 2 + Math.floor(Math.random() * 4)
      const base = 2200 + Math.random() * 1800
      for (let i = 0; i < notes; i++) {
        const osc = ctx.createOscillator()
        const env = ctx.createGain()
        const at = ctx.currentTime + i * 0.13
        osc.frequency.setValueAtTime(base, at)
        osc.frequency.exponentialRampToValueAtTime(base * (1.3 + Math.random() * 0.4), at + 0.09)
        env.gain.setValueAtTime(0.0001, at)
        env.gain.exponentialRampToValueAtTime(0.06, at + 0.02)
        env.gain.exponentialRampToValueAtTime(0.0001, at + 0.11)
        osc.connect(env).connect(out)
        osc.start(at)
        osc.stop(at + 0.12)
      }
    }, 1200))
  }
  return () => {
    timers.forEach((timer) => window.clearInterval(timer))
    sources.forEach((source) => {
      try {
        source.stop()
      } catch {
        /* đã dừng */
      }
    })
  }
}

export function useSoundMix(mix: Partial<Record<SoundId, number>>, playing: boolean) {
  const ctxRef = useRef<AudioContext | null>(null)
  const voices = useRef(new Map<SoundId, Voice>())
  useEffect(() => {
    if (!playing) return
    const ctx = new AudioContext()
    ctxRef.current = ctx
    return () => {
      voices.current.forEach((voice) => voice.stop())
      voices.current.clear()
      ctxRef.current = null
      void ctx.close()
    }
  }, [playing])
  useEffect(() => {
    const ctx = ctxRef.current
    if (!ctx || !playing) return
    for (const [id, volume = 0] of Object.entries(mix) as [SoundId, number][]) {
      const voice = voices.current.get(id)
      if (volume > 0 && !voice) {
        const gain = ctx.createGain()
        gain.gain.value = volume
        gain.connect(ctx.destination)
        voices.current.set(id, { gain, stop: build(ctx, id, gain) })
      } else if (voice && volume > 0) {
        voice.gain.gain.setTargetAtTime(volume, ctx.currentTime, 0.05)
      } else if (voice) {
        voice.stop()
        voice.gain.disconnect()
        voices.current.delete(id)
      }
    }
  }, [mix, playing])
}

// Tiếng chuông ngắn báo hết phiên hoặc hết giờ nghỉ.
export function chime() {
  try {
    const ctx = new AudioContext()
    ;[880, 1320, 1760].forEach((freq, i) => {
      const osc = ctx.createOscillator()
      const env = ctx.createGain()
      const at = ctx.currentTime + i * 0.16
      osc.frequency.value = freq
      env.gain.setValueAtTime(0.0001, at)
      env.gain.exponentialRampToValueAtTime(0.2, at + 0.02)
      env.gain.exponentialRampToValueAtTime(0.0001, at + 0.9)
      osc.connect(env).connect(ctx.destination)
      osc.start(at)
      osc.stop(at + 1)
    })
    window.setTimeout(() => void ctx.close(), 1800)
  } catch {
    /* trình duyệt không hỗ trợ âm thanh */
  }
}
