import { useEffect, useRef, useState } from 'react'

export default function Home() {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const audioContextRef = useRef<AudioContext | null>(null)
  const analyserRef = useRef<AnalyserNode | null>(null)
  const sourceRef = useRef<MediaElementAudioSourceNode | null>(null)
  const animationFrameRef = useRef<number | null>(null)
  const audioRef = useRef<HTMLAudioElement | null>(null)

  const [isPlaying, setIsPlaying] = useState(false)
  const [segments, setSegments] = useState(12)
  const [rotationSpeed, setRotationSpeed] = useState(0.5)
  const [colorSpeed, setColorSpeed] = useState(1)
  const [sensitivity, setSensitivity] = useState(1.5)
  const [symmetry, setSymmetry] = useState(6)
  const [particles, setParticles] = useState(100)
  const [blur, setBlur] = useState(0)
  const [mirror, setMirror] = useState(true)
  const [waveform, setWaveform] = useState(false)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return

    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const resizeCanvas = () => {
      canvas.width = window.innerWidth
      canvas.height = window.innerHeight
    }

    resizeCanvas()
    window.addEventListener('resize', resizeCanvas)

    let rotation = 0
    let hue = 0

    const draw = () => {
      if (!ctx || !canvas) return

      const width = canvas.width
      const height = canvas.height
      const centerX = width / 2
      const centerY = height / 2

      if (blur > 0) {
        ctx.filter = `blur(${blur}px)`
      } else {
        ctx.filter = 'none'
      }

      ctx.fillStyle = 'rgba(0, 0, 0, 0.05)'
      ctx.fillRect(0, 0, width, height)

      if (!analyserRef.current) {
        drawIdleAnimation(ctx, centerX, centerY, rotation, hue)
      } else {
        const bufferLength = analyserRef.current.frequencyBinCount
        const dataArray = new Uint8Array(bufferLength)

        if (waveform) {
          analyserRef.current.getByteTimeDomainData(dataArray)
        } else {
          analyserRef.current.getByteFrequencyData(dataArray)
        }

        drawKaleidoscope(ctx, centerX, centerY, dataArray, rotation, hue)
      }

      rotation += rotationSpeed * 0.01
      hue += colorSpeed * 0.5
      if (hue > 360) hue = 0

      animationFrameRef.current = requestAnimationFrame(draw)
    }

    const drawIdleAnimation = (ctx: CanvasRenderingContext2D, cx: number, cy: number, rot: number, h: number) => {
      ctx.save()
      ctx.translate(cx, cy)

      for (let i = 0; i < symmetry; i++) {
        ctx.save()
        ctx.rotate((Math.PI * 2 * i) / symmetry + rot)

        for (let j = 0; j < segments; j++) {
          const radius = 50 + j * 20 + Math.sin(rot * 2 + j * 0.5) * 30
          const size = 10 + Math.cos(rot * 3 + j * 0.3) * 5

          ctx.fillStyle = `hsla(${(h + j * 30) % 360}, 80%, 60%, 0.6)`
          ctx.beginPath()
          ctx.arc(radius, 0, size, 0, Math.PI * 2)
          ctx.fill()

          if (mirror) {
            ctx.fillStyle = `hsla(${(h + j * 30) % 360}, 80%, 60%, 0.6)`
            ctx.beginPath()
            ctx.arc(radius, 0, size, 0, Math.PI * 2)
            ctx.scale(1, -1)
            ctx.fill()
            ctx.scale(1, -1)
          }
        }

        ctx.restore()
      }

      ctx.restore()
    }

    const drawKaleidoscope = (
      ctx: CanvasRenderingContext2D,
      cx: number,
      cy: number,
      data: Uint8Array,
      rot: number,
      h: number
    ) => {
      ctx.save()
      ctx.translate(cx, cy)

      const sliceWidth = Math.floor(data.length / particles)

      for (let i = 0; i < symmetry; i++) {
        ctx.save()
        ctx.rotate((Math.PI * 2 * i) / symmetry + rot)

        for (let j = 0; j < particles; j++) {
          const index = Math.floor(j * sliceWidth)
          const value = data[index] / 255
          const adjustedValue = Math.pow(value, 1 / sensitivity)

          const radius = 50 + j * (300 / particles) + adjustedValue * 150
          const size = 2 + adjustedValue * 15
          const alpha = 0.3 + adjustedValue * 0.7

          ctx.fillStyle = `hsla(${(h + j * (360 / particles)) % 360}, ${70 + adjustedValue * 30}%, ${50 + adjustedValue * 20}%, ${alpha})`

          ctx.beginPath()
          ctx.arc(radius * Math.cos(j * 0.1), radius * Math.sin(j * 0.1), size, 0, Math.PI * 2)
          ctx.fill()

          if (mirror) {
            ctx.beginPath()
            ctx.arc(radius * Math.cos(j * 0.1), -radius * Math.sin(j * 0.1), size, 0, Math.PI * 2)
            ctx.fill()
          }

          if (segments > 1 && j % Math.floor(particles / segments) === 0) {
            ctx.strokeStyle = `hsla(${(h + j * (360 / particles)) % 360}, 80%, 60%, ${alpha * 0.5})`
            ctx.lineWidth = 1 + adjustedValue * 3
            ctx.beginPath()
            ctx.moveTo(0, 0)
            ctx.lineTo(radius * Math.cos(j * 0.1), radius * Math.sin(j * 0.1))
            ctx.stroke()
          }
        }

        ctx.restore()
      }

      ctx.restore()
    }

    draw()

    return () => {
      window.removeEventListener('resize', resizeCanvas)
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current)
      }
    }
  }, [segments, rotationSpeed, colorSpeed, sensitivity, symmetry, particles, blur, mirror, waveform])

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    const url = URL.createObjectURL(file)

    if (audioRef.current) {
      audioRef.current.pause()
      audioRef.current.src = url
    } else {
      audioRef.current = new Audio(url)
    }

    if (!audioContextRef.current) {
      audioContextRef.current = new AudioContext()
      analyserRef.current = audioContextRef.current.createAnalyser()
      analyserRef.current.fftSize = 2048
      analyserRef.current.smoothingTimeConstant = 0.8
    }

    if (!sourceRef.current && audioRef.current && analyserRef.current && audioContextRef.current) {
      sourceRef.current = audioContextRef.current.createMediaElementSource(audioRef.current)
      sourceRef.current.connect(analyserRef.current)
      analyserRef.current.connect(audioContextRef.current.destination)
    }

    audioRef.current.play()
    setIsPlaying(true)
  }

  const togglePlayPause = () => {
    if (!audioRef.current) return

    if (isPlaying) {
      audioRef.current.pause()
    } else {
      audioRef.current.play()
    }
    setIsPlaying(!isPlaying)
  }

  const handleMicInput = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })

      if (!audioContextRef.current) {
        audioContextRef.current = new AudioContext()
      }

      if (audioRef.current) {
        audioRef.current.pause()
        audioRef.current = null
      }

      analyserRef.current = audioContextRef.current.createAnalyser()
      analyserRef.current.fftSize = 2048
      analyserRef.current.smoothingTimeConstant = 0.8

      const micSource = audioContextRef.current.createMediaStreamSource(stream)
      micSource.connect(analyserRef.current)

      setIsPlaying(true)
    } catch (err) {
      console.error('Error accessing microphone:', err)
    }
  }

  return (
    <div style={{ width: '100vw', height: '100vh', position: 'relative', background: '#000' }}>
      <canvas
        ref={canvasRef}
        style={{
          display: 'block',
          width: '100%',
          height: '100%',
          position: 'absolute',
          top: 0,
          left: 0
        }}
      />

      <div style={{
        position: 'absolute',
        top: 20,
        left: 20,
        background: 'rgba(0, 0, 0, 0.8)',
        padding: '20px',
        borderRadius: '10px',
        backdropFilter: 'blur(10px)',
        maxHeight: 'calc(100vh - 40px)',
        overflowY: 'auto',
        zIndex: 1000,
        minWidth: '280px'
      }}>
        <h1 style={{ marginBottom: '20px', fontSize: '24px', fontWeight: 'bold' }}>
          Hypnotic Kaleidoscope
        </h1>

        <div style={{ marginBottom: '15px' }}>
          <label htmlFor="audioFile" style={{
            display: 'block',
            width: '100%',
            padding: '12px',
            background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
            color: 'white',
            borderRadius: '5px',
            cursor: 'pointer',
            textAlign: 'center',
            fontWeight: '600',
            marginBottom: '10px'
          }}>
            Upload Audio
          </label>
          <input
            id="audioFile"
            type="file"
            accept="audio/*"
            onChange={handleFileUpload}
            style={{ display: 'none' }}
          />

          <button
            onClick={handleMicInput}
            style={{
              width: '100%',
              padding: '12px',
              background: 'linear-gradient(135deg, #f093fb 0%, #f5576c 100%)',
              color: 'white',
              border: 'none',
              borderRadius: '5px',
              cursor: 'pointer',
              fontWeight: '600',
              marginBottom: '10px'
            }}
          >
            Use Microphone
          </button>

          {audioRef.current && (
            <button
              onClick={togglePlayPause}
              style={{
                width: '100%',
                padding: '12px',
                background: isPlaying ? 'linear-gradient(135deg, #fa709a 0%, #fee140 100%)' : 'linear-gradient(135deg, #30cfd0 0%, #330867 100%)',
                color: 'white',
                border: 'none',
                borderRadius: '5px',
                cursor: 'pointer',
                fontWeight: '600'
              }}
            >
              {isPlaying ? 'Pause' : 'Play'}
            </button>
          )}
        </div>

        <div style={{ marginBottom: '15px' }}>
          <label style={{ display: 'block', marginBottom: '5px', fontSize: '14px' }}>
            Symmetry: {symmetry}
          </label>
          <input
            type="range"
            min="2"
            max="24"
            value={symmetry}
            onChange={(e) => setSymmetry(Number(e.target.value))}
            style={{ width: '100%' }}
          />
        </div>

        <div style={{ marginBottom: '15px' }}>
          <label style={{ display: 'block', marginBottom: '5px', fontSize: '14px' }}>
            Particles: {particles}
          </label>
          <input
            type="range"
            min="20"
            max="200"
            value={particles}
            onChange={(e) => setParticles(Number(e.target.value))}
            style={{ width: '100%' }}
          />
        </div>

        <div style={{ marginBottom: '15px' }}>
          <label style={{ display: 'block', marginBottom: '5px', fontSize: '14px' }}>
            Segments: {segments}
          </label>
          <input
            type="range"
            min="1"
            max="50"
            value={segments}
            onChange={(e) => setSegments(Number(e.target.value))}
            style={{ width: '100%' }}
          />
        </div>

        <div style={{ marginBottom: '15px' }}>
          <label style={{ display: 'block', marginBottom: '5px', fontSize: '14px' }}>
            Rotation Speed: {rotationSpeed.toFixed(2)}
          </label>
          <input
            type="range"
            min="-5"
            max="5"
            step="0.1"
            value={rotationSpeed}
            onChange={(e) => setRotationSpeed(Number(e.target.value))}
            style={{ width: '100%' }}
          />
        </div>

        <div style={{ marginBottom: '15px' }}>
          <label style={{ display: 'block', marginBottom: '5px', fontSize: '14px' }}>
            Color Speed: {colorSpeed.toFixed(1)}
          </label>
          <input
            type="range"
            min="0"
            max="10"
            step="0.1"
            value={colorSpeed}
            onChange={(e) => setColorSpeed(Number(e.target.value))}
            style={{ width: '100%' }}
          />
        </div>

        <div style={{ marginBottom: '15px' }}>
          <label style={{ display: 'block', marginBottom: '5px', fontSize: '14px' }}>
            Audio Sensitivity: {sensitivity.toFixed(1)}
          </label>
          <input
            type="range"
            min="0.5"
            max="5"
            step="0.1"
            value={sensitivity}
            onChange={(e) => setSensitivity(Number(e.target.value))}
            style={{ width: '100%' }}
          />
        </div>

        <div style={{ marginBottom: '15px' }}>
          <label style={{ display: 'block', marginBottom: '5px', fontSize: '14px' }}>
            Blur: {blur}px
          </label>
          <input
            type="range"
            min="0"
            max="10"
            value={blur}
            onChange={(e) => setBlur(Number(e.target.value))}
            style={{ width: '100%' }}
          />
        </div>

        <div style={{ marginBottom: '15px' }}>
          <label style={{ display: 'flex', alignItems: 'center', cursor: 'pointer', fontSize: '14px' }}>
            <input
              type="checkbox"
              checked={mirror}
              onChange={(e) => setMirror(e.target.checked)}
              style={{ marginRight: '8px', width: '18px', height: '18px' }}
            />
            Mirror Effect
          </label>
        </div>

        <div style={{ marginBottom: '15px' }}>
          <label style={{ display: 'flex', alignItems: 'center', cursor: 'pointer', fontSize: '14px' }}>
            <input
              type="checkbox"
              checked={waveform}
              onChange={(e) => setWaveform(e.target.checked)}
              style={{ marginRight: '8px', width: '18px', height: '18px' }}
            />
            Waveform Mode
          </label>
        </div>
      </div>
    </div>
  )
}
