import { useId, useState } from 'react'
import { readBars } from '../setlist'

export function BarLength({ bars, save, input }: { bars: number | 'hold'; save: (bars: number) => void; input?: { text: string | null; change(text: string | null): void } }) {
  const [local, setLocal] = useState<string | null>(null)
  const draft = input ? input.text : local
  const setDraft = input?.change ?? setLocal
  const error = useId()
  const value = draft === null ? null : readBars(draft)
  const invalid = draft !== null && value === null
  return (
    <form className="exact-bars" onSubmit={(e) => {
      e.preventDefault()
      if (value === null) return
      save(value)
      setDraft(null)
    }}>
      <label>Свои такты
        <input type="text" inputMode="numeric" autoComplete="off" spellCheck={false} data-control="exact-bars"
          value={draft ?? (bars === 'hold' ? '' : String(bars))} placeholder="186"
          aria-invalid={invalid || undefined} aria-describedby={invalid ? error : undefined}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.code !== 'Escape' || draft === null) return
            e.preventDefault()
            setDraft(null)
          }} />
      </label>
      <button type="submit" disabled={value === null}>Применить</button>
      {input && draft !== null && <button type="button" onClick={() => setDraft(null)}>Отмена</button>}
      {invalid && <span className="err" id={error} role="alert">Введите целое положительное число тактов допустимого размера.</span>}
    </form>
  )
}
