import { openDB, type DBSchema } from 'idb'
import type { AudioFile, AppSettings, Presentation, Student } from '../types'

interface DanceDB extends DBSchema {
  presentations: { key: string; value: Presentation }
  students: { key: string; value: Student; indexes: { 'by-presentation': string } }
  audios: { key: string; value: AudioFile }
  settings: { key: string; value: AppSettings }
}

const DB_NAME = 'danca-dos-alunos'
const DB_VERSION = 1

export const dbPromise = openDB<DanceDB>(DB_NAME, DB_VERSION, {
  upgrade(db) {
    db.createObjectStore('presentations', { keyPath: 'id' })
    const students = db.createObjectStore('students', { keyPath: 'id' })
    students.createIndex('by-presentation', 'presentationId')
    db.createObjectStore('audios', { keyPath: 'id' })
    db.createObjectStore('settings', { keyPath: 'id' })
  }
})

export const db = {
  async getPresentations() {
    return (await dbPromise).getAll('presentations')
  },
  async savePresentation(item: Presentation) {
    return (await dbPromise).put('presentations', item)
  },
  async deletePresentation(id: string) {
    const database = await dbPromise
    const tx = database.transaction(['presentations', 'students', 'audios'], 'readwrite')
    const students = await tx.objectStore('students').index('by-presentation').getAll(id)
    for (const student of students) {
      if (student.audioId) await tx.objectStore('audios').delete(student.audioId)
      await tx.objectStore('students').delete(student.id)
    }
    await tx.objectStore('presentations').delete(id)
    await tx.done
  },
  async getStudents(presentationId: string) {
    return (await dbPromise).getAllFromIndex('students', 'by-presentation', presentationId)
  },
  async saveStudent(item: Student) {
    return (await dbPromise).put('students', item)
  },
  async deleteStudent(id: string) {
    const database = await dbPromise
    const student = await database.get('students', id)
    if (!student) return
    const tx = database.transaction(['students', 'audios'], 'readwrite')
    await tx.objectStore('students').delete(id)
    if (student.audioId) await tx.objectStore('audios').delete(student.audioId)
    await tx.done
  },
  async saveAudio(item: AudioFile) {
    return (await dbPromise).put('audios', item)
  },
  async getAudio(id: string) {
    return (await dbPromise).get('audios', id)
  },
  async saveSettings(settings: AppSettings) {
    return (await dbPromise).put('settings', settings)
  },
  async getSettings(): Promise<AppSettings> {
    const database = await dbPromise
    return (await database.get('settings', 'settings')) ?? {
      id: 'settings', volume: 0.8, autoNext: false, theme: 'light'
    }
  },
  async exportAll() {
    const database = await dbPromise
    const [presentations, students, audios, settings] = await Promise.all([
      database.getAll('presentations'),
      database.getAll('students'),
      database.getAll('audios'),
      database.get('settings', 'settings')
    ])
    return { version: 1, exportedAt: new Date().toISOString(), presentations, students, audios, settings }
  },
  async importAll(data: any) {
    if (!data || data.version !== 1 || !Array.isArray(data.presentations) ||
        !Array.isArray(data.students) || !Array.isArray(data.audios)) {
      throw new Error('Arquivo de backup inválido ou incompatível.')
    }
    const database = await dbPromise
    const tx = database.transaction(['presentations', 'students', 'audios', 'settings'], 'readwrite')
    await Promise.all([
      tx.objectStore('presentations').clear(),
      tx.objectStore('students').clear(),
      tx.objectStore('audios').clear(),
      tx.objectStore('settings').clear()
    ])
    for (const item of data.presentations) await tx.objectStore('presentations').put(item)
    for (const item of data.students) await tx.objectStore('students').put(item)
    for (const item of data.audios) await tx.objectStore('audios').put(item)
    if (data.settings) await tx.objectStore('settings').put(data.settings)
    await tx.done
  }
}