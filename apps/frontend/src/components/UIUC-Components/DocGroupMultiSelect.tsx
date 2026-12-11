'use client'

import * as React from 'react'
import {
  Combobox,
  ComboboxChip,
  ComboboxChipRemove,
  ComboboxChips,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxInputGroup,
  ComboboxItem,
  ComboboxList,
  ComboboxValue,
} from '@/components/shadcn/ui/combobox'

export interface DocGroupOption {
  value: string
  label: string
}

interface DocGroupMultiSelectProps {
  data: DocGroupOption[]
  value: string[]
  onChange: (value: string[]) => void
  placeholder?: string
  nothingFoundText?: string
  disabled?: boolean
  className?: string
  'aria-label'?: string
}

/**
 * A searchable, multi-select combobox for assigning existing document groups.
 * New groups are created from the New Group button in the Document Groups
 * table, so this never offers to create one.
 */
export function DocGroupMultiSelect({
  data,
  value,
  onChange,
  placeholder = 'Select Group',
  nothingFoundText = 'No matching groups. Create one with New Group in Document Groups.',
  disabled = false,
  className,
  'aria-label': ariaLabel,
}: DocGroupMultiSelectProps) {
  const selectedItems: DocGroupOption[] = value.map(
    (name) =>
      data.find((option) => option.value === name) ?? {
        value: name,
        label: name,
      },
  )

  return (
    <Combobox
      items={data}
      multiple
      autoHighlight
      isItemEqualToValue={(item, val) =>
        (item as DocGroupOption).value === (val as DocGroupOption).value
      }
      value={selectedItems}
      onValueChange={(next) => {
        onChange((next as DocGroupOption[]).map((item) => item.value))
      }}
      disabled={disabled}
    >
      <ComboboxInputGroup
        className={['doc-group-multiselect', className]
          .filter(Boolean)
          .join(' ')}
      >
        <ComboboxChips>
          <ComboboxValue>
            {(items: DocGroupOption[]) => (
              <>
                {items.map((item) => (
                  <ComboboxChip key={item.value} aria-label={item.label}>
                    {item.label}
                    <ComboboxChipRemove aria-label={`Remove ${item.label}`} />
                  </ComboboxChip>
                ))}
                <ComboboxInput
                  aria-label={ariaLabel}
                  placeholder={items.length > 0 ? '' : placeholder}
                />
              </>
            )}
          </ComboboxValue>
        </ComboboxChips>
      </ComboboxInputGroup>
      <ComboboxContent>
        <ComboboxEmpty>{nothingFoundText}</ComboboxEmpty>
        <ComboboxList>
          {(item: DocGroupOption) => (
            <ComboboxItem key={item.value} value={item}>
              {item.label}
            </ComboboxItem>
          )}
        </ComboboxList>
      </ComboboxContent>
    </Combobox>
  )
}
