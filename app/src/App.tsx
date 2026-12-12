import { useEffect, useMemo, useState, useSyncExternalStore } from 'react'
import { ChevronDown, Menu, MessageCircle } from 'lucide-react'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Button } from '@/components/ui/button'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'
import { Switch } from '@/components/ui/switch'
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet'
import { MJ } from '@/lib/mj'
import { Sessions } from '@/lib/sessions'
import { askCoach } from '@/lib/coach'
import { Sidebar } from '@/components/game/Sidebar'
import { ChatView } from '@/components/game/ChatView'
import { ChatInput } from '@/components/game/ChatInput'
import { Board } from '@/components/game/Board'
import { CoachLog, CoachPanel, HintSwitch, ScoringGuide } from '@/components/game/CoachPanel'
import { ResultDialog } from '@/components/game/ResultDialog'

export default function App() {
  const s = useMemo(() => new Sessions(), [])
  useSyncExternalStore(s.subscribe, s.getVersion)
  const [navOpen, setNavOpen] = useState(false)
  const active = s.active

  const [preset, setPreset] = useState('beginner')
  const [cMin, setCMin] = useState(1)
  const [cMax, setCMax] = useState(13)
  const [cFlowers, setCFlowers] = useState(true)
  const [customOpen, setCustomOpen] = useState(false)

  const customRules = () =>
    MJ.makeRules('classic', { id: 'custom', name: 'Custom', minFaan: cMin, maxFaan: cMax, flowers: cFlowers, botSkill: cMin === 0 ? 'easy' : 'normal' })
  const rules = () => (preset === 'custom' ? customRules() : MJ.makeRules(preset))
  useEffect(() => { if (!s.list.length) s.newGame(MJ.makeRules('beginner')) }, [s])
  const newGame = () => s.newGame(rules())

  const presets = Object.values(MJ.RULE_PRESETS)
  const itemClass = 'h-8 rounded-full border-0 px-3.5 font-bold text-hk-green shadow-none hover:bg-hk-green/10 hover:text-hk-green focus-visible:ring-0 focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-hk-red aria-checked:bg-hk-green aria-checked:text-primary-foreground data-[state=on]:bg-hk-green data-[state=on]:text-primary-foreground'
  const announce = (name: string, blurb: string) => {
    if (active?.kind === 'game') active.c.say(`Rules set to **${name}**: ${blurb} This applies from your next game.`, 'event')
  }

  const rulesPicker = (
    <div className="flex flex-col gap-1.5">
      <span className="flex items-baseline gap-1.5 px-1 text-xs font-bold text-hk-green"><span className="font-zh">規則</span>Rules for new games</span>
      <ToggleGroup
                type="single"
                variant="outline"
                value={preset}
                onValueChange={(v) => {
                  if (!v) return
                  setPreset(v)
                  const p = MJ.RULE_PRESETS[v]
                  if (p) announce(p.name, p.blurb ?? '')
                }}
                aria-label="Table rules"
                spacing={0.5}
                className="grid w-full grid-cols-2 gap-1 rounded-[1.25rem] border-2 border-hk-green bg-card p-1 shadow-none"
              >
                {presets.map((p) => (
                  <ToggleGroupItem key={p.id} value={p.id} title={p.blurb} className={`${itemClass} w-full`}>{p.name}</ToggleGroupItem>
                ))}
                <Popover open={customOpen} onOpenChange={setCustomOpen}>
                  <PopoverTrigger asChild>
                    <ToggleGroupItem value="custom" title="Pick your own minimum, cap and flowers." className={`${itemClass} w-full gap-1`}>
                      Custom <ChevronDown className={`size-4 transition-transform ${customOpen ? 'rotate-180' : ''}`} />
                    </ToggleGroupItem>
                  </PopoverTrigger>
                  <PopoverContent align="start" className="sign w-72 bg-card p-4">
                    <h3 className="mb-3 flex items-baseline gap-2 text-base text-hk-green"><span className="font-serif text-lg font-black">自訂</span>Custom rules</h3>
                    <div className="flex flex-col gap-3 text-sm">
                      <Label className="flex items-center justify-between font-normal">Minimum faan to win
                        <Input type="number" min={0} max={8} value={cMin} onChange={(e) => setCMin(Math.max(0, Math.min(8, Number(e.target.value) || 0)))} className="h-9 w-16 text-base" />
                      </Label>
                      <Label className="flex items-center justify-between font-normal">Faan cap
                        <NativeSelect value={cMax} onChange={(e) => setCMax(Number(e.target.value))}>
                          {[8, 10, 13].map((n) => <NativeSelectOption key={n} value={n}>{n}</NativeSelectOption>)}
                        </NativeSelect>
                      </Label>
                      <Label className="flex items-center justify-between font-normal">Flowers
                        <Switch checked={cFlowers} onCheckedChange={setCFlowers} />
                      </Label>
                      <p className="text-xs text-muted-foreground">Applies from your next game.</p>
                      <Button size="lg" className="w-full bg-hk-red hover:bg-hk-red/90 [--primary:var(--hk-red)]"
                        onClick={() => { setPreset('custom'); setCustomOpen(false); s.newGame(customRules()) }}>
                        Start a game with these rules
                      </Button>
                    </div>
                  </PopoverContent>
                </Popover>
              </ToggleGroup>
    </div>
  )

  return (
    <div className="min-h-screen lg:flex lg:h-dvh lg:flex-col lg:overflow-hidden">
      <header className="rule-double mx-2 mb-2 flex shrink-0 flex-wrap items-center justify-between gap-4 px-2 pb-3 pt-4 sm:mx-4 lg:pb-2 lg:pt-3">
        <div className="flex items-center gap-3 sm:gap-4">
          <Sheet open={navOpen} onOpenChange={setNavOpen}>
            <SheetTrigger asChild>
              <button type="button" aria-label="Games and questions" className="seal seal-green size-10 shrink-0 lg:hidden"><Menu className="size-5" /></button>
            </SheetTrigger>
            <SheetContent side="left" className="w-72 gap-0 overflow-y-auto bg-background p-4">
              <SheetHeader className="p-0 pb-3"><SheetTitle className="text-hk-green">Games and questions</SheetTitle></SheetHeader>
              <Sidebar s={s} onNewGame={newGame} rules={rulesPicker} onPick={() => setNavOpen(false)} />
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
        <Sidebar s={s} onNewGame={newGame} rules={rulesPicker} className="max-lg:hidden lg:h-full lg:overflow-y-auto lg:pr-1" />
        {active?.kind === 'chat' && <div className="min-w-0 lg:h-full lg:min-h-0 xl:col-span-2"><ChatView c={active.c} /></div>}
        {active?.kind === 'game' && (
          <>
            <div className="min-w-0 lg:flex lg:min-h-0 lg:flex-col lg:overflow-y-auto">
              <Board c={active.c} />
              {/* Below the three-column width, the coach lives behind a floating button */}
              <Sheet>
                <SheetTrigger asChild>
                  <button type="button" aria-label="Ask the coach"
                    className="seal fixed right-4 bottom-4 z-40 size-16 flex-col gap-0.5 shadow-[0_4px_14px_rgb(0_0_0/0.25)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-hk-red xl:hidden sm:right-6 sm:bottom-6">
                    <MessageCircle className="size-5" />
                    <span className="font-zh text-[11px] font-bold leading-none">教練</span>
                  </button>
                </SheetTrigger>
                <SheetContent side="bottom" className="h-[80vh] gap-0 bg-card [&>button.absolute]:text-[#fbf6ea] [&>button.absolute]:opacity-90">
                  <SheetHeader className="flex-row items-center justify-between gap-3 bg-hk-green py-3 pr-12 text-[#fbf6ea] [&_label]:text-[#fbf6ea] [&_[role=switch]]:border-[#fbf6ea] [&_[role=switch][data-state=checked]]:bg-hk-red [&_[role=switch][data-state=unchecked]]:bg-hk-green-deep">
                    <SheetTitle className="flex items-baseline gap-2 text-lg uppercase text-[#fbf6ea]"><span className="font-serif text-2xl font-black normal-case">教練</span>Coach</SheetTitle>
                    <HintSwitch c={active.c} />
                  </SheetHeader>
                  <CoachLog c={active.c} className="flex-1" />
                  <ScoringGuide />
                  <ChatInput conv={active.c} onAsk={(q) => void askCoach(active.c, q, active.c)} placeholder="Ask about your hand, a rule, a move…" />
                </SheetContent>
              </Sheet>
            </div>
            <CoachPanel c={active.c} />
            <ResultDialog c={active.c} onAgain={newGame} />
          </>
        )}
      </main>
    </div>
  )
}
