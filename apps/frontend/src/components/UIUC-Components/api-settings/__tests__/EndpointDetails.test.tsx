import React from 'react'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { EndpointDetails } from '../EndpointDetails'

describe('EndpointDetails', () => {
  let writeText: ReturnType<typeof vi.fn>
  beforeEach(() => {
    writeText = vi.fn().mockResolvedValue(undefined)
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText },
      configurable: true,
    })
  })

  it('shows the endpoint with its method and copies the bare URL', async () => {
    render(<EndpointDetails courseName="my-bot" baseUrl="https://x.test" />)
    expect(
      screen.getByText('POST https://x.test/api/chat-api/chat'),
    ).toBeTruthy()
    await userEvent.click(screen.getByRole('button', { name: 'Copy endpoint' }))
    expect(writeText).toHaveBeenCalledWith('https://x.test/api/chat-api/chat')
  })

  it('shows and copies the chatbot ID', async () => {
    render(<EndpointDetails courseName="my-bot" baseUrl="https://x.test" />)
    expect(screen.getByText('Chatbot ID (course_name)')).toBeTruthy()
    expect(screen.getByText('my-bot')).toBeTruthy()
    await userEvent.click(
      screen.getByRole('button', { name: 'Copy chatbot ID' }),
    )
    expect(writeText).toHaveBeenCalledWith('my-bot')
  })
})
