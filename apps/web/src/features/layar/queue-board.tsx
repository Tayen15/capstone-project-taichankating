import { useQuery } from '@tanstack/react-query'
import { formatQueueNumber } from '@taichan/shared'
import { AppProviders } from '@/components/app/app-providers'
import { ErrorState } from '@/components/app/states'
import { queueQueries } from '@/lib/query'
import { cn } from '@/lib/utils'

function Column({
  title,
  numbers,
  tone,
  big,
}: {
  title: string
  numbers: number[]
  tone: string
  big?: boolean
}) {
  return (
    <section className="flex flex-col gap-3 rounded-3xl bg-white/5 p-5">
      <h2 className={cn('font-display text-xl font-extrabold uppercase tracking-wide', tone)}>
        {title}
      </h2>
      {numbers.length === 0 ? (
        <p className="text-white/40">—</p>
      ) : (
        <ul className={cn('grid gap-3', big ? 'grid-cols-2' : 'grid-cols-3')}>
          {numbers.map((n) => (
            <li
              key={n}
              className={cn(
                'rounded-2xl bg-white/10 py-3 text-center font-display font-extrabold tabular',
                big ? 'text-6xl text-status-siap' : 'text-3xl',
              )}
            >
              {formatQueueNumber(n)}
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

function Board() {
  const board = useQuery(queueQueries.board())
  if (board.isError) return <ErrorState error={board.error} onRetry={() => board.refetch()} />
  const data = board.data ?? { waiting: [], inProgress: [], ready: [] }
  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_minmax(0,1fr)]">
      <Column title="Siap diambil" numbers={data.ready} tone="text-status-siap" big />
      <Column title="Dibakar" numbers={data.inProgress} tone="text-blue-300" />
      <Column title="Antre" numbers={data.waiting} tone="text-accent" />
    </div>
  )
}

export default function QueueBoardScreen() {
  return (
    <AppProviders>
      <Board />
    </AppProviders>
  )
}
