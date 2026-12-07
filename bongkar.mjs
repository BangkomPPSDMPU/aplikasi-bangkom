// Memecah hasil Gemini (semua .txt/.md di folder dari-gemini/) menjadi file proyek.
// Pakai: node bongkar.mjs
import { readFileSync, writeFileSync, mkdirSync, readdirSync, existsSync, renameSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = dirname(fileURLToPath(import.meta.url))
const inbox = join(root, 'dari-gemini')

// Isi dari AI lain tidak boleh keluar folder proyek atau mengubah setelan alat bantu.
const terlarang = (p) => {
  const bagian = p.split('/')
  return p.includes(':') || p.startsWith('/') ||
    bagian.some((s) => s === '' || /[. ]$/.test(s)) || // termasuk ".." dan "nama."
    ['.git', '.claude', '.playwright', 'dari-gemini'].includes(bagian[0].toLowerCase()) ||
    ['claude.md', 'bongkar.mjs', 'prompt-gemini.md'].includes(bagian.at(-1).toLowerCase())
}

if (!existsSync(inbox)) mkdirSync(inbox)
const sumber = readdirSync(inbox).filter((f) => /\.(txt|md)$/i.test(f))
  .sort((a, b) => a.localeCompare(b, 'id', { numeric: true }))
if (!sumber.length) {
  console.log('Folder dari-gemini/ masih kosong. Taruh file .txt dari Gemini di situ.')
  process.exit(1)
}

const hasil = new Map() // path -> isi; bagian yang lebih baru menimpa yang lama
const masalah = []
for (const nama of sumber) {
  let path = null
  let isi = []
  for (const baris of readFileSync(join(inbox, nama), 'utf8').replace(/^﻿/, '').split(/\r?\n/)) {
    const awal = baris.match(/^===FILE: (.+?)===\s*$/)
    if (awal) {
      if (path) masalah.push(`${nama}: ${path} terpotong (tidak ada ===END===)`)
      path = awal[1].trim().replaceAll('\\', '/')
      isi = []
    } else if (path && /^===END===\s*$/.test(baris)) {
      if (terlarang(path)) masalah.push(`${nama}: ${path} ditolak (lokasi tidak diizinkan)`)
      else hasil.set(path, isi.join('\n') + '\n')
      path = null
    } else if (path) {
      isi.push(baris)
    }
  }
  if (path) masalah.push(`${nama}: ${path} terpotong (tidak ada ===END===)`)
}

for (const [path, isi] of hasil) {
  const tujuan = resolve(root, path)
  const status = existsSync(tujuan) ? 'ditimpa' : 'baru   '
  mkdirSync(dirname(tujuan), { recursive: true })
  writeFileSync(tujuan, isi)
  console.log(`${status}  ${path}`)
}
console.log(`\n${hasil.size} file ditulis.`)
if (masalah.length) console.log('\nPERLU DICEK:\n- ' + masalah.join('\n- '))
if (masalah.length || !hasil.size) {
  process.exitCode = 1
} else {
  // Yang sudah dibongkar disingkirkan, supaya tidak menimpa perbaikan saat dijalankan lagi.
  const arsip = join(inbox, 'sudah')
  mkdirSync(arsip, { recursive: true })
  for (const nama of sumber) renameSync(join(inbox, nama), join(arsip, `${Date.now()}-${nama}`))
}
