import React from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import { showToast } from '~/utils/toastUtils'
import { type AllLLMProviders } from '~/utils/modelProviders/LLMProvider'
import { InstructionModulesSection } from '../InstructionModulesSection'
import { OtherBehaviorSection } from '../OtherBehaviorSection'
import { PromptingAndBehaviorContent } from '../PromptingAndBehaviorContent'
import { SystemPromptSection } from '../SystemPromptSection'
import { type PromptSettings, CORE_PROMPT } from '../promptModules'
import { type PromptingSettings } from '../usePromptingSettings'

vi.mock('~/utils/toastUtils', () => ({ showToast: vi.fn() }))
vi.mock('~/pages/api/conversation', () => ({
  persistMessageServer: vi.fn(),
}))

class ResizeObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}
globalThis.ResizeObserver ??= ResizeObserverStub as never

const providers = {
  OpenAI: {
    provider: 'OpenAI',
    enabled: true,
    apiKey: 'k',
    models: [{ id: 'gpt-a', name: 'GPT A', enabled: true, default: true }],
  },
} as unknown as AllLLMProviders

function makeSettings(
  over: Partial<PromptSettings> = {},
  extra: Partial<PromptingSettings> = {},
): PromptingSettings {
  return {
    isLoading: false,
    isError: false,
    metadata: undefined,
    settings: {
      guidedLearning: false,
      documentsOnly: false,
      disableCitations: false,
      systemPromptOnly: false,
      agentMode: false,
      ...over,
    },
    customInstructions: '',
    setDraft: vi.fn(),
    smartDocumentSearch: true,
    llmProviders: providers,
    providersLoading: false,
    setGuidedLearning: vi.fn(async () => true),
    setDocumentsOnly: vi.fn(async () => true),
    setDisableCitations: vi.fn(async () => true),
    setBypass: vi.fn(async () => true),
    setSmartDocumentSearch: vi.fn(async () => true),
    setAgentMode: vi.fn(async () => true),
    saveCustomInstructions: vi.fn(async () => true),
    resetAll: vi.fn(async () => true),
    ...extra,
  } as PromptingSettings
}

afterEach(() => {
  vi.restoreAllMocks()
  vi.clearAllMocks()
})

