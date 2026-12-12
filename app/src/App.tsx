import { useEffect, useMemo, useState, useSyncExternalStore } from 'react'
import { MessageCircle } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'
import { Switch } from '@/components/ui/switch'
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet'
import { MJ } from '@/lib/mj'
import { GameController } from '@/lib/game'
import { Board } from '@/components/game/Board'
import { CoachLog, CoachPanel, HintSwitch, ScoringGuide } from '@/components/game/CoachPanel'
import { ResultDialog } from '@/components/game/ResultDialog'

export default function App() {
  const c = useMemo(() => new GameController(), [])
  useSyncExternalStore(c.subscribe, c.getVersion)

  const [preset, setPreset] = useState('beginner')
  const [cMin, setCMin] = useState(1)
  const [cMax, setCMax] = useState(13)
  const [cFlowers, setCFlowers] = useState(true)

  const rules = () =>
    preset === 'custom'
      ? MJ.makeRules('classic', { id: 'custom', name: 'Custom', minFaan: cMin, maxFaan: cMax, flowers: cFlowers, botSkill: cMin === 0 ? 'easy' : 'normal' })
      : MJ.makeRules(preset)

  useEffect(() => { if (!c.game) c.start(MJ.makeRules('beginner')) }, [c])

  const presets = [...Object.values(MJ.RULE_PRESETS), { id: 'custom', name: 'Custom', blurb: 'Pick your own minimum, cap and flowers.' }]

  return (
    <div className="min-h-screen">
      <header className="rule-double mx-2 mb-2 flex flex-wrap items-center justify-between gap-4 px-2 pb-3 pt-4 sm:mx-4">
        <div className="flex items-center gap-3 sm:gap-4">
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
        <div className="flex flex-wrap items-center gap-2">
          <ToggleGroup
            type="single"
            variant="outline"
            value={preset}
            onValueChange={(v) => {
              if (!v) return
              setPreset(v)
              const p = MJ.RULE_PRESETS[v]
              c.say(`Rules set to **${p ? p.name : 'Custom'}**${p?.blurb ? `: ${p.blurb}` : ''} This applies from your next game.`, 'event')
            }}
            aria-label="Table rules"
            spacing={0.5}
            className="rounded-full border-2 border-hk-green bg-card p-1 shadow-none"
          >
            {presets.map((p) => (
              <ToggleGroupItem key={p.id} value={p.id} title={p.blurb} className="h-8 rounded-full border-0 px-3.5 font-bold text-hk-green shadow-none hover:bg-hk-green/10 hover:text-hk-green focus-visible:ring-0 focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-hk-red data-[state=on]:bg-hk-green data-[state=on]:text-primary-foreground">{p.name}</ToggleGroupItem>
            ))}
          </ToggleGroup>
          {preset === 'custom' && (
            <div className="flex flex-wrap items-center gap-3 text-sm">
              <Label className="font-normal">Min faan
                <Input type="number" min={0} max={8} value={cMin} onChange={(e) => setCMin(Math.max(0, Math.min(8, Number(e.target.value) || 0)))} className="h-9 w-16 text-base" />
              </Label>
              <Label className="font-normal">Cap
                <NativeSelect value={cMax} onChange={(e) => setCMax(Number(e.target.value))}>
                  {[8, 10, 13].map((n) => <NativeSelectOption key={n} value={n}>{n}</NativeSelectOption>)}
                </NativeSelect>
              </Label>
              <Label className="font-normal"><Switch checked={cFlowers} onCheckedChange={setCFlowers} /> Flowers</Label>
            </div>
          )}
          <Button size="lg" className="h-10 bg-hk-red hover:bg-hk-red/90 [--primary:var(--hk-red)]" onClick={() => c.start(rules())}>New game 開局</Button>
        </div>
      </header>

      <main className="mx-auto grid max-w-[1400px] gap-4 p-2 sm:p-4 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="min-w-0">
          <Board c={c} />
          {/* Phones and tablets: the full coach log lives in a bottom sheet */}
          <div className="mt-2 flex items-center justify-between gap-2 lg:hidden">
            <Sheet>
              <SheetTrigger asChild>
                <Button variant="outline" size="lg"><MessageCircle /> Coach log</Button>
              </SheetTrigger>
              <SheetContent side="bottom" className="h-[75vh] gap-0">
                <SheetHeader className="border-b"><SheetTitle>Coach</SheetTitle></SheetHeader>
                <CoachLog c={c} className="flex-1" />
                <ScoringGuide />
              </SheetContent>
            </Sheet>
            <HintSwitch c={c} />
          </div>
        </div>
        <CoachPanel c={c} />
      </main>

      <ResultDialog c={c} onAgain={() => c.start(rules())} />
    </div>
  )
}
