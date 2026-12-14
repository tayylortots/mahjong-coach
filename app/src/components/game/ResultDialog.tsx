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
      <DialogContent className="sign max-h-[90vh] overflow-y-auto bg-card sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="text-3xl text-hk-red [&_.font-zh]:font-serif [&_.font-zh]:font-black">
            {draw ? <>Draw game <span className="font-zh">流局</span></> : you ? <>You won! <span className="font-zh">食糊</span></> : `${seatName(g, r.seat)} won`}
          </DialogTitle>
          <DialogDescription>
            {draw
              ? 'The wall ran out before anyone won. That happens! Every hand teaches you something.'
              : `Won ${r.selfDrawn ? 'self-drawn (自摸)' : r.from === HUMAN ? 'on your discard' : `on ${seatName(g, r.from!)}'s discard`} with ${MJ.tileName(r.tile).zh} ${MJ.tileName(r.tile).en}.`}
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
                  <tr key={i} className="border-b">
                    <td className="py-1.5"><span className="font-zh">{it.zh}</span> {it.en}</td>
                    <td className="py-1.5 text-right">{it.faan} faan</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="font-semibold">
                  <td className="pt-2">Total{r.score.limit ? ' (limit hand)' : ''}</td>
                  <td className="pt-2 text-right">{r.score.faan} faan</td>
                </tr>
              </tfoot>
            </table>
          </>
        )}
        <NextHandNote c={c} />
        <DialogFooter className="gap-3 sm:gap-3">
          <Button variant="ghost" size="lg" onClick={() => c.setShowResult(false)}>View table</Button>
          <Button variant="outline" size="lg" onClick={onAgain}>New game</Button>
          <Button size="lg" onClick={() => c.nextHand()} autoFocus>Next hand <span className="font-zh">下一局</span></Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

/** What the next hand will change: who deals, your new seat wind, and the round. */
function NextHandNote({ c }: { c: GameController }) {
  const g = c.game!
  const n = c.nextPlan()
  const W = (w: number) => <><span className="font-zh">{MJ.WIND_ZH[w]}</span> {MJ.WIND_EN[w]}</>
  const who = n.dealer === HUMAN ? 'You' : seatName(g, n.dealer)
  return (
    <div className="flex flex-col gap-2 border-y-2 border-dashed border-hk-green/30 py-3 text-sm">
      <div className="flex items-center gap-2 text-xs font-bold uppercase text-hk-green">
        <span className="seal seal-green size-6 font-zh text-[11px] normal-case">{MJ.WIND_ZH[n.roundWind]}</span>
        Next: hand {n.hand} · {MJ.WIND_EN[n.roundWind]} round
      </div>
      <p>
        {n.keeps
          ? <>{who} keep{n.dealer === HUMAN ? '' : 's'} the deal, so seats stay the same. You stay {W(n.myWind)}.</>
          : <>The deal passes to {n.dealer === HUMAN ? 'you' : seatName(g, n.dealer)}. Seat winds move on: you'll be {W(n.myWind)}.</>}
        {n.roundChanged && <> The deal has gone all the way round, so the round wind becomes {W(n.roundWind)}.</>}
      </p>
    </div>
  )
}
