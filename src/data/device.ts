import { db, type DeviceRow } from './db'

function newId() {
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `dev-${Date.now()}-${Math.random().toString(36).slice(2)}`
}

export async function getDevice(): Promise<DeviceRow> {
  // Só leitura (pode rodar dentro de useLiveQuery); o registro é gravado no primeiro saveDevice.
  return (await db.device.get('device')) ?? { id: 'device', deviceId: newId(), seen: {} }
}

export async function saveDevice(patch: Partial<Omit<DeviceRow, 'id'>>): Promise<DeviceRow> {
  const next = { ...(await getDevice()), ...patch, id: 'device' as const }
  await db.device.put(next)
  return next
}
