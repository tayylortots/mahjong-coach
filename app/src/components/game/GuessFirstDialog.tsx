import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import type { GameController } from '@/lib/game'

/** The guess-first offer as a pop-up, so players don't miss it in the chat. */
export function GuessFirstDialog({ c }: { c: GameController }) {
  return (
    <Dialog open={c.nudgeOpen} onOpenChange={(o) => { if (!o) c.answerNudge(false) }}>
      <DialogContent className="sign bg-card sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-baseline gap-2 text-hk-green"><span className="font-zh">先猜</span> Try guessing first?</DialogTitle>
          <DialogDescription className="text-left">
            You're getting the hang of it! Pick your move first, then I'll tell you if I agree. You can change this anytime with the <b>Guess first</b> switch in the coach panel.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter className="gap-2 sm:justify-start">
          <Button size="lg" onClick={() => c.answerNudge(true)}>Try guessing first</Button>
          <Button size="lg" variant="outline" onClick={() => c.answerNudge(false)}>Keep showing your pick</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
