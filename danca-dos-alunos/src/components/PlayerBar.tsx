import { Pause, Play, Square, Volume2, SkipBack, SkipForward } from 'lucide-react'
import { formatTime } from '../services/audioService'

interface Props {
  name: string
  playing: boolean
  currentTime: number
  duration: number
  volume: number
  onToggle: () => void
  onStop: () => void
  onVolume: (value: number) => void
  onSeek: (value: number) => void
  onPrevious: () => void
  onNext: () => void
}
export default function PlayerBar(props: Props) {
  const { name, playing, currentTime, duration, volume, onToggle, onStop, onVolume, onSeek, onPrevious, onNext } = props
  return (
    <section className="player-panel">
      <div className="now-playing">
        <div className="album-icon"><Volume2 size={22} /></div>
        <div className="now-copy">
          <span className="eyebrow">TOCANDO AGORA</span>
          <strong>{name || 'Nenhum aluno selecionado'}</strong>
          <span className="muted">{name ? 'Música associada ao aluno' : 'Selecione um aluno na lista'}</span>
        </div>
      </div>
      <div className="timeline">
        <span>{formatTime(currentTime)}</span>
        <input aria-label="Progresso da música" type="range" min="0" max={Math.max(duration, 0.01)} step="0.1" value={Math.min(currentTime, duration || 0)} onChange={e => onSeek(Number(e.target.value))} />
        <span>{formatTime(duration)}</span>
      </div>
      <div className="player-controls">
        <button className="control-button" onClick={onPrevious} title="Aluno anterior"><SkipBack /></button>
        <button className="main-play" onClick={onToggle} title={playing ? 'Pausar' : 'Reproduzir'}>{playing ? <Pause fill="currentColor" /> : <Play fill="currentColor" />}</button>
        <button className="control-button" onClick={onNext} title="Próximo aluno"><SkipForward /></button>
        <button className="control-button stop-control" onClick={onStop} title="Parar"><Square size={18} /></button>
      </div>
      <div className="volume-control">
        <Volume2 size={17} />
        <input aria-label="Volume" type="range" min="0" max="1" step="0.01" value={volume} onChange={e => onVolume(Number(e.target.value))} />
        <span>{Math.round(volume * 100)}%</span>
      </div>
    </section>
  )
}