import React from 'react'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'

import { type SnippetOptions } from '../buildApiSnippet'
import { ExampleCall } from '../ExampleCall'

const options: SnippetOptions = {
  model: 'gpt-a',
  systemPrompt: 's',
  userQuery: 'q',
  temperature: 0.1,
  retrievalOnly: false,
  stream: true,
  courseName: 'c',
  topN: 100,
  baseUrl: 'https://x.test',
}

describe('ExampleCall', () => {
  it('offers cURL, Python and Node.js and switches syntax', async () => {
    render(<ExampleCall options={options} />)
    for (const name of ['cURL', 'Python', 'Node.js']) {
      expect(screen.getByRole('tab', { name })).toBeTruthy()
    }
    expect(screen.getByLabelText('Code snippet').textContent).toContain('curl')
    await userEvent.click(screen.getByRole('tab', { name: 'Python' }))
    expect(screen.getByLabelText('Code snippet').textContent).toContain(
      'import requests',
    )
  })

  it('has Copy to clipboard and no download button', () => {
    render(<ExampleCall options={options} />)
    expect(
      screen.getByRole('button', { name: /copy to clipboard/i }),
    ).toBeTruthy()
    expect(screen.queryByRole('button', { name: /download/i })).toBeNull()
  })

  it('disables Copy until a model is picked', () => {
    const { rerender } = render(
      <ExampleCall options={{ ...options, model: '' }} />,
    )
    const copy = () =>
      screen.getByRole('button', {
        name: /copy to clipboard/i,
      }) as HTMLButtonElement
    expect(copy().disabled).toBe(true)
    expect(screen.getByLabelText('Code snippet').textContent).toContain(
      'SELECT-A-MODEL',
    )
    rerender(<ExampleCall options={options} />)
    expect(copy().disabled).toBe(false)
  })

  it('disables Copy while the chunk count is invalid', () => {
    render(<ExampleCall options={options} copyDisabled />)
    expect(
      (
        screen.getByRole('button', {
          name: /copy to clipboard/i,
        }) as HTMLButtonElement
      ).disabled,
    ).toBe(true)
  })

  it('reminds the reader to replace the key placeholder', () => {
    render(<ExampleCall options={options} />)
    expect(screen.getByText(/replace YOUR-API-KEY/i)).toBeTruthy()
  })
})
