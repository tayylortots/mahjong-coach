import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { MJ } from '@/lib/mj'
import { HUMAN, seatName, type GameController } from '@/lib/game'
import { Tile } from './Tile'

export function ResultDialog({ c, onAgain }: { c: GameController; onAgain: () => void }) {
  const g = c.game
  const r = g?.result
  if (!g || !r) return null
  const draw = r.type === 'draw'
  const you = !draw && r.seat === HUMAN
  const p = draw ? null : g.players[r.seat]
  return (
    <Dialog open={c.showResult} onOpenChange={(o) => c.setShowResult(o)}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="font-display text-3xl font-black uppercase">
            {draw ? <>Draw game <span className="font-zh">流局</span></> : you ? <>You won! <span className="font-zh">食糊</span></> : `${seatName(g, r.seat)} won`}
          </DialogTitle>
          <DialogDescription>
            {draw
              ? 'The wall ran out before anyone won. That happens! Every hand teaches you something.'
              : `Won ${r.selfDrawn ? 'self-drawn (自摸)' : `on ${seatName(g, r.from!)}'s discard`} with ${MJ.tileName(r.tile).zh} ${MJ.tileName(r.tile).en}.`}
          </DialogDescription>
        </DialogHeader>
        {p && (
          <>
            <div className="flex flex-wrap items-end gap-px">
              {MJ.sortTiles(p.hand).map((t, i) => <Tile key={i} tile={t} last={t === r.tile && i === MJ.sortTiles(p.hand).indexOf(r.tile)} />)}
              {p.melds.map((m, i) => (
                <span key={i} className="ml-2 flex gap-px">{m.tiles.map((t, j) => <Tile key={j} tile={t} />)}</span>
              ))}
            </div>
            <table className="w-full text-sm">
              <tbody>
                {r.score.items.map((it, i) => (
                  <tr key={i} className="border-b border-ink/20">
                    <td className="py-1.5"><span className="font-zh">{it.zh}</span> {it.en}</td>
                    <td className="py-1.5 text-right font-mono text-xs">{it.faan} faan</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t-2 border-ink font-bold">
                  <td className="pt-2">Total{r.score.limit ? ' (limit hand)' : ''}</td>
                  <td className="pt-2 text-right">{r.score.faan} faan</td>
                </tr>
              </tfoot>
            </table>
          </>
        )}
        <DialogFooter>
          <Button variant="outline" size="lg" onClick={() => c.setShowResult(false)}>View table</Button>
          <Button size="lg" onClick={onAgain} autoFocus>Play again</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
