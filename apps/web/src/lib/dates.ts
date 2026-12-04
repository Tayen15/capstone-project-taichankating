/** Aritmetika tanggal YYYY-MM-DD tanpa zona waktu (tanggal bisnis sudah WIB). */
export function addDays(date: string, days: number): string {
  const at = new Date(`${date}T00:00:00Z`)
  at.setUTCDate(at.getUTCDate() + days)
  return at.toISOString().slice(0, 10)
}
