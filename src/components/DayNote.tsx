import { useEffect, useRef, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { NotebookPen } from 'lucide-react'
import { db, saveDayLog } from '../lib/db'

interface DayNoteProps {
  date: string
}

export default function DayNote({ date }: DayNoteProps) {
  return <DayNoteLoader key={date} date={date} />
}

function DayNoteLoader({ date }: DayNoteProps) {
  const log = useLiveQuery(async () => (await db.dayLogs.get(date)) ?? null, [date])
  if (log === undefined) return null
  return <DayNoteEditor key={date} date={date} initialNote={log?.note ?? ''} />
}

function DayNoteEditor({ date, initialNote }: DayNoteProps & { initialNote: string }) {
  const [note, setNote] = useState(initialNote)
  const [saved, setSaved] = useState(false)
  const timer = useRef<number | null>(null)
  const statusTimer = useRef<number | null>(null)
  const pending = useRef<string | null>(null)

  useEffect(() => () => {
    if (timer.current !== null) window.clearTimeout(timer.current)
    if (statusTimer.current !== null) window.clearTimeout(statusTimer.current)
    if (pending.current !== null) void saveDayLog(date, pending.current)
  }, [date])

  const save = async () => {
    if (timer.current !== null) window.clearTimeout(timer.current)
    const value = pending.current
    if (value === null) return
    pending.current = null
    await saveDayLog(date, value)
    setSaved(true)
    if (statusTimer.current !== null) window.clearTimeout(statusTimer.current)
    statusTimer.current = window.setTimeout(() => setSaved(false), 1600)
  }

  return (
    <section className="day-note">
      <div className="day-note-head">
        <span className="day-note-icon">
          <NotebookPen size={17} />
        </span>
        <div>
          <span className="eyebrow">Заметка дня</span>
          <h2>Как прошёл день?</h2>
        </div>
        <span className={`day-note-status ${saved ? 'is-saved' : ''}`}>{saved ? 'Сохранено' : ''}</span>
      </div>
      <textarea
        value={note}
        maxLength={1200}
        placeholder="Голод, самочувствие, что хочется изменить завтра…"
        onChange={(event) => {
          pending.current = event.target.value
          setNote(event.target.value)
          setSaved(false)
          if (timer.current) window.clearTimeout(timer.current)
          timer.current = window.setTimeout(() => void save(), 800)
        }}
        onBlur={() => void save()}
      />
      <span className="day-note-count">{note.length}/1200</span>
    </section>
  )
}
