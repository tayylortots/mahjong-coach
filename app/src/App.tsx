import { useEffect, useMemo, useState, useSyncExternalStore } from 'react'
import { Menu, MessageCircle } from 'lucide-react'
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet'
import { MJ, type Rules } from '@/lib/mj'
import { NewGameMenu } from '@/components/game/NewGameMenu'
import { Sessions } from '@/lib/sessions'
import { askCoach } from '@/lib/coach'
import { setHintTarget } from '@/lib/game'
import { Sidebar } from '@/components/game/Sidebar'
import { ChatView } from '@/components/game/ChatView'
import { ChatInput } from '@/components/game/ChatInput'
import { Board } from '@/components/game/Board'
import { CoachLog, CoachPanel, ScoringButton } from '@/components/game/CoachPanel'
import { ResultDialog } from '@/components/game/ResultDialog'
import { GuessFirstDialog } from '@/components/game/GuessFirstDialog'
import { TranslateNotice } from '@/components/game/TranslateNotice'
import { LiveTableView } from '@/components/game/LiveTableView'

export default function App() {
  const s = useMemo(() => new Sessions(), [])
  useSyncExternalStore(s.subscribe, s.getVersion)
  const [navOpen, setNavOpen] = useState(false)
  const active = s.active

  const [lastRules, setLastRules] = useState<Rules>(() => MJ.makeRules('beginner'))
  useEffect(() => { if (!s.list.length) s.newGame(MJ.makeRules('beginner')) }, [s])
  // Settings & privacy changes hints for whatever is open, so a switch mid-turn shows or hides the pick right away.
  useEffect(() => { setHintTarget(active && (active.kind === 'game' || active.kind === 'live') ? active.c : null) }, [active])
  const startGame = (r: Rules) => { setLastRules(r); s.newGame(r); setNavOpen(false) }
  const newGame = () => s.newGame(lastRules)
  const newGameMenu = <NewGameMenu lastId={lastRules.id} onStart={startGame} />

  return (
    <div className="min-h-screen lg:flex lg:h-dvh lg:flex-col lg:overflow-hidden">
      <TranslateNotice />
      <header className="rule-double mx-2 mb-2 flex shrink-0 flex-wrap items-center justify-between gap-4 px-2 pb-3 pt-4 sm:mx-4 lg:pb-2 lg:pt-3">
        <div className="flex items-center gap-3 sm:gap-4">
          <Sheet open={navOpen} onOpenChange={setNavOpen}>
            <SheetTrigger asChild>
              <button type="button" aria-label="Games and questions" className="seal seal-green size-10 shrink-0 lg:hidden"><Menu className="size-5" /></button>
            </SheetTrigger>
            <SheetContent side="left" className="w-72 gap-0 overflow-y-auto bg-background p-4">
              <SheetHeader className="p-0 pb-3"><SheetTitle className="text-hk-green">Games and questions</SheetTitle></SheetHeader>
              <Sidebar s={s} newGame={newGameMenu} onPick={() => setNavOpen(false)} />
            </SheetContent>
          </Sheet>
          <h1 className="font-serif text-4xl font-black leading-none text-hk-red sm:text-5xl" lang="zh-Hant">麻雀教室</h1>
          <div className="flex flex-col text-hk-green">
            <span className="font-display text-base font-extrabold uppercase leading-none sm:text-xl">Mahjong Coach</span>
            <span className="mt-1 font-zh text-sm font-bold leading-none sm:text-base">港式 / 新手 / 教學</span>
          </div>
          <div className="hidden border-l-2 border-hk-green pl-3 text-hk-green sm:block">
            <span className="block font-display text-3xl font-black leading-none">HK</span>
            <span className="block text-[9px] font-bold uppercase leading-tight">Hong Kong rules</span>
          </div>
        </div>
      </header>

      <main className="mx-auto grid w-full max-w-[1700px] gap-4 p-2 pb-24 sm:p-4 sm:pb-24 lg:pb-4 lg:min-h-0 lg:flex-1 lg:grid-cols-[230px_minmax(0,1fr)] lg:grid-rows-[minmax(0,1fr)] lg:pt-2 xl:grid-cols-[230px_minmax(0,1fr)_340px]">
        <Sidebar s={s} newGame={newGameMenu} className="max-lg:hidden lg:h-full lg:overflow-y-auto lg:overflow-x-hidden lg:pr-1" />
        {active?.kind === 'chat' && <div className="min-w-0 lg:h-full lg:min-h-0 xl:col-span-2"><ChatView c={active.c} /></div>}
        {active?.kind === 'live' && <div className="min-w-0 lg:h-full lg:min-h-0 lg:overflow-y-auto lg:overflow-x-hidden xl:col-span-2"><LiveTableView t={active.c} /></div>}
        {active?.kind === 'game' && (
          <>
            <div className="min-w-0 lg:flex lg:min-h-0 lg:flex-col lg:overflow-y-auto lg:overflow-x-hidden">
              <Board c={active.c} />
              {/* Below the three-column width, the coach lives behind a floating button */}
              <Sheet>
                <SheetTrigger asChild>
                  <button type="button" aria-label="教練 Ask the coach"
                    className={`seal fixed right-4 bottom-4 z-40 size-16 ${active.c.intro ? 'hidden' : ''} flex-col gap-1 shadow-[0_4px_14px_rgb(0_0_0/0.25)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-hk-red xl:hidden sm:right-6 sm:bottom-6`}>
                    <MessageCircle className="size-5" />
                    <span className="font-zh text-[11px] font-bold leading-none">教練</span>
                  </button>
                </SheetTrigger>
                <SheetContent side="bottom" className="h-[80vh] gap-0 bg-card [&>button.absolute]:text-on-accent [&>button.absolute]:opacity-90">
                  <SheetHeader className="flex-row items-center justify-between gap-3 bg-hk-green py-3 pr-12 text-on-accent [&_label]:text-on-accent [&_[role=switch]]:border-[#fbf6ea] [&_[role=switch][data-state=checked]]:bg-hk-red [&_[role=switch][data-state=unchecked]]:bg-hk-green-deep">
                    <SheetTitle className="flex shrink-0 items-baseline gap-2 whitespace-nowrap text-lg uppercase text-on-accent"><span className="font-serif text-2xl font-black normal-case">教練</span>Coach</SheetTitle>
                  </SheetHeader>
                  <CoachLog c={active.c} className="flex-1" />
                  <ChatInput conv={active.c} onAsk={(q) => void askCoach(active.c, q, active.c)} placeholder="Ask the coach…" leading={<ScoringButton />} />
                </SheetContent>
              </Sheet>
            </div>
            <CoachPanel c={active.c} />
            <ResultDialog c={active.c} onAgain={newGame} />
            <GuessFirstDialog c={active.c} />
          </>
        )}
      </main>
    </div>
  )
}
