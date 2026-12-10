import JSZip from 'jszip'
import { db } from './database'

export async function createBackup(): Promise<Blob> {
  const data = await db.exportAll()
  const zip = new JSZip()
  const audioManifest = []
  for (const audio of data.audios) {
    const filename = `audios/${audio.id}`
    zip.file(filename, audio.blob)
    audioManifest.push({
      id: audio.id, name: audio.name, mimeType: audio.mimeType,
      size: audio.size, duration: audio.duration, createdAt: audio.createdAt,
      filename
    })
  }
  zip.file('data.json', JSON.stringify({
    version: 1, exportedAt: data.exportedAt, presentations: data.presentations,
    students: data.students, audios: audioManifest, settings: data.settings
  }, null, 2))
  return zip.generateAsync({ type: 'blob', compression: 'DEFLATE' })
}

export async function restoreBackup(file: File): Promise<void> {
  const zip = await JSZip.loadAsync(file)
  const dataFile = zip.file('data.json')
  if (!dataFile) throw new Error('O backup não contém data.json.')
  const manifest = JSON.parse(await dataFile.async('string'))
  if (manifest.version !== 1 || !Array.isArray(manifest.audios)) {
    throw new Error('Versão de backup não reconhecida.')
  }
  const audios = []
  for (const item of manifest.audios) {
    const audioZipFile = zip.file(item.filename)
    if (!audioZipFile) throw new Error(`Áudio ausente no backup: ${item.name}`)
    const blob = await audioZipFile.async('blob')
    audios.push({ ...item, blob })
  }
  await db.importAll({ ...manifest, audios })
}