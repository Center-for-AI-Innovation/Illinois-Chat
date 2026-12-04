/**
 * What the workspace chat (/api/chat/workspace) streams back in design mode:
 * a document search, a short reasoning summary, then an answer that cites
 * both sources. `<cite>n</cite>` points at the source with that `n`.
 */
export const WORKSPACE_SOURCES = [
  {
    n: 1,
    title: 'Lecture 07 - Recursion.pdf',
    text: 'Recursion is a technique in which a function calls itself to solve a smaller instance of the same problem.',
    page: '4',
    url: 'https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf',
  },
  {
    n: 2,
    title: 'Syllabus - Fall 2026.pdf',
    text: 'The midterm covers recursion, lists and dictionaries.',
    page: '2',
    url: 'https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf',
  },
]

export const WORKSPACE_REASONING =
  'The lecture notes define recursion and the syllabus lists it on the midterm, so I can answer from both.'

export const WORKSPACE_REPLY = `**Recursion** is when a function calls itself to solve a smaller version of the same problem <cite>1</cite>. Every recursive function needs:

1. A **base case** that stops the recursion
2. A **recursive case** that moves toward the base case

\`\`\`python
def factorial(n):
    if n <= 1:          # base case
        return 1
    return n * factorial(n - 1)  # recursive case
\`\`\`

The midterm covers recursion, lists and dictionaries <cite>2</cite>.`

/** The message the real route sends when the model fails mid-stream. */
export const WORKSPACE_STREAM_ERROR =
  'The model could not complete this response. Please retry or choose another model.'
