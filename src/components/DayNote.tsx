import { useEffect, useRef, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { NotebookPen } from 'lucide-react'
import { db, saveDayLog } from '../lib/db'

interface DayNoteProps {
  date: string
}

export default function DayNote({ date }: DayNoteProps) {
  const log = useLiveQuery(() => db.dayLogs.get(date), [date])
  const [note, setNote] = useState('')
  const [saved, setSaved] = useState(false)
  const timer = useRef<number | null>(null)

  useEffect(() => {
    setNote(log?.note ?? '')
    setSaved(false)
  }, [date, log?.note, log?.updatedAt])

  useEffect(() => {
    return () => {
      if (timer.current) window.clearTimeout(timer.current)
    }
  }, [])

  const save = async (value: string) => {
    await saveDayLog(date, value)
    setSaved(true)
    window.setTimeout(() => setSaved(false), 1600)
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
          setNote(event.target.value)
          setSaved(false)
          if (timer.current) window.clearTimeout(timer.current)
          timer.current = window.setTimeout(() => void save(event.target.value), 800)
        }}
        onBlur={() => void save(note)}
      />
      <span className="day-note-count">{note.length}/1200</span>
    </section>
  )
}
