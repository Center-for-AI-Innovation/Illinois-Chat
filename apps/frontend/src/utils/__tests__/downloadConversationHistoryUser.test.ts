import { afterEach, describe, expect, it, vi } from 'vitest'
import { downloadConversationHistoryUser } from '../downloadConversationHistoryUser'

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  })

const run = () => downloadConversationHistoryUser('a@b.edu', 'CS 101 project')

afterEach(() => vi.restoreAllMocks())

describe('downloadConversationHistoryUser', () => {
  it('needs an email and a project name', async () => {
    await expect(downloadConversationHistoryUser('', 'CS101')).resolves.toEqual(
      { message: 'Missing email or project name.' },
    )
  })

  it('asks for the project history by name', async () => {
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(json({}))
    await run()
    expect(fetchSpy.mock.calls[0]![0]).toBe(
      '/api/UIUC-api/downloadConvoHistoryUser?projectName=CS%20101%20project',
    )
  })

  it('reports the server error, or the status when the body is not JSON', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      json({ error: 'nope' }, 500),
    )
    await expect(run()).resolves.toEqual({ message: 'Error: nope' })

    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(json({}, 502))
    await expect(run()).resolves.toEqual({
      message: 'Error: Server error (502)',
    })

    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response('<html>', { status: 503, statusText: 'Unavailable' }),
    )
    await expect(run()).resolves.toEqual({ message: 'Error: Unavailable' })
  })

  it('handles each JSON answer', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      json({ response: 'Download from S3' }),
    )
    await expect(run()).resolves.toEqual({
      message:
        "We are gathering your large conversation history, you'll receive an email with a download link shortly.",
    })

    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(json({ error: 'bad' }))
    await expect(run()).resolves.toEqual({ message: 'Error: bad' })

    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(json({}))
    await expect(run()).resolves.toEqual({
      message: 'Your conversation history is ready for download.',
    })
  })

  it('downloads a zip under a short safe file name', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response('zip-bytes', {
        headers: { 'content-type': 'application/zip' },
      }),
    )
    const createObjectURL = vi.fn(() => 'blob:x')
    const revokeObjectURL = vi.fn()
    Object.assign(window.URL, { createObjectURL, revokeObjectURL })
    const click = vi
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(() => {})

    await expect(run()).resolves.toEqual({
      message: 'Downloading now, check your downloads.',
    })
    const link = click.mock.contexts[0] as HTMLAnchorElement
    expect(link.getAttribute('download')).toBe('CS_101_pro-convos.zip')
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:x')
  })

  it('reports an empty zip and an unknown format', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(null, {
        headers: { 'content-type': 'application/zip' },
      }),
    )
    await expect(run()).resolves.toEqual({
      message: 'Error: Received empty file.',
    })

    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response('text', { headers: { 'content-type': 'text/plain' } }),
    )
    await expect(run()).resolves.toEqual({
      message: 'Unexpected response format from server.',
    })
  })

  it('tells a network failure from other failures', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValueOnce(
      new TypeError('Failed to fetch'),
    )
    await expect(run()).resolves.toEqual({
      message: 'Network error. Please check your connection and try again.',
    })

    vi.spyOn(globalThis, 'fetch').mockRejectedValueOnce(new Error('boom'))
    await expect(run()).resolves.toEqual({
      message: 'Error exporting documents. Please try again.',
    })
  })
})
