import { describe, expect, it } from 'vitest'
import { toThinkingTextResponse } from '../aiStream'

function resultOf(parts: unknown[]) {
  return {
    stream: (async function* () {
      for (const part of parts) yield part
    })(),
  } as unknown as Parameters<typeof toThinkingTextResponse>[0]
}

describe('toThinkingTextResponse', () => {
  it('closes the think block when the stream ends inside reasoning', async () => {
    const response = toThinkingTextResponse(
      resultOf([
        { type: 'reasoning-delta', text: 'Thinking' },
        { type: 'reasoning-delta', text: ' more' },
      ]),
      { reasoningSeparator: '\n\n' },
    )
    await expect(response.text()).resolves.toBe(
      '<think>Thinking more</think>\n\n',
    )
  })

  it('writes reasoning then text', async () => {
    const response = toThinkingTextResponse(
      resultOf([
        { type: 'reasoning-delta', text: 'Hmm' },
        { type: 'reasoning-end' },
        { type: 'text-delta', text: ' Hi' },
      ]),
      { trimStart: true },
    )
    await expect(response.text()).resolves.toBe('<think>Hmm</think>\nHi')
  })

  it('fails the reply when the stream has an error part', async () => {
    const response = toThinkingTextResponse(
      resultOf([{ type: 'error', error: new Error('boom') }]),
    )
    await expect(response.text()).rejects.toThrow('boom')
  })

  it('stops reading the stream when the reader goes away', async () => {
    let stopped = false
    const result = {
      stream: (async function* () {
        try {
          yield { type: 'text-delta', text: 'a' }
          yield { type: 'text-delta', text: 'b' }
        } finally {
          stopped = true
        }
      })(),
    } as unknown as Parameters<typeof toThinkingTextResponse>[0]
    const reader = toThinkingTextResponse(result).body!.getReader()
    await reader.read()
    await reader.cancel()
    expect(stopped).toBe(true)
  })
})