describe('PromptingAndBehaviorContent', () => {
  const renderContent = (s = makeSettings()) =>
    render(<PromptingAndBehaviorContent courseName="CS101" settings={s} />)

  it('renders all sections and the read-only preview with split view on', () => {
    renderContent()
    for (const name of [
      'System Prompt',
      'Instruction Modules',
      'Other Behavior Settings',
    ])
      expect(screen.getByRole('heading', { name })).toBeInTheDocument()
    const preview = screen.getByTestId('final-prompt-body')
    expect(within(preview).queryAllByRole('textbox')).toHaveLength(0)
    expect(preview).toHaveTextContent('CORE ASSISTANT BEHAVIOR')
    expect(preview).toHaveTextContent('Added by Illinois Chat')
    expect(screen.getByRole('switch', { name: 'Split view' })).toBeChecked()
  })

  it('puts the New badge on the Other Behavior Settings heading and switches left of labels', () => {
    renderContent()
    const heading = screen.getByRole('heading', {
      name: 'Other Behavior Settings',
    })
    expect(heading.parentElement).toHaveTextContent('New')
    const sw = screen.getByRole('switch', { name: 'Smart Document Search' })
    const label = screen.getByText('Smart Document Search')
    expect(
      sw.compareDocumentPosition(label) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy()
    expect(
      screen.getByRole('button', { name: 'Clear' }).querySelector('svg'),
    ).not.toBeNull()
  })

  it('hides the preview when split view is turned off', async () => {
    renderContent()
    await userEvent.click(screen.getByRole('switch', { name: 'Split view' }))
    expect(screen.queryByTestId('final-prompt-body')).not.toBeInTheDocument()
    expect(
      screen.getByRole('heading', { name: 'System Prompt' }),
    ).toBeInTheDocument()
  })

  it('changes the preview when a switch flips, and its labels toggle changes the format', async () => {
    const { rerender } = renderContent()
    expect(screen.getByTestId('final-prompt-body')).not.toHaveTextContent(
      'GUIDED LEARNING',
    )
    rerender(
      <PromptingAndBehaviorContent
        courseName="CS101"
        settings={makeSettings({ guidedLearning: true })}
      />,
    )
    expect(screen.getByTestId('final-prompt-body')).toHaveTextContent(
      'GUIDED LEARNING — ON',
    )
    await userEvent.click(
      screen.getByRole('switch', { name: 'Show sections and labels' }),
    )
    expect(screen.getByTestId('final-prompt-body')).not.toHaveTextContent(
      'GUIDED LEARNING',
    )
    expect(screen.getByTestId('final-prompt-body')).toHaveTextContent(
      CORE_PROMPT.slice(0, 30),
    )
  })

  it('shows unsaved custom text in the preview before saving', () => {
    function Harness() {
      const [text, setText] = React.useState('')
      return (
        <PromptingAndBehaviorContent
          courseName="CS101"
          settings={makeSettings(
            {},
            { customInstructions: text, setDraft: (t) => setText(t ?? '') },
          )}
        />
      )
    }
    render(<Harness />)
    fireEvent.change(screen.getByLabelText('Custom instructions'), {
      target: { value: 'Be kind' },
    })
    expect(screen.getByTestId('final-prompt-body')).toHaveTextContent('Be kind')
  })

  it('shows an error when settings fail to load', () => {
    renderContent(makeSettings({}, { isError: true }))
    expect(screen.getByText(/couldn.t load this project/i)).toBeInTheDocument()
  })
})

describe('InstructionModulesSection', () => {
  const renderModules = (s: PromptingSettings) =>
    render(<InstructionModulesSection settings={s} onHighlight={vi.fn()} />)

  it('has no switch for Citation Handling, with its radios open', async () => {
    const s = makeSettings()
    renderModules(s)
    const names = screen
      .getAllByRole('switch')
      .map((el) => el.getAttribute('aria-labelledby'))
    expect(names).toHaveLength(2)
    expect(
      screen.queryByRole('switch', { name: /Citation/ }),
    ).not.toBeInTheDocument()
    expect(
      screen.getByRole('heading', { name: 'Citation Handling' }),
    ).toBeInTheDocument()
    await userEvent.click(
      screen.getByRole('radio', { name: /Never cite sources/ }),
    )
    expect(s.setDisableCitations).toHaveBeenCalledWith(true)
  })

  it('greys out Guided Learning and Core under Bypass, but keeps the citation radios usable', async () => {
    const s = makeSettings({ systemPromptOnly: true })
    renderModules(s)
    expect(screen.getByTestId('guided-row')).toHaveAttribute(
      'aria-disabled',
      'true',
    )
    expect(
      screen.getByRole('switch', { name: 'Guided Learning' }),
    ).toHaveAttribute('aria-disabled', 'true')
    expect(screen.getByTestId('core-row')).toHaveTextContent('Off')
    expect(screen.getByTestId('core-row').querySelector('svg')).toBeNull()
    expect(
      screen.getByRole('radio', { name: /Never cite sources/ }),
    ).not.toBeDisabled()
    await userEvent.click(
      screen.getByRole('radio', { name: /Never cite sources/ }),
    )
    expect(s.setDisableCitations).toHaveBeenCalledWith(true)
    await userEvent.click(screen.getByRole('switch', { name: /Bypass/ }))
    expect(s.setBypass).toHaveBeenCalledWith(false)
  })

  it('says the citation and Agent Mode instructions are still sent under Bypass', () => {
    renderModules(makeSettings())
    expect(
      screen.getByText(/plus the citation instructions/),
    ).toBeInTheDocument()
  })

  it('highlights the matching preview section on hover', async () => {
    const onHighlight = vi.fn()
    render(
      <InstructionModulesSection
        settings={makeSettings()}
        onHighlight={onHighlight}
      />,
    )
    await userEvent.hover(screen.getByTestId('core-row'))
    expect(onHighlight).toHaveBeenLastCalledWith('core')
    await userEvent.unhover(screen.getByTestId('core-row'))
    expect(onHighlight).toHaveBeenLastCalledWith(null)
  })
})

describe('FinalPromptPreview highlight', () => {
  it('highlights the preview section of the hovered module row', async () => {
    render(
      <PromptingAndBehaviorContent
        courseName="CS101"
        settings={makeSettings()}
      />,
    )
    const section = document.querySelector('[data-section="core"]')!
    expect(section).not.toHaveAttribute('data-highlighted')
    await userEvent.hover(screen.getByTestId('core-row'))
    expect(section).toHaveAttribute('data-highlighted')
    await userEvent.unhover(screen.getByTestId('core-row'))
    expect(section).not.toHaveAttribute('data-highlighted')
  })
})

describe('FinalPromptPreview scrolling', () => {
  const content = (
    over: Partial<PromptSettings> = {},
    extra: Partial<PromptingSettings> = {},
  ) => (
    <PromptingAndBehaviorContent
      courseName="CS101"
      settings={makeSettings(over, extra)}
    />
  )
  // jsdom has no layout: put the given section 500px below the box's top.
  const placeSection = (id: string) =>
    vi
      .spyOn(Element.prototype, 'getBoundingClientRect')
      .mockImplementation(function (this: Element) {
        const y = this.getAttribute('data-section') === id ? 500 : 0
        return new DOMRect(0, y, 100, 100)
      })
  const body = () => screen.getByTestId('final-prompt-body')

  it('scrolls to the section a switch adds, and to the citation block when it changes', () => {
    const { rerender } = render(content())
    placeSection('guided-learning')
    rerender(content({ guidedLearning: true }))
    expect(body().scrollTop).toBe(488)
    body().scrollTop = 0
    placeSection('citations')
    rerender(content({ guidedLearning: true, disableCitations: true }))
    expect(body().scrollTop).toBe(488)
  })

  it('stays put when a module is turned off', () => {
    const { rerender } = render(content({ guidedLearning: true }))
    placeSection('documents-retrieved')
    rerender(content())
    expect(body().scrollTop).toBe(0)
  })

  it('does not scroll when the settings finish loading', () => {
    const { rerender } = render(content({}, { isLoading: true }))
    placeSection('guided-learning')
    rerender(content({ guidedLearning: true }))
    expect(body().scrollTop).toBe(0)
  })
})

describe('OtherBehaviorSection', () => {
  it('asks for confirmation before resetting', async () => {
    const s = makeSettings()
    render(<OtherBehaviorSection settings={s} onHighlight={vi.fn()} />)
    await userEvent.click(
      screen.getByRole('button', { name: 'Reset Prompting Settings' }),
    )
    expect(s.resetAll).not.toHaveBeenCalled()
    await userEvent.click(screen.getByRole('button', { name: 'Reset' }))
    expect(s.resetAll).toHaveBeenCalledTimes(1)
  })

  it('greys out Document-Based References Only under Bypass', () => {
    render(
      <OtherBehaviorSection
        settings={makeSettings({ systemPromptOnly: true })}
        onHighlight={vi.fn()}
      />,
    )
    expect(
      screen.getByRole('switch', { name: 'Document-Based References Only' }),
    ).toHaveAttribute('aria-disabled', 'true')
  })

  it('sends the inverted Smart Document Search value', async () => {
    const s = makeSettings()
    render(<OtherBehaviorSection settings={s} onHighlight={vi.fn()} />)
    await userEvent.click(
      screen.getByRole('switch', { name: 'Smart Document Search' }),
    )
    expect(s.setSmartDocumentSearch).toHaveBeenCalledWith(false)
  })
})

describe('SystemPromptSection', () => {
  const setup = (s = makeSettings(), value = 'Old text') => {
    const onChange = vi.fn()
    const onSave = vi.fn()
    render(
      <SystemPromptSection
        courseName="CS101"
        settings={s}
        value={value}
        onChange={onChange}
        onSave={onSave}
      />,
    )
    return { onChange, onSave }
  }
  const stream = (text: string) =>
    new Response(
      new ReadableStream({
        start(c) {
          c.enqueue(new TextEncoder().encode(text))
          c.close()
        },
      }),
    )

  it('disables Optimize until providers load', () => {
    setup(makeSettings({}, { providersLoading: true, llmProviders: undefined }))
    expect(
      screen.getByRole('button', { name: 'Optimize Custom Prompt' }),
    ).toBeDisabled()
  })

  it('disables Optimize when the box is empty', () => {
    setup(makeSettings(), '  ')
    expect(
      screen.getByRole('button', { name: 'Optimize Custom Prompt' }),
    ).toBeDisabled()
  })

  it('shows an error toast and sends nothing when the provider has no key', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch')
    const noKey = {
      OpenAI: { ...providers.OpenAI, apiKey: '' },
    } as unknown as AllLLMProviders
    setup(makeSettings({}, { llmProviders: noKey }))
    await userEvent.click(
      screen.getByRole('button', { name: 'Optimize Custom Prompt' }),
    )
    expect(showToast).toHaveBeenCalledWith(
      expect.objectContaining({
        title: 'OpenAI API Key Required',
        type: 'error',
      }),
    )
    expect(fetchSpy).not.toHaveBeenCalled()
  })

  it('opens the result; Accept fills and saves it', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(stream('Better text'))
    const { onChange, onSave } = setup()
    await userEvent.click(
      screen.getByRole('button', { name: 'Optimize Custom Prompt' }),
    )
    const dialog = await screen.findByRole('dialog')
    expect(dialog).toHaveTextContent('Better text')
    await userEvent.click(
      within(dialog).getByRole('button', { name: 'Accept' }),
    )
    expect(onChange).toHaveBeenCalledWith('Better text')
    expect(onSave).toHaveBeenCalledWith('Better text')
  })

  it('Discard saves nothing', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(stream('Better text'))
    const { onChange, onSave } = setup()
    await userEvent.click(
      screen.getByRole('button', { name: 'Optimize Custom Prompt' }),
    )
    const dialog = await screen.findByRole('dialog')
    await userEvent.click(
      within(dialog).getByRole('button', { name: 'Discard' }),
    )
    await waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
    )
    expect(onChange).not.toHaveBeenCalled()
    expect(onSave).not.toHaveBeenCalled()
  })

  it('shows an error toast and re-enables the button when the request fails', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ error: 'boom' }), { status: 500 }),
    )
    setup()
    await userEvent.click(
      screen.getByRole('button', { name: 'Optimize Custom Prompt' }),
    )
    await waitFor(() =>
      expect(showToast).toHaveBeenCalledWith(
        expect.objectContaining({ message: 'boom', type: 'error' }),
      ),
    )
    expect(
      screen.getByRole('button', { name: 'Optimize Custom Prompt' }),
    ).toBeEnabled()
  })

  it('saves with Update Custom Prompt and clears with Clear', async () => {
    const { onChange, onSave } = setup()
    await userEvent.click(
      screen.getByRole('button', { name: 'Update Custom Prompt' }),
    )
    expect(onSave).toHaveBeenCalledWith('Old text')
    await userEvent.click(screen.getByRole('button', { name: 'Clear' }))
    expect(onChange).toHaveBeenCalledWith('')
  })
})
