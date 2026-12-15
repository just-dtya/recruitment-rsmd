import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from 'pdf-lib'
import { formatDateID } from '@/lib/format'
import { applicationStatusLabel, type AdminApplicationDetail, type ApplicationDocument } from '@/types/recruitment'

export type AnswerResolver = (key: string, type: string) => string

export function createAnswerResolver(detail: AdminApplicationDetail): AnswerResolver {
  return (key: string, type: string): string => {
    if (type === 'file') {
      const docs = detail.documents.filter((doc) => doc.fieldKey === key)
      return docs.length > 0 ? docs.map((doc) => doc.originalName).join(', ') : '—'
    }
    const value = detail.answers[key]
    if (value === undefined || value === null || value === '') return '—'
    if (type === 'checkbox') return value === true ? 'Ya' : 'Tidak'
    return String(value)
  }
}

export interface FetchedDocument {
  bytes: ArrayBuffer
  mimeType: string
}

export type FetchDocumentBytes = (doc: ApplicationDocument) => Promise<FetchedDocument | null>

export const DOC_STATUS_LABEL: Record<string, string> = {
  PENDING: 'Menunggu verifikasi',
  VERIFIED: 'Terverifikasi',
  REJECTED: 'Ditolak',
}

export const OCR_STATUS_LABEL: Record<string, string> = {
  PENDING: 'Antre',
  PROCESSING: 'Diproses',
  DONE: 'Selesai',
  FAILED: 'Gagal',
  SKIPPED: 'Dilewati',
}

const PAGE_W = 595.28
const PAGE_H = 841.89
const MARGIN = 48
const CONTENT_W = PAGE_W - MARGIN * 2
const INK = rgb(0.07, 0.07, 0.07)
const GRAY = rgb(0.45, 0.45, 0.45)

export function sanitizePdfText(text: string): string {
  return text.replace(/[^\x20-\xFF\n]/g, '-')
}

function wrapLines(font: PDFFont, text: string, size: number, maxWidth: number): string[] {
  const out: string[] = []
  for (const paragraph of sanitizePdfText(text).split('\n')) {
    const words = paragraph.split(/\s+/).filter(Boolean)
    if (words.length === 0) {
      out.push('')
      continue
    }
    let line = ''
    const pushWord = (word: string) => {
      if (font.widthOfTextAtSize(word, size) <= maxWidth) {
        line = word
        return
      }
      let chunk = ''
      for (const ch of word) {
        const trial = chunk + ch
        if (font.widthOfTextAtSize(trial, size) <= maxWidth || chunk === '') {
          chunk = trial
        } else {
          out.push(chunk)
          chunk = ch
        }
      }
      line = chunk
    }
    for (const word of words) {
      const candidate = line ? `${line} ${word}` : word
      if (font.widthOfTextAtSize(candidate, size) <= maxWidth) {
        line = candidate
      } else if (line === '') {
        pushWord(word)
      } else {
        out.push(line)
        line = ''
        pushWord(word)
      }
    }
    if (line) out.push(line)
  }
  return out.length > 0 ? out : ['']
}

