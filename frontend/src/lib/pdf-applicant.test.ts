import { PDFDocument, StandardFonts } from 'pdf-lib'
import { describe, expect, it } from 'vitest'
import { buildApplicantPdf, createAnswerResolver, sanitizePdfText } from './pdf-applicant'
import type { AdminApplicationDetail } from '@/types/recruitment'

// PNG 1x1 valid
const PNG_1X1 =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+ip1sAAAAASUVORK5CYII='

async function makeSourcePdf(): Promise<ArrayBuffer> {
  const src = await PDFDocument.create()
  const font = await src.embedFont(StandardFonts.Helvetica)
  const page = src.addPage([595.28, 841.89])
  page.drawText('Lembar asli dari berkas pelamar', { x: 48, y: 800, size: 14, font })
  const saved = await src.save()
  return saved.buffer.slice(saved.byteOffset, saved.byteOffset + saved.byteLength) as ArrayBuffer
}

const detail = {
  code: 'APP-2026-TESTXX',
  status: 'SUBMITTED',
  submittedAt: '2026-12-01T00:00:00.000Z',
  applicant: { id: 1, name: 'Budi Santoso', email: 'budi@example.com' },
  vacancy: { title: 'Perawat' },
  formSchema: {
    sections: [
      {
        key: 'data_pribadi',
        title: 'Data Pribadi',
        fields: [{ key: 'nama', label: 'Nama lengkap', type: 'text', required: true }],
      },
    ],
  },
  documents: [
    {
      id: 9,
      documentTypeId: 1,
      documentTypeName: 'Ijazah',
      fieldKey: 'ijazah_file',
      originalName: 'ijazah-budi.pdf',
      mimeType: 'application/pdf',
      sizeBytes: 1024,
      status: 'VERIFIED',
      ocrStatus: 'DONE',
      notes: null,
      createdAt: '2026-12-01T00:00:00.000Z',
    },
    {
      id: 10,
      documentTypeId: 2,
      documentTypeName: 'Foto',
      fieldKey: 'foto_file',
      originalName: 'foto 😀.png',
      mimeType: 'image/png',
      sizeBytes: 1024,
      status: 'PENDING',
      ocrStatus: 'PENDING',
      notes: null,
      createdAt: '2026-12-01T00:00:00.000Z',
    },
  ],
  timeline: [
    { status: 'SUBMITTED', note: 'Lamaran diterima', at: '2026-12-01T00:00:00.000Z', isPublic: true },
  ],
} as unknown as AdminApplicationDetail

describe('createAnswerResolver', () => {
  const withAnswers = {
    ...detail,
    answers: { nama: 'Budi Santoso', setuju: true },
  } as unknown as AdminApplicationDetail

  it('mengembalikan jawaban teks apa adanya', () => {
    expect(createAnswerResolver(withAnswers)('nama', 'text')).toBe('Budi Santoso')
  })

  it('mengembalikan nama berkas untuk field file', () => {
    expect(createAnswerResolver(withAnswers)('ijazah_file', 'file')).toBe('ijazah-budi.pdf')
  })

  it('mengembalikan Ya untuk checkbox tercentang', () => {
    expect(createAnswerResolver(withAnswers)('setuju', 'checkbox')).toBe('Ya')
  })

  it('mengembalikan strip untuk jawaban kosong', () => {
    expect(createAnswerResolver(withAnswers)('tidak_ada', 'text')).toBe('—')
  })
})

describe('sanitizePdfText', () => {
  it('mengganti karakter di luar WinAnsi dengan strip', () => {
    expect(sanitizePdfText('Budi 😀 — ok')).toBe('Budi -- - ok')
  })
})

describe('buildApplicantPdf', () => {
  it('menghasilkan PDF valid dengan lampiran PDF dan gambar tersemat', async () => {
    const pdfBytes = await makeSourcePdf()
    const pngBytes = Uint8Array.from(atob(PNG_1X1), (c) => c.charCodeAt(0)).buffer
    const fetchBytes = async (doc: (typeof detail.documents)[number]) => {
      if (doc.id === 9) return { bytes: pdfBytes, mimeType: 'application/pdf' }
      if (doc.id === 10) return { bytes: pngBytes, mimeType: 'image/png' }
      return null
    }

    const blob = await buildApplicantPdf(detail, () => 'Budi Santoso', fetchBytes)
    const bytes = new Uint8Array(await blob.arrayBuffer())
    expect(new TextDecoder().decode(bytes.slice(0, 4))).toBe('%PDF')

    const loaded = await PDFDocument.load(bytes)
    // Halaman detail + 1 halaman salinan PDF lampiran + 1 halaman lampiran gambar
    expect(loaded.getPageCount()).toBeGreaterThanOrEqual(3)
  })

  it('tetap berhasil bila sebuah berkas gagal diambil', async () => {
    const blob = await buildApplicantPdf(detail, () => 'Budi Santoso', async () => null)
    const bytes = new Uint8Array(await blob.arrayBuffer())
    expect(new TextDecoder().decode(bytes.slice(0, 4))).toBe('%PDF')
  })
})
