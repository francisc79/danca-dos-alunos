import { useCallback, useEffect, useRef, useState } from 'react'
import { db } from '../services/database'
import { formatTime } from '../services/audioService'
import type { Student } from '../types'

export function useAudioPlayer(students: Student[], volume: number, autoNext: boolean) {
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const objectUrlRef = useRef<string | null>(null)
  const requestRef = useRef(0)
  const studentsRef = useRef(students)
  const activeIdRef = useRef<string | null>(null)
  const autoNextRef = useRef(autoNext)
  const playRef = useRef<(student: Student, fromAuto?: boolean) => Promise<void>>(async () => {})
  const [activeStudentId, setActiveStudentId] = useState<string | null>(null)
  const [playing, setPlaying] = useState(false)
  const [currentTime, setCurrentTime] = useState(0)
  const [duration, setDuration] = useState(0)
  const [error, setError] = useState('')

  useEffect(() => { studentsRef.current = students }, [students])
  useEffect(() => { autoNextRef.current = autoNext }, [autoNext])
  useEffect(() => { activeIdRef.current = activeStudentId }, [activeStudentId])

  useEffect(() => {
    const audio = new Audio()
    audio.preload = 'auto'
    audioRef.current = audio
    const onTime = () => setCurrentTime(audio.currentTime || 0)
    const onDuration = () => setDuration(Number.isFinite(audio.duration) ? audio.duration : 0)
    const onPlay = () => setPlaying(true)
    const onPause = () => setPlaying(false)
    const onEnded = () => {
      setPlaying(false)
      if (autoNextRef.current && activeIdRef.current) {
        const list = studentsRef.current
        const index = list.findIndex(s => s.id === activeIdRef.current)
        const next = list.slice(index + 1).find(s => !!s.audioId)
        if (next) void playRef.current(next, true)
      }
    }
    const onError = () => {
      if (audio.error) {
        setPlaying(false)
        setError('Não foi possível reproduzir este áudio. Verifique o arquivo ou o formato.')
      }
    }
    audio.addEventListener('timeupdate', onTime)
    audio.addEventListener('loadedmetadata', onDuration)
    audio.addEventListener('play', onPlay)
    audio.addEventListener('pause', onPause)
    audio.addEventListener('ended', onEnded)
    audio.addEventListener('error', onError)
    return () => {
      audio.pause()
      audio.src = ''
      if (objectUrlRef.current) URL.revokeObjectURL(objectUrlRef.current)
      audio.removeEventListener('timeupdate', onTime)
      audio.removeEventListener('loadedmetadata', onDuration)
      audio.removeEventListener('play', onPlay)
      audio.removeEventListener('pause', onPause)
      audio.removeEventListener('ended', onEnded)
      audio.removeEventListener('error', onError)
    }
  }, [])

  useEffect(() => {
    if (audioRef.current) audioRef.current.volume = volume
  }, [volume])

  const playStudent = useCallback(async (student: Student, fromAuto = false) => {
    const audio = audioRef.current
    if (!audio) return
    if (!student.audioId) {
      setError(`${student.name} ainda não tem uma música cadastrada.`)
      return
    }
    if (activeIdRef.current === student.id && !fromAuto) {
      if (audio.paused && audio.src) {
        try { await audio.play(); setError('') } catch { setError('Toque novamente para iniciar o áudio.') }
      } else {
        audio.pause()
      }
      return
    }
    const request = ++requestRef.current
    setError('')
    audio.pause()
    audio.currentTime = 0
    setCurrentTime(0)
    setDuration(0)
    activeIdRef.current = student.id
    setActiveStudentId(student.id)
    const record = await db.getAudio(student.audioId)
    if (request !== requestRef.current) return
    if (!record) {
      setError('O arquivo de música não foi encontrado. Adicione a música novamente.')
      return
    }
    if (objectUrlRef.current) URL.revokeObjectURL(objectUrlRef.current)
    const url = URL.createObjectURL(record.blob)
    objectUrlRef.current = url
    audio.src = url
    audio.load()
    try { await audio.play() }
    catch { setError('O navegador bloqueou a reprodução. Toque novamente no aluno para iniciar.') }
  }, [])
  playRef.current = playStudent

  const stop = useCallback(() => {
    ++requestRef.current
    const audio = audioRef.current
    if (audio) { audio.pause(); audio.currentTime = 0; audio.removeAttribute('src'); audio.load() }
    if (objectUrlRef.current) URL.revokeObjectURL(objectUrlRef.current)
    objectUrlRef.current = null
    activeIdRef.current = null
    setActiveStudentId(null)
    setCurrentTime(0)
    setDuration(0)
    setPlaying(false)
    setError('')
  }, [])

  const seek = (value: number) => {
    if (audioRef.current && duration > 0) audioRef.current.currentTime = value
  }

  return {
    activeStudentId, playing, currentTime, duration, error, playStudent, stop, seek,
    currentLabel: formatTime(currentTime), durationLabel: formatTime(duration)
  }
}