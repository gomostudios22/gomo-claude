import { useMemo, useState } from 'react'
import { Trash2 } from 'lucide-react'
import { remove, save, useDB, useStore } from '../../data/store'
import { Button, Card, IconButton, TextArea, toast } from '../../components/ui'
import { ask } from '../../components/Confirm'
import { fmtDate, uid } from '../../lib/format'
import type { Athlete } from '../../lib/types'

export default function Notes({ athlete: a }: { athlete: Athlete }) {
  const db = useDB()
  const owner = useStore((s) => s.backend!.userId)
  const [text, setText] = useState('')
  const notes = useMemo(() => db.notes.filter((n) => n.athlete_id === a.id).sort((x, y) => y.created_at.localeCompare(x.created_at)), [db, a.id])
  async function add(e: React.FormEvent) {
    e.preventDefault()
    if (!text.trim()) return
    try {
      await save('notes', { id: uid(), owner_id: owner, athlete_id: a.id, body: text.trim(), created_at: new Date().toISOString() })
      setText('')
      toast.ok('Nota guardada')
    } catch (err) { toast.error((err as Error).message) }
  }
  return (
    <div className="space-y-4">
      <form onSubmit={add} className="space-y-2">
        <TextArea label="Nueva nota" value={text} onChange={(e) => setText(e.target.value)} placeholder="Adherencia, sensaciones, cambios en el plan…" />
        <Button type="submit" disabled={!text.trim()}>Guardar nota</Button>
      </form>
      {notes.length === 0 ? (
        <p className="text-ink-2">Aún no hay notas. Úsalas para recordar lo hablado en cada consulta.</p>
      ) : (
        <ul className="space-y-2">
          {notes.map((n) => (
            <li key={n.id}>
              <Card className="p-4 flex gap-2" as="article">
                <div className="flex-1">
                  <p className="text-xs text-ink-2 font-semibold">{fmtDate(n.created_at)}</p>
                  <p className="mt-1 whitespace-pre-wrap">{n.body}</p>
                </div>
                <IconButton label="Eliminar nota" onClick={async () => { if (await ask({ title: '¿Eliminar esta nota?', confirm: 'Eliminar nota', danger: true })) { await remove('notes', n.id); toast.ok('Nota eliminada') } }}>
                  <Trash2 className="size-5" />
                </IconButton>
              </Card>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
