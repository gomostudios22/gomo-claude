import { useEffect, useState } from 'react'
import { remove, save, useDB, useStore } from '../data/store'
import { ask } from './Confirm'
import { Button, Segmented, Select, Sheet, TextField, toast } from './ui'
import { fmtTime, fmtWeekday, fullName, toISODate, uid } from '../lib/format'
import type { Appointment, ApptType, Athlete } from '../lib/types'

export const reminderText = (a: Athlete, ap: Appointment) =>
  `Hola ${a.first_name}, te recuerdo tu cita de ${ap.type === 'medicion' ? 'medición' : 'seguimiento'} el ${fmtWeekday(ap.starts_at)} a las ${fmtTime(ap.starts_at)}.${ap.type === 'medicion' ? ' Ven en ayunas y sin haber entrenado, por favor.' : ''} ¡Hasta pronto!`

export default function AppointmentSheet({ open, onClose, appointment, athleteId, date }: { open: boolean; onClose: () => void; appointment: Appointment | null; athleteId?: string; date?: string }) {
  const db = useDB()
  const owner = useStore((s) => s.backend!.userId)
  const [f, setF] = useState({ athlete: '', day: '', time: '10:00', type: 'medicion' as ApptType, dur: '45', notes: '' })

  useEffect(() => {
    if (!open) return
    if (appointment) {
      const d = new Date(appointment.starts_at)
      setF({ athlete: appointment.athlete_id, day: toISODate(d), time: fmtTime(appointment.starts_at), type: appointment.type, dur: String(appointment.duration_min), notes: appointment.notes })
    } else setF({ athlete: athleteId ?? db.athletes.find((a) => a.active)?.id ?? '', day: date ?? toISODate(new Date()), time: '10:00', type: 'medicion', dur: '45', notes: '' })
  }, [open, appointment, athleteId, date, db.athletes])

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (!f.athlete || !f.day || !f.time) return toast.error('Elige atleta, día y hora.')
    const starts = new Date(`${f.day}T${f.time}:00`)
    const row: Appointment = {
      id: appointment?.id ?? uid(),
      owner_id: owner,
      athlete_id: f.athlete,
      starts_at: starts.toISOString(),
      duration_min: Number(f.dur),
      type: f.type,
      notes: f.notes,
      done: appointment?.done ?? false,
    }
    // Aviso de solape con otra cita
    const end = starts.getTime() + row.duration_min * 60000
    const clash = db.appointments.find((x) => x.id !== row.id && new Date(x.starts_at).getTime() < end && new Date(x.starts_at).getTime() + x.duration_min * 60000 > starts.getTime())
    if (clash && !(await ask({ title: 'Las citas se solapan', body: `Ya hay una cita a las ${fmtTime(clash.starts_at)}.`, confirm: 'Guardar igualmente' }))) return
    try {
      await save('appointments', row)
      toast.ok(appointment ? 'Cita actualizada' : 'Cita programada')
      onClose()
    } catch (err) {
      toast.error((err as Error).message)
    }
  }

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={appointment ? 'Editar cita' : 'Nueva cita'}
      footer={
        <div className="flex gap-3">
          {appointment && (
            <Button
              variant="ghost"
              className="text-bad"
              onClick={async () => {
                if (!(await ask({ title: '¿Eliminar esta cita?', confirm: 'Eliminar cita', danger: true }))) return
                await remove('appointments', appointment.id)
                toast.ok('Cita eliminada')
                onClose()
              }}
            >
              Eliminar
            </Button>
          )}
          <Button type="submit" form="cita" size="lg" className="flex-1">
            {appointment ? 'Guardar cambios' : 'Programar cita'}
          </Button>
        </div>
      }
    >
      <form id="cita" onSubmit={submit} className="space-y-4">
        <Select label="Atleta" value={f.athlete} onChange={(e) => setF({ ...f, athlete: e.target.value })} disabled={!!athleteId} options={db.athletes.filter((a) => a.active || a.id === f.athlete).map((a) => [a.id, fullName(a)])} />
        <div className="grid grid-cols-2 gap-3">
          <TextField label="Día" type="date" value={f.day} onChange={(e) => setF({ ...f, day: e.target.value })} />
          <TextField label="Hora" type="time" step={900} value={f.time} onChange={(e) => setF({ ...f, time: e.target.value })} />
        </div>
        <Segmented label="Tipo" value={f.type} options={[['medicion', 'Medición'], ['seguimiento', 'Seguimiento']]} onChange={(v) => setF({ ...f, type: v, dur: v === 'medicion' ? '45' : '30' })} />
        <Segmented label="Duración" value={f.dur} options={[['15', '15 min'], ['30', '30 min'], ['45', '45 min'], ['60', '60 min']]} onChange={(v) => setF({ ...f, dur: v })} />
        <TextField label="Notas (opcional)" value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} />
      </form>
    </Sheet>
  )
}
