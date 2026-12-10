import { Music2, Play, Pause, Upload, Trash2, GripVertical } from 'lucide-react'
import type { Student } from '../types'

interface Props {
  student: Student
  index: number
  active: boolean
  playing: boolean
  audioName?: string
  onPlay: () => void
  onUpload: () => void
  onDelete: () => void
}
export default function StudentRow({ student, index, active, playing, audioName, onPlay, onUpload, onDelete }: Props) {
  return (
    <div className={`student-row ${active ? 'active' : ''}`}>
      <div className="student-number">{index + 1}</div>
      <button className="student-main" onClick={onPlay} aria-label={`Reproduzir música de ${student.name}`}>
        <span className="student-name">{student.name}</span>
        <span className="student-track">
          <Music2 size={14} /> {audioName ?? 'Nenhuma música adicionada'}
        </span>
      </button>
      <button className={`icon-button play-button ${active ? 'selected' : ''}`} onClick={onPlay} title={active && playing ? 'Pausar' : 'Reproduzir'}>
        {active && playing ? <Pause size={19} /> : <Play size={19} />}
      </button>
      <button className="icon-button" onClick={onUpload} title="Adicionar ou trocar música"><Upload size={18} /></button>
      <button className="icon-button danger" onClick={onDelete} title="Excluir aluno"><Trash2 size={17} /></button>
      <span className="drag-hint"><GripVertical size={17} /></span>
    </div>
  )
}