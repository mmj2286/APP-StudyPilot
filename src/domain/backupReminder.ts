/** Regra pura do lembrete de backup (RF-12, F-09). */
export function needsBackupReminder(args: {
  now: Date
  lastExportAt?: string
  reminderDays: number
  studyRecordCount: number
}): { due: boolean; daysSince: number | null } {
  if (args.studyRecordCount === 0) return { due: false, daysSince: null }
  if (!args.lastExportAt) return { due: true, daysSince: null }
  const days = Math.floor((args.now.getTime() - Date.parse(args.lastExportAt)) / 86_400_000)
  return { due: days >= args.reminderDays, daysSince: days }
}
