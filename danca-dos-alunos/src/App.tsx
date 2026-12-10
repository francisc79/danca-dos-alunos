import { useEffect, useMemo, useRef, useState } from 'react'
import {
  AudioLines, Plus, Music, Users, FolderOpen, Settings, Download, Upload,
  Search, Trash2, Pencil, Radio, Menu, X, CheckCircle2, AlertCircle,
  Headphones, ChevronRight, ListMusic
} from 'lucide-react'
import { db } from './services/database'
import { createAudioRecord, validateAudio } from './services/audioService'
import { createBackup, restoreBackup } from './services/backupService'
import { useAudioPlayer } from './hooks/useAudioPlayer'
import StudentRow from './components/StudentRow'
import PlayerBar from './components/PlayerBar'
import type { AppSettings, Presentation, Student } from './types'

type Page = 'home' | 'students' | 'settings'

const uid = () => crypto.randomUUID()

export default function App() {
  const [page, setPage] = useState<Page>('home')
  const [presentations, setPresentations] = useState<Presentation[]>([])
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [students, setStudents] = useState<Student[]>([])
  const [audioNames, setAudioNames] = useState<Record<string, string>>({})
  const [settings, setSettings] = useState<AppSettings>({ id: 'settings', volume: 0.8, autoNext: false, theme: 'light' })
  const [search, setSearch] = useState('')
  const [newPresentation, setNewPresentation] = useState('')
  const [newStudent, setNewStudent] = useState('')
  const [editingStudent, setEditingStudent] = useState<string | null>(null)
  const [editName, setEditName] = useState('')
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const backupInputRef = useRef<HTMLInputElement>(null)
  const targetStudentRef = useRef<string | null>(null)

  const selectedPresentation = presentations.find(p => p.id === selectedId) ?? null
  const player = useAudioPlayer(students, settings.volume, settings.autoNext)

  async function refreshPresentations() {
    const items = await db.getPresentations()
    items.sort((a, b) => b.updatedAt - a.updatedAt)
    setPresentations(items)
    if (!selectedId && items[0]) setSelectedId(items[0].id)
  }
  async function refreshStudents(presentationId: string) {
    const items = await db.getStudents(presentationId)
    items.sort((a, b) => a.order - b.order)
    setStudents(items)
    const names: Record<string, string> = {}
    for (const student of items) {
      if (student.audioId) {
        const audio = await db.getAudio(student.audioId)
        if (audio) names[student.id] = audio.name
      }
    }
    setAudioNames(names)
  }

  useEffect(() => {
    let alive = true
    ;(async () => {
      const [prefs, items] = await Promise.all([db.getSettings(), db.getPresentations()])
      if (!alive) return
      const teacherThemeApplied = localStorage.getItem('danca-teacher-theme-v1')
      const initialPrefs = teacherThemeApplied ? prefs : { ...prefs, theme: 'light' as const }
      if (!teacherThemeApplied) {
        await db.saveSettings(initialPrefs)
        localStorage.setItem('danca-teacher-theme-v1', '1')
      }
      setSettings(initialPrefs)
      items.sort((a, b) => b.updatedAt - a.updatedAt)
      setPresentations(items)
      if (items[0]) setSelectedId(items[0].id)
    })().catch(() => setError('Não foi possível inicializar o banco de dados local.'))
    return () => { alive = false }
  }, [])

  useEffect(() => {
    if (selectedId) void refreshStudents(selectedId)
    else setStudents([])
  }, [selectedId])

  useEffect(() => {
    document.documentElement.dataset.theme = settings.theme
  }, [settings.theme])

  const filteredStudents = useMemo(() => {
    const q = search.trim().toLocaleLowerCase('pt-BR')
    return students.filter(s => s.name.toLocaleLowerCase('pt-BR').includes(q))
  }, [students, search])

  async function createPresentation() {
    const name = newPresentation.trim()
    if (!name) return
    const now = Date.now()
    const item: Presentation = { id: uid(), name, createdAt: now, updatedAt: now }
    await db.savePresentation(item)
    setNewPresentation('')
    await refreshPresentations()
    setSelectedId(item.id)
    setPage('students')
    setMessage('Apresentação criada.')
  }

  async function removePresentation(item: Presentation) {
    if (!confirm(`Excluir "${item.name}" e todos os seus alunos e músicas? Esta ação não pode ser desfeita.`)) return
    if (selectedId === item.id) player.stop()
    await db.deletePresentation(item.id)
    const remaining = presentations.filter(p => p.id !== item.id)
    setPresentations(remaining)
    setSelectedId(remaining[0]?.id ?? null)
    setMessage('Apresentação excluída.')
  }

  async function addStudent() {
    if (!selectedId || !newStudent.trim()) return
    const student: Student = {
      id: uid(), presentationId: selectedId, name: newStudent.trim(),
      order: students.length ? Math.max(...students.map(s => s.order)) + 1 : 0,
      createdAt: Date.now()
    }
    await db.saveStudent(student)
    setNewStudent('')
    await refreshStudents(selectedId)
    setMessage('Aluno adicionado.')
  }

  async function saveStudentName(id: string) {
    const student = students.find(s => s.id === id)
    if (!student || !editName.trim()) return
    await db.saveStudent({ ...student, name: editName.trim() })
    setEditingStudent(null)
    await refreshStudents(student.presentationId)
  }

  async function removeStudent(student: Student) {
    if (!confirm(`Excluir ${student.name} e a música associada?`)) return
    if (player.activeStudentId === student.id) player.stop()
    await db.deleteStudent(student.id)
    if (selectedId) await refreshStudents(selectedId)
    setMessage('Aluno excluído.')
  }

  function chooseAudio(studentId: string) {
    targetStudentRef.current = studentId
    fileInputRef.current?.click()
  }

  async function onAudioSelected(file?: File) {
    const studentId = targetStudentRef.current
    if (!file || !studentId) return
    const validation = validateAudio(file)
    if (validation) { setError(validation); return }
    setBusy(true)
    try {
      const student = students.find(s => s.id === studentId)
      if (!student) return
      const record = createAudioRecord(file)
      await db.saveAudio(record)
      await db.saveStudent({ ...student, audioId: record.id })
      if (student.audioId) {
        const databaseAudio = await db.getAudio(student.audioId)
        if (databaseAudio) {
          // A música antiga não é mais referenciada por este aluno.
          const { dbPromise } = await import('./services/database')
          await (await dbPromise).delete('audios', student.audioId)
        }
      }
      await refreshStudents(student.presentationId)
      setMessage(`Música adicionada para ${student.name}.`)
    } catch {
      setError('Não foi possível salvar a música. Verifique o espaço disponível no navegador.')
    } finally {
      setBusy(false)
      if (fileInputRef.current) fileInputRef.current.value = ''
      targetStudentRef.current = null
    }
  }

  async function updateSetting(patch: Partial<AppSettings>) {
    const updated = { ...settings, ...patch }
    setSettings(updated)
    await db.saveSettings(updated)
  }

  function togglePlayback() {
    const current = students.find(s => s.id === player.activeStudentId)
    if (current) void player.playStudent(current)
    else {
      const first = students.find(s => s.audioId)
      if (first) void player.playStudent(first)
    }
  }
  function playRelative(direction: -1 | 1) {
    const index = students.findIndex(s => s.id === player.activeStudentId)
    const next = students[index + direction]
    if (next) void player.playStudent(next, true)
  }

  async function exportBackup() {
    setBusy(true)
    try {
      const blob = await createBackup()
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = `backup-danca-dos-alunos-${new Date().toISOString().slice(0, 10)}.zip`
      link.click()
      URL.revokeObjectURL(url)
      setMessage('Backup exportado.')
    } catch { setError('Falha ao criar o backup.') }
    finally { setBusy(false) }
  }

  async function importBackup(file?: File) {
    if (!file) return
    if (!confirm('A restauração substituirá os dados atuais deste aplicativo. Deseja continuar?')) return
    setBusy(true)
    try {
      await restoreBackup(file)
      player.stop()
      const items = await db.getPresentations()
      items.sort((a, b) => b.updatedAt - a.updatedAt)
      setPresentations(items)
      setSelectedId(items[0]?.id ?? null)
      setMessage('Backup restaurado com sucesso.')
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Não foi possível restaurar o backup.')
    } finally {
      setBusy(false)
      if (backupInputRef.current) backupInputRef.current.value = ''
    }
  }

  function showError(text: string) {
    setError(text)
    window.setTimeout(() => setError(''), 5500)
  }
  useEffect(() => {
    if (player.error) showError(player.error)
  }, [player.error])

  const activeStudent = students.find(s => s.id === player.activeStudentId)
  const totalAudioBytes = Object.keys(audioNames).length

  return (
    <div className="app-shell">
      <aside className={`sidebar ${menuOpen ? 'open' : ''}`}>
        <div className="brand">
          <div className="brand-mark"><AudioLines size={23} /></div>
          <div><strong>Dança dos Alunos</strong><span>Central de apresentações</span></div>
          <button className="mobile-close" onClick={() => setMenuOpen(false)}><X /></button>
        </div>
        <div className="nav-label">MENU PRINCIPAL</div>
        <button className={`nav-item ${page === 'home' ? 'active' : ''}`} onClick={() => { setPage('home'); setMenuOpen(false) }}><FolderOpen size={18}/> Apresentações</button>
        <button className={`nav-item ${page === 'students' ? 'active' : ''}`} onClick={() => { setPage('students'); setMenuOpen(false) }}><Users size={18}/> Alunos e músicas</button>
        <button className={`nav-item ${page === 'settings' ? 'active' : ''}`} onClick={() => { setPage('settings'); setMenuOpen(false) }}><Settings size={18}/> Configurações</button>
        <div className="sidebar-bottom">
          <div className="offline-card"><span className="online-dot"/> <div><strong>Modo local</strong><small>Dados neste dispositivo</small></div></div>
          <small className="version">DANÇA DOS ALUNOS · V1.0</small>
        </div>
      </aside>

      {menuOpen && <button className="mobile-scrim" onClick={() => setMenuOpen(false)} aria-label="Fechar menu"/>}

      <main className="main-area">
        <header className="topbar">
          <button className="mobile-menu" onClick={() => setMenuOpen(true)}><Menu /></button>
          <div className="breadcrumb">Dança dos Alunos <ChevronRight size={15}/> <span>{page === 'home' ? 'Apresentações' : page === 'students' ? 'Alunos e músicas' : 'Configurações'}</span></div>
          <div className="top-actions"><span className="local-pill"><span className="online-dot"/> Salvo neste dispositivo</span></div>
        </header>

        <div className="content">
          {page === 'home' && (
            <>
              <div className="page-heading">
                <div><span className="eyebrow">ORGANIZAÇÃO ESCOLAR</span><h1>Apresentações</h1><p>Crie e organize as apresentações musicais da turma.</p></div>
              </div>
              <section className="create-card">
                <div className="create-icon"><Plus size={22}/></div>
                <div className="create-copy"><strong>Nova apresentação</strong><span>Crie uma lista independente de alunos e músicas.</span></div>
                <div className="create-form"><input value={newPresentation} onChange={e => setNewPresentation(e.target.value)} onKeyDown={e => e.key === 'Enter' && void createPresentation()} placeholder="Ex.: Festa Junina 2027"/><button className="primary-button" onClick={() => void createPresentation()} disabled={!newPresentation.trim()}><Plus size={17}/> Criar</button></div>
              </section>
              <div className="section-heading"><div><h2>Minhas apresentações</h2><span>{presentations.length} cadastrada(s)</span></div></div>
              {presentations.length === 0 ? (
                <div className="empty-state"><div className="empty-icon"><ListMusic size={30}/></div><h3>Nenhuma apresentação ainda</h3><p>Digite um nome acima para criar sua primeira apresentação.</p></div>
              ) : (
                <div className="presentation-list">{presentations.map(item => (
                  <div className={`presentation-card ${selectedId === item.id ? 'chosen' : ''}`} key={item.id}>
                    <div className="presentation-icon"><Music size={22}/></div>
                    <div className="presentation-info"><strong>{item.name}</strong><span>Atualizada em {new Date(item.updatedAt).toLocaleDateString('pt-BR')}</span></div>
                    <button className="text-button" onClick={() => { setSelectedId(item.id); setPage('students') }}>Abrir <ChevronRight size={16}/></button>
                    <button className="icon-button danger" onClick={() => void removePresentation(item)} title="Excluir apresentação"><Trash2 size={17}/></button>
                  </div>
                ))}</div>
              )}
            </>
          )}

          {page === 'students' && (
            <>
              <div className="page-heading split-heading">
                <div><span className="eyebrow">LISTA DE REPRODUÇÃO</span><h1>{selectedPresentation?.name ?? 'Alunos e músicas'}</h1><p>Selecione um aluno para tocar sua música na caixa de som.</p></div>
                <button className="secondary-button" onClick={() => setPage('home')}><FolderOpen size={17}/> Apresentações</button>
              </div>
              {!selectedId ? (
                <div className="empty-state"><div className="empty-icon"><FolderOpen size={30}/></div><h3>Escolha uma apresentação</h3><p>Crie uma apresentação antes de cadastrar os alunos.</p><button className="primary-button" onClick={() => setPage('home')}>Ir para apresentações</button></div>
              ) : (
                <>
                  <div className="student-toolbar">
                    <div className="add-student-form"><input value={newStudent} onChange={e => setNewStudent(e.target.value)} onKeyDown={e => e.key === 'Enter' && void addStudent()} placeholder="Nome do aluno"/><button className="primary-button" onClick={() => void addStudent()} disabled={!newStudent.trim()}><Plus size={17}/> Adicionar aluno</button></div>
                    <div className="search-box"><Search size={17}/><input value={search} onChange={e => setSearch(e.target.value)} placeholder="Buscar aluno..."/></div>
                  </div>
                  <div className="list-heading"><div><h2>Alunos cadastrados</h2><span>{students.length} aluno(s) · {totalAudioBytes} música(s) vinculada(s)</span></div><span className="hint"><Radio size={15}/> Toque no nome para reproduzir</span></div>
                  <div className="student-list">
                    {filteredStudents.length === 0 ? <div className="empty-inline">{students.length ? 'Nenhum aluno encontrado.' : 'Adicione o primeiro aluno desta apresentação.'}</div> :
                      filteredStudents.map((student, index) => (
                        <div key={student.id}>
                          {editingStudent === student.id ? (
                            <div className="edit-row"><input value={editName} onChange={e => setEditName(e.target.value)} onKeyDown={e => e.key === 'Enter' && void saveStudentName(student.id)}/><button className="primary-button small" onClick={() => void saveStudentName(student.id)}>Salvar</button><button className="secondary-button small" onClick={() => setEditingStudent(null)}>Cancelar</button></div>
                          ) : (
                            <div className="student-row-wrap">
                              <StudentRow student={student} index={index} active={player.activeStudentId === student.id} playing={player.playing} audioName={audioNames[student.id]} onPlay={() => void player.playStudent(student)} onUpload={() => chooseAudio(student.id)} onDelete={() => void removeStudent(student)}/>
                              <button className="edit-student" title="Editar nome" onClick={() => { setEditingStudent(student.id); setEditName(student.name) }}><Pencil size={15}/></button>
                            </div>
                          )}
                        </div>
                      ))
                    }
                  </div>
                  <div className="presentation-tip"><Headphones size={18}/><span><strong>Dica:</strong> conecte o celular à caixa de som Bluetooth antes de iniciar. O áudio seguirá a saída selecionada pelo Android.</span></div>
                </>
              )}
            </>
          )}

          {page === 'settings' && (
            <>
              <div className="page-heading"><div><span className="eyebrow">PREFERÊNCIAS</span><h1>Configurações</h1><p>Personalize a reprodução e gerencie seus dados locais.</p></div></div>
              <section className="settings-card">
                <h2>Reprodução</h2>
                <label className="setting-row"><span><strong>Reproduzir próximo aluno automaticamente</strong><small>Ao terminar uma música, inicia a próxima que tiver áudio.</small></span><input type="checkbox" checked={settings.autoNext} onChange={e => void updateSetting({ autoNext: e.target.checked })}/></label>
                <label className="setting-row"><span><strong>Volume padrão</strong><small>Volume inicial do reprodutor.</small></span><span className="setting-volume"><input type="range" min="0" max="1" step="0.01" value={settings.volume} onChange={e => void updateSetting({ volume: Number(e.target.value) })}/>{Math.round(settings.volume * 100)}%</span></label>
                <label className="setting-row"><span><strong>Tema visual</strong><small>Escolha a aparência do aplicativo.</small></span><select value={settings.theme} onChange={e => void updateSetting({ theme: e.target.value as 'dark' | 'light' })}><option value="dark">Escuro</option><option value="light">Claro</option></select></label>
              </section>
              <section className="settings-card">
                <h2>Backup e restauração</h2><p className="settings-description">O backup inclui apresentações, alunos, configurações e arquivos de áudio.</p>
                <div className="backup-actions"><button className="primary-button" onClick={() => void exportBackup()} disabled={busy}><Download size={17}/> Exportar backup (.zip)</button><button className="secondary-button" onClick={() => backupInputRef.current?.click()} disabled={busy}><Upload size={17}/> Restaurar backup</button></div>
                <div className="warning-note"><AlertCircle size={17}/> Restaurar um backup substitui todos os dados atuais. Exporte um backup antes de restaurar.</div>
              </section>
              <section className="settings-card about-card"><h2>Sobre o aplicativo</h2><p>Dança dos Alunos · Versão 1.0</p><p>Aplicativo local. Suas músicas e cadastros permanecem no armazenamento deste navegador.</p></section>
            </>
          )}
        </div>

        <div className="player-dock">
          <PlayerBar name={activeStudent?.name ?? ''} playing={player.playing} currentTime={player.currentTime} duration={player.duration} volume={settings.volume} onToggle={togglePlayback} onStop={player.stop} onVolume={v => void updateSetting({ volume: v })} onSeek={player.seek} onPrevious={() => playRelative(-1)} onNext={() => playRelative(1)}/>
        </div>
      </main>

      <input ref={fileInputRef} className="hidden" type="file" accept="audio/*,.mp3,.wav,.m4a,.aac,.ogg,.flac" onChange={e => void onAudioSelected(e.target.files?.[0])}/>
      <input ref={backupInputRef} className="hidden" type="file" accept=".zip,application/zip" onChange={e => void importBackup(e.target.files?.[0])}/>
      {busy && <div className="busy-indicator">Processando...</div>}
      {message && <div className="toast success"><CheckCircle2 size={17}/>{message}<button onClick={() => setMessage('')}><X size={15}/></button></div>}
      {error && <div className="toast error"><AlertCircle size={17}/>{error}<button onClick={() => setError('')}><X size={15}/></button></div>}
    </div>
  )
}