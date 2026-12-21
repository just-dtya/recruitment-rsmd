import { PDFDocument } from 'pdf-lib'
import { describe, expect, it } from 'vitest'
import { buildParticipantCardPdf, isParticipantCardReady } from './participant-card'
import type { AdminApplicationDetail } from '@/types/recruitment'

const detail = {
  id: 7,
  code: 'APP-2026-TESTXX',
  participantNo: '11133001',
  status: 'SUBMITTED',
  submittedAt: '2026-12-01T00:00:00.000Z',
  applicant: { id: 1, name: 'Budi Santoso', email: 'budi@example.com' },
  vacancy: {
    title: 'Perawat Pelaksana',
    formationCode: 'RSUD-101-S1-001',
    educationLevel: { id: 6, code: 'S1', name: 'Sarjana' },
    position: 'Perawat',
    workUnit: 'Instalasi Rawat Inap',
  },
  documents: [],
} as unknown as AdminApplicationDetail

describe('isParticipantCardReady', () => {
  it('baru siap setelah lolos verifikasi berkas (ADMINISTRATION)', () => {
    expect(isParticipantCardReady('DRAFT')).toBe(false)
    expect(isParticipantCardReady('SUBMITTED')).toBe(false)
    expect(isParticipantCardReady('ADMINISTRATION')).toBe(false)
    expect(isParticipantCardReady('HR_REVIEW')).toBe(true)
    expect(isParticipantCardReady('INTERVIEW')).toBe(true)
    expect(isParticipantCardReady('ACCEPTED')).toBe(true)
  })
})

describe('buildParticipantCardPdf', () => {
  it('menghasilkan satu halaman kartu A5 lanskap yang valid', async () => {
    const blob = await buildParticipantCardPdf({ detail })
    const bytes = new Uint8Array(await blob.arrayBuffer())
    expect(new TextDecoder().decode(bytes.slice(0, 4))).toBe('%PDF')

    const loaded = await PDFDocument.load(bytes)
    expect(loaded.getPageCount()).toBe(1)
    const { width, height } = loaded.getPage(0).getSize()
    expect(width).toBeGreaterThan(height)
  })
})