export async function buildApplicantPdf(
  detail: AdminApplicationDetail,
  resolveAnswer: AnswerResolver,
  fetchDocumentBytes: FetchDocumentBytes,
): Promise<Blob> {
  const doc = await PDFDocument.create()
  doc.setTitle(`Detail Pelamar - ${detail.code}`)
  const regular = await doc.embedFont(StandardFonts.Helvetica)
  const bold = await doc.embedFont(StandardFonts.HelveticaBold)

  let page: PDFPage = doc.addPage([PAGE_W, PAGE_H])
  let y = PAGE_H - MARGIN

  const newPage = () => {
    page = doc.addPage([PAGE_W, PAGE_H])
    y = PAGE_H - MARGIN
  }
  const ensure = (height: number) => {
    if (y - height < MARGIN) newPage()
  }
  const drawWrapped = (
    text: string,
    font: PDFFont,
    size: number,
    x: number,
    maxWidth: number,
    color = INK,
  ) => {
    const lineHeight = size * 1.4
    for (const line of wrapLines(font, text, size, maxWidth)) {
      ensure(lineHeight)
      if (line) page.drawText(line, { x, y: y - size, size, font, color })
      y -= lineHeight
    }
  }
  const gap = (height: number) => {
    y -= height
    if (y < MARGIN) newPage()
  }
  const heading = (text: string) => {
    gap(12)
    drawWrapped(text, bold, 13, MARGIN, CONTENT_W)
    gap(4)
  }
  const row = (label: string, value: string) => {
    const labelW = 150
    const valueX = MARGIN + labelW + 8
    const lines = wrapLines(regular, value, 10.5, PAGE_W - MARGIN - valueX)
    const height = lines.length * 14.7
    ensure(height)
    const top = y
    page.drawText(sanitizePdfText(label), { x: MARGIN, y: top - 10.5, size: 10.5, font: bold, color: INK })
    for (const [i, line] of lines.entries()) {
      if (line) page.drawText(line, { x: valueX, y: top - 10.5 - i * 14.7, size: 10.5, font: regular, color: INK })
    }
    y = top - height - 4
  }

  const printedAt = new Date().toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })

  drawWrapped('Detail Pelamar', bold, 20, MARGIN, CONTENT_W)
  drawWrapped(`Dicetak pada ${printedAt}`, regular, 10, MARGIN, CONTENT_W, GRAY)
  gap(6)

  heading('Identitas')
  row('Nama pelamar', detail.applicant.name)
  row('Email', detail.applicant.email)
  row('Kode lamaran', detail.code)
  row('Lowongan', detail.vacancy.title)
  row('Status', applicationStatusLabel(detail.status))
  row('Dikirim', detail.submittedAt ? formatDateID(detail.submittedAt) : 'Masih draft')

  for (const section of detail.formSchema.sections) {
    heading(section.title)
    for (const field of section.fields) {
      row(field.label, resolveAnswer(field.key, field.type))
    }
  }

  heading('Berkas')
  if (detail.documents.length === 0) {
    drawWrapped('Belum ada berkas yang diunggah.', regular, 10.5, MARGIN, CONTENT_W)
  } else {
    for (const item of detail.documents) {
      drawWrapped(item.originalName, bold, 10.5, MARGIN, CONTENT_W)
      drawWrapped(
        `${item.documentTypeName} - ${DOC_STATUS_LABEL[item.status] ?? item.status} - OCR: ${OCR_STATUS_LABEL[item.ocrStatus] ?? item.ocrStatus} - ${formatDateID(item.createdAt)}`,
        regular,
        10,
        MARGIN,
        CONTENT_W,
        GRAY,
      )
      if (item.notes) drawWrapped(item.notes, regular, 10, MARGIN, CONTENT_W)
      gap(6)
    }
  }

  heading('Linimasa')
  if (detail.timeline.length === 0) {
    drawWrapped('Belum ada riwayat status.', regular, 10.5, MARGIN, CONTENT_W)
  } else {
    for (const item of detail.timeline) {
      drawWrapped(
        `${formatDateID(item.at)} - ${applicationStatusLabel(item.status)}`,
        bold,
        10.5,
        MARGIN,
        CONTENT_W,
      )
      drawWrapped(
        `${item.note ?? '—'} (${item.isPublic ? 'Publik' : 'Internal'})`,
        regular,
        10,
        MARGIN,
        CONTENT_W,
      )
      gap(6)
    }
  }

  if (detail.documents.length > 0) {
    heading('Lampiran berkas')
    for (const item of detail.documents) {
      newPage()
      drawWrapped(item.originalName, bold, 12, MARGIN, CONTENT_W)
      drawWrapped(
        `${item.documentTypeName} - ${DOC_STATUS_LABEL[item.status] ?? item.status} - OCR: ${OCR_STATUS_LABEL[item.ocrStatus] ?? item.ocrStatus}`,
        regular,
        10,
        MARGIN,
        CONTENT_W,
        GRAY,
      )
      gap(8)

      const fetched = await fetchDocumentBytes(item).catch(() => null)
      if (!fetched) {
        drawWrapped('Berkas tidak dapat dilampirkan.', regular, 10.5, MARGIN, CONTENT_W)
        continue
      }

      const bytes = new Uint8Array(fetched.bytes)
      const isPdf =
        fetched.mimeType === 'application/pdf' ||
        (bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46)

      if (isPdf) {
        try {
          const src = await PDFDocument.load(bytes, { ignoreEncryption: true })
          const copied = await doc.copyPages(src, src.getPageIndices())
          for (const srcPage of copied) {
            const fresh = doc.addPage([PAGE_W, PAGE_H])
            const embedded = await doc.embedPage(srcPage)
            const scale = Math.min(
              CONTENT_W / srcPage.getWidth(),
              (PAGE_H - MARGIN * 2) / srcPage.getHeight(),
            )
            const w = srcPage.getWidth() * scale
            const h = srcPage.getHeight() * scale
            fresh.drawPage(embedded, {
              x: MARGIN + (CONTENT_W - w) / 2,
              y: MARGIN + (PAGE_H - MARGIN * 2 - h) / 2,
              width: w,
              height: h,
            })
          }
        } catch {
          drawWrapped('Berkas PDF tidak dapat disematkan.', regular, 10.5, MARGIN, CONTENT_W)
        }
        continue
      }

      if (fetched.mimeType.startsWith('image/')) {
        try {
          const image = fetched.mimeType.includes('png')
            ? await doc.embedPng(bytes)
            : await doc.embedJpg(bytes)
          const availH = Math.max(80, y - MARGIN)
          const scale = Math.min(CONTENT_W / image.width, availH / image.height)
          const w = image.width * scale
          const h = image.height * scale
          page.drawImage(image, { x: MARGIN + (CONTENT_W - w) / 2, y: y - h, width: w, height: h })
          y = y - h - 4
        } catch {
          drawWrapped('Gambar tidak dapat disematkan.', regular, 10.5, MARGIN, CONTENT_W)
        }
        continue
      }

      drawWrapped('Format berkas ini tidak dapat disematkan dalam PDF.', regular, 10.5, MARGIN, CONTENT_W)
    }
  }

  const pages = doc.getPages()
  pages.forEach((p, i) => {
    p.drawText(sanitizePdfText(`Detail Pelamar ${detail.code} - Halaman ${i + 1} dari ${pages.length}`), {
      x: MARGIN,
      y: 24,
      size: 8,
      font: regular,
      color: GRAY,
    })
  })

  const saved = await doc.save()
  return new Blob([new Uint8Array(saved)], { type: 'application/pdf' })
}


