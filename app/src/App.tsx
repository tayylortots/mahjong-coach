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
      <header className="flex flex-wrap items-center justify-between gap-3 border-b-2 border-ink bg-card px-4 py-3">
        <div>
          <h1 className="text-2xl font-black uppercase leading-none sm:text-3xl">Mahjong coach <span className="font-zh">麻雀</span></h1>
          <p className="mt-1 font-mono text-[11px] text-muted-foreground">Prototype · Hong Kong rules</p>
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
            className="gap-0 border-2 border-ink bg-card shadow-hard-sm"
          >
            {presets.map((p) => (
              <ToggleGroupItem key={p.id} value={p.id} title={p.blurb} className="h-10 border-0 border-l-2 border-ink px-3 font-bold first:border-l-0 data-[state=on]:bg-ink data-[state=on]:text-background">{p.name}</ToggleGroupItem>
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
          <Button size="lg" className="h-10" onClick={() => c.start(rules())}>New game</Button>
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
