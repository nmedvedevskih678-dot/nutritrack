import { useEffect, useState } from 'react'

interface NumberFieldProps {
  value: number
  onChange: (value: number) => void
  min?: number
  max?: number
  step?: number
  ariaLabel?: string
}

export default function NumberField({ value, onChange, min = 0, max = 9999, step = 1, ariaLabel }: NumberFieldProps) {
  const [text, setText] = useState(String(value))
  const [focused, setFocused] = useState(false)

  useEffect(() => {
    if (!focused) setText(String(value))
  }, [value, focused])

  const clamp = (n: number) => Math.min(max, Math.max(min, n))

  return (
    <input
      type="number"
      inputMode="decimal"
      min={min}
      max={max}
      step={step}
      value={text}
      aria-label={ariaLabel}
      onFocus={() => setFocused(true)}
      onChange={(event) => {
        const raw = event.target.value
        setText(raw)
        const next = event.target.valueAsNumber
        if (Number.isFinite(next)) onChange(clamp(next))
      }}
      onBlur={() => {
        const next = Number(text)
        if (text.trim() === '' || !Number.isFinite(next)) {
          setText(String(value))
        } else {
          const clamped = clamp(next)
          setText(String(clamped))
          onChange(clamped)
        }
        setFocused(false)
      }}
    />
  )
}
