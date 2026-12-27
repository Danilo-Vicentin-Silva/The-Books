import type {
  AmbientLayerId,
  ProceduralTrackPreset,
  RadioTrack,
} from '@/types/studio'

type ActiveNodeCleanup = () => void

function createNoiseBuffer(
  ctx: AudioContext,
  type: 'pink' | 'brown' | 'white',
  seconds = 4,
): AudioBuffer {
  const sampleRate = ctx.sampleRate
  const length = sampleRate * seconds
  const buffer = ctx.createBuffer(1, length, sampleRate)
  const data = buffer.getChannelData(0)

  if (type === 'white') {
    for (let i = 0; i < length; i += 1) {
      data[i] = Math.random() * 2 - 1
    }
    return buffer
  }

  if (type === 'brown') {
    let lastOut = 0
    for (let i = 0; i < length; i += 1) {
      const white = Math.random() * 2 - 1
      data[i] = (lastOut + 0.02 * white) / 1.02
      lastOut = data[i]
      data[i] *= 3.2
    }
    return buffer
  }

  // Ruído rosa (filtro de Paul Kellet)
  let b0 = 0
  let b1 = 0
  let b2 = 0
  let b3 = 0
  let b4 = 0
  let b5 = 0
  let b6 = 0
  for (let i = 0; i < length; i += 1) {
    const white = Math.random() * 2 - 1
    b0 = 0.99886 * b0 + white * 0.0555179
    b1 = 0.99332 * b1 + white * 0.0750759
    b2 = 0.969 * b2 + white * 0.153852
    b3 = 0.8665 * b3 + white * 0.3104856
    b4 = 0.55 * b4 + white * 0.5329522
    b5 = -0.7616 * b5 - white * 0.016898
    data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.06
    b6 = white * 0.115926
  }
  return buffer
}

export class AmbientAudioEngine {
  private ctx: AudioContext | null = null
  private masterGain: GainNode | null = null
  private analyser: AnalyserNode | null = null
  private fxSend: GainNode | null = null
  private stopCurrentSource: ActiveNodeCleanup | null = null
  private mediaElement: HTMLAudioElement | null = null
  private activeObjectUrl: string | null = null
  private currentVolume = 0.45
  private currentMuted = false
  private playToken = 0
  private activeMode: 'none' | 'procedural' | 'media' = 'none'
  private ambientNodes = new Map<
    AmbientLayerId,
    { gain: GainNode; cleanup: ActiveNodeCleanup }
  >()
  private freqBins = new Uint8Array(32)

