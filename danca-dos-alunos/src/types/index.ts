export interface Presentation {
  id: string
  name: string
  createdAt: number
  updatedAt: number
}

export interface Student {
  id: string
  presentationId: string
  name: string
  order: number
  audioId?: string
  createdAt: number
}

export interface AudioFile {
  id: string
  name: string
  mimeType: string
  size: number
  duration?: number
  blob: Blob
  createdAt: number
}

export interface AppSettings {
  id: 'settings'
  volume: number
  autoNext: boolean
  theme: 'dark' | 'light'
}