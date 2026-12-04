import type { CourseDocument, DocumentGroup } from '~/types/courseMaterials'

const names = [
  'Lecture 01 - Welcome.pdf',
  'Lecture 02 - Variables.pdf',
  'Lecture 03 - Control Flow.pdf',
  'Lecture 07 - Recursion.pdf',
  'Syllabus Fall 2026.pdf',
  'MP1 Instructions.docx',
  'MP2 Instructions.docx',
  'Office hours.md',
]

/** Documents shown in the project dashboard table. */
export function makeDocuments(
  courseName: string,
  count: number,
): CourseDocument[] {
  return Array.from({ length: count }, (_, i) => ({
    id: String(i + 1),
    course_name: courseName,
    readable_filename: names[i % names.length]!.replace(
      '.',
      i >= names.length ? ` (${i}).` : '.',
    ),
    url: i % 5 === 4 ? `https://cs101.illinois.edu/page-${i}` : '',
    s3_path: `courses/${courseName}/doc-${i}.pdf`,
    created_at: new Date(Date.UTC(2026, 10, 30) - i * 36e5 * 7).toISOString(),
    base_url: i % 5 === 4 ? 'https://cs101.illinois.edu' : '',
    doc_groups: i % 3 === 0 ? ['Lectures'] : i % 3 === 1 ? ['Assignments'] : [],
    error: '',
  }))
}

export function makeFailedDocuments(courseName: string): CourseDocument[] {
  return [
    {
      id: 'f1',
      course_name: courseName,
      readable_filename: 'scanned-handout.pdf',
      url: '',
      s3_path: `courses/${courseName}/scanned-handout.pdf`,
      created_at: '2026-11-29T12:00:00Z',
      base_url: '',
      doc_groups: [],
      error: 'No text could be extracted from this PDF.',
    },
  ]
}

export function makeDocumentGroups(courseName: string): DocumentGroup[] {
  return [
    {
      id: 1,
      name: 'Lectures',
      enabled: true,
      course_name: courseName,
      doc_count: 14,
    },
    {
      id: 2,
      name: 'Assignments',
      enabled: true,
      course_name: courseName,
      doc_count: 14,
    },
    {
      id: 3,
      name: 'Old exams',
      enabled: false,
      course_name: courseName,
      doc_count: 6,
    },
  ]
}
