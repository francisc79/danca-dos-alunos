import type { AudioFile } from '../types'

const SUPPORTED = new Set([
  'audio/mpeg', 'audio/mp3', 'audio/wav', 'audio/x-wav', 'audio/mp4',
  'audio/aac', 'audio/ogg', 'audio/flac', 'audio/webm', 'audio/3gpp'
])

export function validateAudio(file: File): string | null {
  const extension = file.name.split('.').pop()?.toLowerCase()
  const allowedExtensions = ['mp3', 'wav', 'm4a', 'aac', 'ogg', 'flac', 'webm', '3gp']
  if (!SUPPORTED.has(file.type) && !allowedExtensions.includes(extension ?? '')) {
    return 'Formato não reconhecido. Escolha um arquivo MP3, WAV, M4A, AAC, OGG ou FLAC.'
  }
  if (file.size === 0) return 'O arquivo está vazio.'
  return null
}

export function createAudioRecord(file: File): AudioFile {
  return {
    id: crypto.randomUUID(),
    name: file.name,
    mimeType: file.type || 'application/octet-stream',
    size: file.size,
    blob: file,
    createdAt: Date.now()
  }
}

export function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00'
  const min = Math.floor(seconds / 60)
  const sec = Math.floor(seconds % 60).toString().padStart(2, '0')
  return `${min}:${sec}`
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}