  private ensureContext(): {
    ctx: AudioContext
    master: GainNode
    fxSend: GainNode
    analyser: AnalyserNode
  } {
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext
      this.ctx = new AudioCtx()

      const master = this.ctx.createGain()
      master.gain.value = this.currentMuted ? 0 : this.currentVolume

      const analyser = this.ctx.createAnalyser()
      analyser.fftSize = 64
      analyser.smoothingTimeConstant = 0.78

      // Warm stereo-ish echo/reverb return bus
      const fxSend = this.ctx.createGain()
      fxSend.gain.value = 0.42
      const delayL = this.ctx.createDelay(1.2)
      delayL.delayTime.value = 0.34
      const delayR = this.ctx.createDelay(1.2)
      delayR.delayTime.value = 0.51
      const fbL = this.ctx.createGain()
      fbL.gain.value = 0.36
      const fbR = this.ctx.createGain()
      fbR.gain.value = 0.34
      const damp = this.ctx.createBiquadFilter()
      damp.type = 'lowpass'
      damp.frequency.value = 1850

      fxSend.connect(damp)
      damp.connect(delayL)
      damp.connect(delayR)
      delayL.connect(fbL)
      fbL.connect(delayR)
      delayR.connect(fbR)
      fbR.connect(delayL)

      const fxReturn = this.ctx.createGain()
      fxReturn.gain.value = 0.48
      delayL.connect(fxReturn)
      delayR.connect(fxReturn)
      fxReturn.connect(master)

      master.connect(analyser)
      analyser.connect(this.ctx.destination)

      this.masterGain = master
      this.analyser = analyser
      this.fxSend = fxSend
    }
    return {
      ctx: this.ctx,
      master: this.masterGain!,
      fxSend: this.fxSend!,
      analyser: this.analyser!,
    }
  }

  public setVolume(volume: number, muted: boolean): void {
    this.currentVolume = Math.max(0, Math.min(1, volume))
    this.currentMuted = muted

    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(
        this.currentMuted ? 0 : this.currentVolume,
        this.ctx.currentTime,
        0.06,
      )
    }
    if (this.mediaElement) {
      this.mediaElement.volume = this.currentMuted ? 0 : this.currentVolume
    }
  }

  public getFrequencyLevels(barCount: number): number[] {
    if (this.activeMode === 'procedural' && this.analyser && this.ctx?.state === 'running') {
      this.analyser.getByteFrequencyData(this.freqBins)
      const out: number[] = []
      const usable = Math.max(1, Math.min(this.freqBins.length, 24))
      for (let i = 0; i < barCount; i += 1) {
        const idx = Math.floor((i / barCount) * usable)
        out.push(Math.max(0.08, this.freqBins[idx] / 255))
      }
      return out
    }

    if (this.activeMode === 'media' && this.mediaElement && !this.mediaElement.paused) {
      const t = performance.now() * 0.004
      return Array.from({ length: barCount }, (_, i) => {
        const wave = Math.sin(t + i * 0.7) * 0.35 + Math.cos(t * 1.4 - i * 0.4) * 0.25 + 0.5
        return Math.max(0.12, Math.min(0.95, wave * (this.currentMuted ? 0.15 : 0.9)))
      })
    }

    return Array.from({ length: barCount }, () => 0.08)
  }

  public async setAmbientLayer(layer: AmbientLayerId, level: number): Promise<void> {
    const safeLevel = Math.max(0, Math.min(1, level))
    const existing = this.ambientNodes.get(layer)

    if (safeLevel <= 0.001) {
      if (existing && this.ctx) {
        existing.gain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.08)
        const cleanupFn = existing.cleanup
        this.ambientNodes.delete(layer)
        window.setTimeout(cleanupFn, 220)
      }
      return
    }

    const { ctx, master } = this.ensureContext()
    if (ctx.state === 'suspended') {
      await ctx.resume().catch(() => {})
    }

    if (existing) {
      existing.gain.gain.setTargetAtTime(safeLevel * 0.55, ctx.currentTime, 0.08)
      return
    }

    const layerGain = ctx.createGain()
    layerGain.gain.setValueAtTime(0.001, ctx.currentTime)
    layerGain.gain.setTargetAtTime(safeLevel * 0.55, ctx.currentTime, 0.18)
    layerGain.connect(master)

    const stops: Array<() => void> = []

    const attachNoise = (
      type: 'pink' | 'brown' | 'white',
      filterType: BiquadFilterType,
      freq: number,
      q: number,
      gainVal: number,
      lfoFreq?: number,
      lfoDepth?: number,
    ) => {
      const src = ctx.createBufferSource()
      src.buffer = createNoiseBuffer(ctx, type)
      src.loop = true
      const f = ctx.createBiquadFilter()
      f.type = filterType
      f.frequency.value = freq
      f.Q.value = q
      const g = ctx.createGain()
      g.gain.value = gainVal
      src.connect(f)
      f.connect(g)
      g.connect(layerGain)

      let lfo: OscillatorNode | null = null
      if (lfoFreq && lfoDepth) {
        lfo = ctx.createOscillator()
        const lg = ctx.createGain()
        lfo.frequency.value = lfoFreq
        lg.gain.value = lfoDepth
        lfo.connect(lg)
        lg.connect(f.frequency)
        lfo.start()
      }

      src.start()
      stops.push(() => {
        try {
          src.stop()
          src.disconnect()
          lfo?.stop()
          lfo?.disconnect()
          f.disconnect()
          g.disconnect()
        } catch {
          // Ignora.
        }
      })
    }

    if (layer === 'rain') {
      attachNoise('pink', 'bandpass', 1650, 0.45, 0.72, 0.08, 220)
      attachNoise('brown', 'lowpass', 420, 0.5, 0.35)
    } else if (layer === 'fireplace') {
      attachNoise('brown', 'lowpass', 240, 0.6, 0.72, 0.18, 70)
      const timer = window.setInterval(() => {
        if (ctx.state !== 'running' || Math.random() > 0.55) return
        const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.03), ctx.sampleRate)
        const ch = buf.getChannelData(0)
        for (let i = 0; i < ch.length; i += 1) {
          ch[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ch.length * 0.22))
        }
        const src = ctx.createBufferSource()
        src.buffer = buf
        const hp = ctx.createBiquadFilter()
        hp.type = 'highpass'
        hp.frequency.value = 1800 + Math.random() * 1400
        const g = ctx.createGain()
        g.gain.value = 0.18 + Math.random() * 0.22
        src.connect(hp)
        hp.connect(g)
        g.connect(layerGain)
        src.onended = () => {
          src.disconnect()
          hp.disconnect()
          g.disconnect()
        }
        src.start()
      }, 240)
      stops.push(() => window.clearInterval(timer))
    } else if (layer === 'wind') {
      attachNoise('pink', 'bandpass', 460, 1.4, 0.85, 0.12, 240)
    } else if (layer === 'thunder') {
      attachNoise('brown', 'lowpass', 140, 0.6, 0.28)
      const timer = window.setInterval(() => {
        if (ctx.state !== 'running' || Math.random() > 0.22) return
        const now = ctx.currentTime
        const buf = createNoiseBuffer(ctx, 'brown', 3.5)
        const src = ctx.createBufferSource()
        src.buffer = buf
        const lp = ctx.createBiquadFilter()
        lp.type = 'lowpass'
        lp.frequency.setValueAtTime(180, now)
        lp.frequency.exponentialRampToValueAtTime(55, now + 2.8)
        const g = ctx.createGain()
        g.gain.setValueAtTime(0.001, now)
        g.gain.linearRampToValueAtTime(0.9, now + 0.18)
        g.gain.exponentialRampToValueAtTime(0.001, now + 3.2)
        src.connect(lp)
        lp.connect(g)
        g.connect(layerGain)
        src.onended = () => {
          src.disconnect()
          lp.disconnect()
          g.disconnect()
        }
        src.start(now)
        src.stop(now + 3.3)
      }, 4200)
      stops.push(() => window.clearInterval(timer))
    } else if (layer === 'vinyl') {
      attachNoise('white', 'bandpass', 3200, 0.8, 0.04)
      const timer = window.setInterval(() => {
        if (ctx.state !== 'running' || Math.random() > 0.4) return
        const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.012), ctx.sampleRate)
        const ch = buf.getChannelData(0)
        for (let i = 0; i < ch.length; i += 1) {
          ch[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ch.length * 0.18))
        }
        const src = ctx.createBufferSource()
        src.buffer = buf
        const hp = ctx.createBiquadFilter()
        hp.type = 'highpass'
        hp.frequency.value = 2600 + Math.random() * 1800
        const g = ctx.createGain()
        g.gain.value = 0.08 + Math.random() * 0.1
        src.connect(hp)
        hp.connect(g)
        g.connect(layerGain)
        src.onended = () => {
          src.disconnect()
          hp.disconnect()
          g.disconnect()
        }
        src.start()
      }, 190)
      stops.push(() => window.clearInterval(timer))
    }

    this.ambientNodes.set(layer, {
      gain: layerGain,
      cleanup: () => {
        stops.forEach((fn) => fn())
        try {
          layerGain.disconnect()
        } catch {
          // Ignora.
        }
      },
    })
  }

  public stop(): void {
    this.playToken += 1
    this.activeMode = 'none'
    if (this.stopCurrentSource) {
      this.stopCurrentSource()
      this.stopCurrentSource = null
    }
    if (this.mediaElement) {
      this.mediaElement.onerror = null
      this.mediaElement.pause()
      this.mediaElement.removeAttribute('src')
      this.mediaElement.load()
      this.mediaElement = null
    }
    if (this.activeObjectUrl) {
      URL.revokeObjectURL(this.activeObjectUrl)
      this.activeObjectUrl = null
    }
  }

  public async play(
    track: RadioTrack,
    volume: number,
    muted: boolean,
  ): Promise<void> {
    this.stop()
    const token = this.playToken
    this.currentVolume = Math.max(0, Math.min(1, volume))
    this.currentMuted = muted

    if (track.source === 'procedural') {
      const { ctx, master, fxSend } = this.ensureContext()
      if (ctx.state === 'suspended') {
        await ctx.resume()
      }
      if (token !== this.playToken) return
      master.gain.setTargetAtTime(
        this.currentMuted ? 0 : this.currentVolume,
        ctx.currentTime,
        0.04,
      )
      this.activeMode = 'procedural'
      this.stopCurrentSource = this.startProcedural(ctx, master, fxSend, track.id)
      return
    }

    const audio = new Audio()
    audio.loop = true
    audio.preload = 'auto'
    audio.volume = this.currentMuted ? 0 : this.currentVolume

    if (track.source === 'file' && track.blob) {
      const objectUrl = URL.createObjectURL(track.blob)
      this.activeObjectUrl = objectUrl
      audio.src = objectUrl
    } else if (track.source === 'url' && track.url) {
      // Sem crossOrigin="anonymous" forçado para permitir rádios/MP3s públicos sem CORS.
      audio.src = track.url
    } else {
      throw new Error('Fonte de áudio indisponível para esta faixa.')
    }

    this.mediaElement = audio
    this.activeMode = 'media'
    try {
      await audio.play()
      if (token !== this.playToken) {
        audio.pause()
      }
    } catch {
      if (token === this.playToken) {
        this.stop()
      }
      throw new Error(
        'Não foi possível reproduzir este áudio. Verifique se a URL aponta diretamente para um arquivo ou stream MP3/OGG.',
      )
    }
  }

  private startProcedural(
    ctx: AudioContext,
    master: GainNode,
    fxSend: GainNode,
    preset: ProceduralTrackPreset,
  ): ActiveNodeCleanup {
    const stops: Array<() => void> = []
    let disposed = false

    const bus = ctx.createGain()
    bus.gain.setValueAtTime(0.001, ctx.currentTime)
    bus.gain.linearRampToValueAtTime(0.92, ctx.currentTime + 0.35)
    bus.connect(master)
    bus.connect(fxSend)

    const addLoopingNoise = (
      type: 'pink' | 'brown' | 'white',
      filterType: BiquadFilterType,
      freq: number,
      gainValue: number,
      q = 0.8,
      lfoFreq?: number,
      lfoDepth?: number,
    ) => {
      const source = ctx.createBufferSource()
      source.buffer = createNoiseBuffer(ctx, type)
      source.loop = true

      const filter = ctx.createBiquadFilter()
      filter.type = filterType
      filter.frequency.value = freq
      filter.Q.value = q

      const gain = ctx.createGain()
      gain.gain.value = gainValue

      source.connect(filter)
      filter.connect(gain)
      gain.connect(bus)

      let lfo: OscillatorNode | null = null
      if (lfoFreq && lfoDepth) {
        lfo = ctx.createOscillator()
        const lfoGain = ctx.createGain()
        lfo.frequency.value = lfoFreq
        lfoGain.gain.value = lfoDepth
        lfo.connect(lfoGain)
        lfoGain.connect(filter.frequency)
        lfo.start()
      }

      source.start()
      stops.push(() => {
        try {
          source.stop()
          source.disconnect()
          lfo?.stop()
          lfo?.disconnect()
          filter.disconnect()
          gain.disconnect()
        } catch {
          // Ignora.
        }
      })
    }

    const addPad = (
      freqs: number[],
      type: OscillatorType,
      filterFreq: number,
      gainValue: number,
      lfoRate = 0.08,
    ) => {
      const filter = ctx.createBiquadFilter()
      filter.type = 'lowpass'
      filter.frequency.value = filterFreq
      filter.Q.value = 1.1

      const lfo = ctx.createOscillator()
      const lg = ctx.createGain()
      lfo.frequency.value = lfoRate
      lg.gain.value = filterFreq * 0.28
      lfo.connect(lg)
      lg.connect(filter.frequency)
      lfo.start()

      const gain = ctx.createGain()
      gain.gain.value = gainValue
      filter.connect(gain)
      gain.connect(bus)

      const oscs = freqs.map((hz, i) => {
        const osc = ctx.createOscillator()
        osc.type = type
        osc.frequency.value = hz
        osc.detune.value = (i - (freqs.length - 1) / 2) * 6
        osc.connect(filter)
        osc.start()
        return osc
      })

      stops.push(() => {
        oscs.forEach((osc) => {
          try {
            osc.stop()
            osc.disconnect()
          } catch {
            // Ignora.
          }
        })
        try {
          lfo.stop()
          lfo.disconnect()
          lg.disconnect()
          filter.disconnect()
          gain.disconnect()
        } catch {
          // Ignora.
        }
      })
    }

    const playPluck = (freq: number, peak = 0.14, dur = 1.6, wave: OscillatorType = 'triangle') => {
      if (disposed || ctx.state !== 'running') return
      const now = ctx.currentTime
      const osc = ctx.createOscillator()
      osc.type = wave
      osc.frequency.setValueAtTime(freq, now)
      const f = ctx.createBiquadFilter()
      f.type = 'lowpass'
      f.frequency.setValueAtTime(freq * 4.5, now)
      f.frequency.exponentialRampToValueAtTime(Math.max(180, freq * 0.9), now + dur)
      const g = ctx.createGain()
      g.gain.setValueAtTime(0.001, now)
      g.gain.linearRampToValueAtTime(peak, now + 0.015)
      g.gain.exponentialRampToValueAtTime(0.0008, now + dur)
      osc.connect(f)
      f.connect(g)
      g.connect(bus)
      osc.onended = () => {
        osc.disconnect()
        f.disconnect()
        g.disconnect()
      }
      osc.start(now)
      osc.stop(now + dur + 0.05)
    }

    const playBell = (freq: number, peak = 0.09, dur = 2.6) => {
      if (disposed || ctx.state !== 'running') return
      const now = ctx.currentTime
      const osc1 = ctx.createOscillator()
      const osc2 = ctx.createOscillator()
      osc1.type = 'sine'
      osc2.type = 'sine'
      osc1.frequency.setValueAtTime(freq, now)
      osc2.frequency.setValueAtTime(freq * 2.003, now)
      const g = ctx.createGain()
      g.gain.setValueAtTime(0.001, now)
      g.gain.linearRampToValueAtTime(peak, now + 0.018)
      g.gain.exponentialRampToValueAtTime(0.0008, now + dur)
      const g2 = ctx.createGain()
      g2.gain.value = 0.25
      osc1.connect(g)
      osc2.connect(g2)
      g2.connect(g)
      g.connect(bus)
      osc1.onended = () => {
        osc1.disconnect()
        osc2.disconnect()
        g2.disconnect()
        g.disconnect()
      }
      osc1.start(now)
      osc2.start(now)
      osc1.stop(now + dur + 0.05)
      osc2.stop(now + dur + 0.05)
    }

    const playFeltChord = (freqs: number[], peak = 0.045, dur = 3.8) => {
      freqs.forEach((hz, idx) => {
        playPluck(hz * (idx % 2 === 0 ? 1 : 1.002), peak, dur, 'sine')
      })
    }

    const playDrum = (freqStart: number, freqEnd: number, peak: number, dur: number) => {
      if (disposed || ctx.state !== 'running') return
      const now = ctx.currentTime
      const osc = ctx.createOscillator()
      osc.type = 'sine'
      osc.frequency.setValueAtTime(freqStart, now)
      osc.frequency.exponentialRampToValueAtTime(freqEnd, now + dur * 0.7)
      const g = ctx.createGain()
      g.gain.setValueAtTime(peak, now)
      g.gain.exponentialRampToValueAtTime(0.001, now + dur)
      osc.connect(g)
      g.connect(bus)
      osc.onended = () => {
        osc.disconnect()
        g.disconnect()
      }
      osc.start(now)
      osc.stop(now + dur + 0.04)
    }

    const addSequence = (intervalMs: number, fn: (step: number) => void) => {
      let step = 0
      fn(0)
      const timer = window.setInterval(() => {
        step += 1
        fn(step)
      }, intervalMs)
      stops.push(() => window.clearInterval(timer))
    }

    switch (preset) {
      case 'hogwarts-hall': {
        addPad([146.83, 220, 261.63], 'sine', 420, 0.04, 0.06)
        addLoopingNoise('brown', 'lowpass', 200, 0.16, 0.6)
        const arp = [293.66, 349.23, 440, 523.25, 587.33, 523.25, 440, 329.63]
        addSequence(520, (step) => {
          playBell(arp[step % arp.length], 0.065, 2.2)
          if (step % 8 === 0) playFeltChord([146.83, 220, 261.63], 0.032, 3.6)
        })
        break
      }

      case 'cyber-rain': {
        addLoopingNoise('pink', 'bandpass', 1800, 0.22, 0.5, 0.08, 420)
        addPad([55, 82.41, 110.2], 'sawtooth', 260, 0.052, 0.09)
        const bass = [55, 55, 65.41, 55, 49, 49, 61.74, 55]
        addSequence(420, (step) => {
          playPluck(bass[step % bass.length] * 2, 0.06, 0.55, 'sawtooth')
          if (step % 4 === 2) playBell(440 * (step % 8 === 2 ? 1.5 : 1.189), 0.035, 1.8)
        })
        break
      }

      case 'frieren-journey': {
        addLoopingNoise('pink', 'bandpass', 520, 0.14, 1.1, 0.09, 180)
        addPad([196, 293.66], 'sine', 380, 0.035, 0.05)
        const notes = [293.66, 329.63, 392, 440, 587.33, 493.88, 392, 329.63]
        addSequence(680, (step) => {
          playPluck(notes[step % notes.length], 0.095, 2.2, 'triangle')
          if (step % 6 === 3) playBell(notes[(step + 2) % notes.length] * 2, 0.035, 2.4)
        })
        break
      }

      case 'velvet-rain': {
        addLoopingNoise('pink', 'lowpass', 1100, 0.18, 0.5, 0.08, 180)
        const chords = [
          [220, 261.63, 329.63, 493.88],
          [174.61, 220, 261.63, 329.63],
          [130.81, 196, 246.94, 329.63],
          [196, 246.94, 293.66, 329.63],
        ]
        addSequence(3400, (step) => {
          playFeltChord(chords[step % chords.length], 0.048, 3.9)
        })
        break
      }

      case 'zelda-meadow': {
        addPad([174.61, 261.63], 'triangle', 420, 0.03, 0.06)
        const penta = [349.23, 392, 440, 523.25, 587.33, 698.46, 523.25, 440]
        addSequence(600, (step) => {
          if (step % 2 === 0) playBell(penta[(step / 2) % penta.length], 0.062, 1.9)
          if (step % 4 === 0) playPluck(penta[step % 4] / 2, 0.08, 1.8, 'triangle')
        })
        break
      }

      case 'ancient-china': {
        addLoopingNoise('pink', 'bandpass', 620, 0.1, 1.4, 0.06, 200)
        const dPenta = [293.66, 329.63, 392, 440, 493.88, 587.33]
        addSequence(780, () => {
          const n = dPenta[Math.floor(Math.random() * dPenta.length)]
          playPluck(n, 0.12, 2.4, 'triangle')
          if (Math.random() > 0.65) {
            window.setTimeout(() => playPluck(n * 1.5, 0.055, 1.8, 'sine'), 180)
          }
        })
        break
      }

      case 'dragon-hearth': {
        addLoopingNoise('brown', 'lowpass', 240, 0.42, 0.6, 0.14, 90)
        addPad([110, 164.81, 220], 'triangle', 340, 0.045, 0.07)
        const lute = [220, 261.63, 293.66, 329.63, 261.63, 196]
        addSequence(950, (step) => {
          playPluck(lute[step % lute.length], 0.085, 2.0, 'triangle')
        })
        addSequence(280, () => {
          if (Math.random() > 0.58) return
          const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.025), ctx.sampleRate)
          const ch = buf.getChannelData(0)
          for (let i = 0; i < ch.length; i += 1) {
            ch[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ch.length * 0.25))
          }
          const cr = ctx.createBufferSource()
          cr.buffer = buf
          const hp = ctx.createBiquadFilter()
          hp.type = 'highpass'
          hp.frequency.value = 1800 + Math.random() * 1400
          const g = ctx.createGain()
          g.gain.value = 0.08 + Math.random() * 0.1
          cr.connect(hp)
          hp.connect(g)
          g.connect(bus)
          cr.onended = () => {
            cr.disconnect()
            hp.disconnect()
            g.disconnect()
          }
          cr.start()
        })
        break
      }

      case 'beginning-end': {
        addPad([65.41, 98, 130.81, 196], 'sawtooth', 320, 0.042, 0.045)
        addPad([261.63, 392], 'sine', 640, 0.025, 0.07)
        addSequence(2200, (step) => {
          const tones = [523.25, 392, 659.25, 493.88]
          playBell(tones[step % tones.length], 0.048, 3.8)
        })
        break
      }

      case 'skyrim-tundra': {
        addLoopingNoise('pink', 'bandpass', 440, 0.26, 1.4, 0.09, 220)
        addPad([73.42, 110, 146.83, 220], 'sine', 420, 0.055, 0.05)
        addSequence(3200, (step) => {
          const horn = [146.83, 174.61, 220, 164.81]
          playBell(horn[step % horn.length], 0.06, 3.5)
        })
        break
      }

      case 'battle-pulse': {
        addPad([73.42, 110, 146.83], 'sawtooth', 360, 0.048, 0.15)
        addSequence(320, (step) => {
          if (step % 4 === 0) playDrum(125, 46, 0.24, 0.36)
          if (step % 4 === 2) playDrum(98, 52, 0.16, 0.22)
          if (step % 2 === 0) {
            const ostinato = [146.83, 146.83, 174.61, 146.83, 130.81, 146.83, 164.81, 130.81]
            playPluck(ostinato[(step / 2) % ostinato.length], 0.075, 0.38, 'sawtooth')
          }
        })
        break
      }

      case 'middle-earth': {
        addLoopingNoise('pink', 'bandpass', 560, 0.11, 1.0, 0.07, 150)
        const folk = [293.66, 369.99, 440, 587.33, 493.88, 440, 369.99, 329.63]
        addSequence(540, (step) => {
          playPluck(folk[step % folk.length], 0.09, 1.7, 'triangle')
          if (step % 8 === 0) playFeltChord([146.83, 220, 293.66], 0.032, 3.2)
        })
        break
      }

      case 'witcher-tavern': {
        addPad([110, 164.81], 'sawtooth', 260, 0.038, 0.08)
        const dorian = [220, 261.63, 293.66, 329.63, 369.99, 329.63, 293.66, 246.94]
        addSequence(460, (step) => {
          playPluck(dorian[step % dorian.length], 0.095, 1.25, 'triangle')
          if (step % 4 === 0) playDrum(105, 58, 0.08, 0.2)
        })
        break
      }

      case 'lofi-night': {
        const chords = [
          [146.83, 220, 261.63, 329.63],
          [196, 246.94, 329.63, 349.23],
          [130.81, 196, 246.94, 293.66],
          [110, 164.81, 220, 261.63],
        ]
        addLoopingNoise('white', 'bandpass', 3000, 0.015, 0.8)
        addSequence(480, (step) => {
          if (step % 8 === 0) playFeltChord(chords[(step / 8) % chords.length], 0.048, 3.8)
          if (step % 4 === 0) playDrum(120, 48, 0.14, 0.22)
          if (step % 4 === 2) playDrum(220, 140, 0.045, 0.09)
        })
        break
      }

      case 'edo-japan': {
        addLoopingNoise('pink', 'bandpass', 920, 0.11, 0.9, 0.12, 260)
        const hira = [220, 246.94, 261.63, 329.63, 349.23, 440, 523.25]
        addSequence(920, () => {
          const n = hira[Math.floor(Math.random() * hira.length)]
          playPluck(n, 0.115, 2.3, 'triangle')
          if (Math.random() > 0.72) playBell(880, 0.04, 3.2)
        })
        break
      }

      case 'midnight-library': {
        addLoopingNoise('brown', 'lowpass', 180, 0.34, 0.5)
        addPad([110, 146.83, 196], 'sine', 300, 0.03, 0.04)
        addSequence(1000, (step) => {
          playPluck(step % 2 === 0 ? 1100 : 880, 0.012, 0.04, 'square')
          if (step % 5 === 0) {
            const notes = [220, 196, 261.63, 246.94]
            playFeltChord([notes[Math.floor(step / 5) % notes.length]], 0.04, 3.4)
          }
        })
        break
      }

      case 'brown-editorial': {
        addLoopingNoise('brown', 'lowpass', 300, 0.65, 0.4)
        addLoopingNoise('pink', 'lowpass', 520, 0.12, 0.5)
        break
      }
    }

    return () => {
      disposed = true
      stops.forEach((fn) => fn())
      try {
        bus.disconnect()
      } catch {
        // Ignora.
      }
    }
  }

  public dispose(): void {
    this.stop()
    this.ambientNodes.forEach((node) => node.cleanup())
    this.ambientNodes.clear()
    if (this.ctx) {
      void this.ctx.close().catch(() => {})
      this.ctx = null
      this.masterGain = null
      this.analyser = null
      this.fxSend = null
    }
  }
}
