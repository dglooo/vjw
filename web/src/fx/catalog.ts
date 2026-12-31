// Every effect by id: the bundled ISF files (`isf/<file stem>` ported, `own/<file stem>` ours) and the natives. A file
// that fails to parse is logged and skipped, so one bad file never breaks the show.
import { milkdrop } from '../milkdrop/native'
import { firstLight } from '../scenes/breakline'
import { calib } from '../scenes/calib'
import { camera, outline } from '../scenes/camera'
import { creatures } from '../scenes/creatures'
import { echo } from '../scenes/echo'
import { deadSignal } from '../scenes/deadSignal'
import { alterEgo } from '../scenes/alterEgo'
import { irisCore } from '../scenes/irisCore'
import { atletikaDj } from '../scenes/atletikaDj'
import { negativeType } from '../scenes/negativeType'
import { shroud } from '../scenes/shroud'
import { prismFold } from '../scenes/prismFold'
import { undertow } from '../scenes/undertow'
import { moire } from '../scenes/moire'
import { forestProfile } from '../scenes/forestProfile'
import { farSide } from '../scenes/farSide'
import { splitFlap } from '../scenes/splitFlap'
import { blackBoxLive } from '../scenes/blackBoxLive'
import { blackBox, blackBoxTesseract } from '../scenes/blackBox'
import { blackBoxRedThree } from '../scenes/blackBoxRedThree'
import { slick } from '../scenes/slick'
import { needle } from '../scenes/needle'
import { reverseOrbit } from '../scenes/reverseOrbit'
import { shiftCity } from '../scenes/shiftCity'
import { pinkMembrane } from '../scenes/pinkMembrane'
import { mercury } from '../scenes/mercury'
import { mitosis } from '../scenes/mitosis'
import { eclipse } from '../scenes/eclipse'
import { inkPlume } from '../scenes/inkPlume'
import { junction } from '../scenes/junction'
import { plunge } from '../scenes/plunge'
import { section } from '../scenes/section'
import { inversion } from '../scenes/inversion'
import { technoCube } from '../scenes/technoCube'
import { echoSkin } from '../scenes/echoSkin'
import { acidWeave } from '../scenes/acidWeave'
import { vectorRush } from '../scenes/vectorRush'
import { facets } from '../scenes/facets'
import { slitVision, slitVisionII } from '../scenes/slitVision'
import { faceCuts } from '../scenes/faceCuts'
import { fluid } from '../scenes/fluid'
import { frame } from '../scenes/frame'
import { galaxyTripV1 } from '../scenes/galaxyTripV1'
import { galaxyTripV2 } from '../scenes/galaxyTripV2'
import { galaxyTripV3 } from '../scenes/galaxyTripV3'
import { glitch } from '../scenes/glitch'
import { isobars } from '../scenes/isobars'
import { lasers } from '../scenes/lasers'
import { mantis } from '../scenes/mantis'
import { tension } from '../scenes/tension'
import { brace } from '../scenes/brace'
import { raven } from '../scenes/raven'
import { pendulums } from '../scenes/pendulums'
import { silkWeb } from '../scenes/silkWeb'
import { model } from '../scenes/model'
import { orb } from '../scenes/orb'
import { rgbaDelay, slitScan, timeMachine } from '../scenes/history'
import { particles } from '../scenes/particles'
import { plexus } from '../scenes/plexus'
import { scatter, swarm } from '../scenes/points'
import { primitivType } from '../scenes/primitivType'
import { hypnosis } from '../scenes/hypnosis'
import { portal } from '../scenes/portal'
import { scope } from '../scenes/scope'
import { riptide } from '../scenes/riptide'
import { recursion } from '../scenes/recursion'
import { roots } from '../scenes/roots'
import { keywave } from '../scenes/keywave'
import { goldNodes } from '../scenes/goldNodes'
import { counterflow } from '../scenes/counterflow'
import { escape, escapeCam } from '../scenes/escape'
import { torsion } from '../scenes/torsion'
import { discharge } from '../scenes/discharge'
import { dryice } from '../scenes/dryice'
import { overdrive } from '../scenes/overdrive'
import { impactPress } from '../scenes/impactPress'
import { bassGills } from '../scenes/bassGills'
import { pelagia } from '../scenes/pelagia'
import { pelagiaThree } from '../scenes/pelagiaThree'
import { thinfilm } from '../scenes/thinfilm'
import { loom } from '../scenes/loom'
import { punch } from '../scenes/punch'
import { chladni } from '../scenes/chladni'
import { thicket } from '../scenes/thicket'
import { gravitywell } from '../scenes/gravitywell'
import { ridgeline } from '../scenes/ridgeline'
import { bend } from '../scenes/bend'
import { afterimage } from '../scenes/afterimage'
import { emberspin } from '../scenes/emberspin'
import { bison } from '../scenes/bison'
import { palm } from '../scenes/palm'
import { canopy, canopyCam } from '../scenes/canopy'
import { filings } from '../scenes/filings'
import { domino } from '../scenes/domino'
import { porcupine } from '../scenes/porcupine'
import { river } from '../scenes/river'
import { jaws } from '../scenes/jaws'
import { serpent } from '../scenes/serpent'
import { shatter } from '../scenes/shatter'
import { spectrum } from '../scenes/spectrum'
import { text } from '../scenes/text'
import { tunnel } from '../scenes/tunnel'
import { video } from '../scenes/video'
import { vortex } from '../scenes/vortex'
import { wildform } from '../scenes/wildform'
import { wildform2 } from '../scenes/wildform2'
import { membrane } from '../scenes/membrane'
import { uppour } from '../scenes/uppour'
import { blackGravity } from '../scenes/blackGravity'
import { wallOfEyes } from '../scenes/wallOfEyes'
import { stereoLenses } from '../scenes/stereoLenses'
import { unzip } from '../scenes/unzip'
import { theChoir } from '../scenes/theChoir'
import { pressure } from '../scenes/pressure'
import { shadow } from '../scenes/shadow'
import { shortCircuit } from '../scenes/shortCircuit'
import { toll } from '../scenes/toll'
import { encounter } from '../scenes/encounter'
import { coils } from '../scenes/coils'
import { underbridge } from '../scenes/underbridge'
import { paradox } from '../scenes/paradox'
import { exchange } from '../scenes/exchange'
import { rustle } from '../scenes/rustle'
import { twice } from '../scenes/twice'
import { doubleline } from '../scenes/doubleline'
import { underskin } from '../scenes/underskin'
import { ash } from '../scenes/ash'
import { rind } from '../scenes/rind'
import { arcflash } from '../scenes/arcflash'
import { quicksilver } from '../scenes/quicksilver'
import { floe } from '../scenes/floe'
import { opticglass } from '../scenes/opticglass'
import { latemirrors } from '../scenes/latemirrors'
import { strain } from '../scenes/strain'
import { hair } from '../scenes/hair'
import { cinder } from '../scenes/cinder'
import { wrongshade } from '../scenes/wrongshade'
import { pillars } from '../scenes/pillars'
import { merkaba } from '../scenes/merkaba'
import { nineblades } from '../scenes/nineblades'
import { fibonacci } from '../scenes/fibonacci'
import { endlessknot } from '../scenes/endlessknot'
import { openingvault } from '../scenes/openingvault'
import { torusfield } from '../scenes/torusfield'
import { manyhands } from '../scenes/manyhands'
import { umbra } from '../scenes/umbra'
import { atletikaVolt } from '../scenes/atletikaVolt'
import { phaseShift } from '../scenes/phaseShift'
import { copier } from '../scenes/copier'
import { ratchet } from '../scenes/ratchet'
import { shearFault } from '../scenes/shearFault'
import { pistons } from '../scenes/pistons'
import { fold } from '../scenes/fold'
import { marsh } from '../scenes/marsh'
import { mobius } from '../scenes/mobius'
import { suture } from '../scenes/suture'
import { falseFlat } from '../scenes/falseFlat'
import { subMoth } from '../scenes/subMoth'
import { wireform, wireformOriginal } from '../scenes/wireform'
import { VS3 } from '../vs3/host'
import { world } from '../world/native'
import { wrapTransition } from './glsl'
import { parseIsf } from './isf'
import { parseSyn } from './syn'
import type { EffectDef, ShaderDef } from './types'

const files = import.meta.glob(['./isf/*.fs', './own/*.fs'], { query: '?raw', import: 'default', eager: true })

export const catalog = new Map<string, EffectDef>([tunnel, spectrum, particles, glitch, rgbaDelay, camera, outline, faceCuts, slitVision, slitVisionII, facets, acidWeave, vectorRush, echoSkin, deadSignal, timeMachine, slitScan, swarm, scatter, scope, plexus, creatures, wildform, wildform2, isobars, lasers, firstLight, serpent, riptide, mantis, galaxyTripV1, galaxyTripV2, galaxyTripV3, shatter, wireform, wireformOriginal, theChoir, membrane, blackGravity, wallOfEyes, stereoLenses, pressure, falseFlat, vortex, orb, fluid, model, world, calib, text, primitivType, frame, video, portal, echo, ...milkdrop, ...VS3].map((d) => [d.id, d] as const))
/** Every bundled `.fs` file's raw text by id: the editor library reads its `// Look: TD` header (parseIsf drops it). */
export const rawFs = new Map<string, string>()
for (const [path, src] of Object.entries(files)) {
  const id = path.slice('./'.length, -'.fs'.length) // isf/<stem> or own/<stem>
  rawFs.set(id, src)
  try {
    catalog.set(id, parseIsf(src, id))
  } catch (e) {
    console.error(e)
  }
}

catalog.set(recursion.id, recursion)
catalog.set(hypnosis.id, hypnosis)
catalog.set(tension.id, tension)
catalog.set(brace.id, brace)
catalog.set(raven.id, raven)
catalog.set(pendulums.id, pendulums)
catalog.set(silkWeb.id, silkWeb)
catalog.set(unzip.id, unzip)
catalog.set(roots.id, roots)
catalog.set(keywave.id, keywave)
catalog.set(goldNodes.id, goldNodes)
catalog.set(counterflow.id, counterflow)
catalog.set(escape.id, escape)
catalog.set(escapeCam.id, escapeCam)
catalog.set(torsion.id, torsion)
catalog.set(discharge.id, discharge)
catalog.set(dryice.id, dryice)
catalog.set(overdrive.id, overdrive)
catalog.set(impactPress.id, impactPress)
catalog.set(bassGills.id, bassGills)
catalog.set(pelagia.id, pelagia)
catalog.set(pelagiaThree.id, pelagiaThree)
catalog.set(thinfilm.id, thinfilm)
catalog.set(loom.id, loom)
catalog.set(punch.id, punch)
catalog.set(chladni.id, chladni)
catalog.set(thicket.id, thicket)
catalog.set(gravitywell.id, gravitywell)
catalog.set(ridgeline.id, ridgeline)
catalog.set(bend.id, bend)
catalog.set(afterimage.id, afterimage)
catalog.set(emberspin.id, emberspin)
catalog.set(bison.id, bison)
catalog.set(palm.id, palm)
catalog.set(canopy.id, canopy)
catalog.set(canopyCam.id, canopyCam)
catalog.set(filings.id, filings)
catalog.set(domino.id, domino)
catalog.set(porcupine.id, porcupine)
catalog.set(river.id, river)
catalog.set(jaws.id, jaws)
catalog.set(subMoth.id, subMoth)
catalog.set(shadow.id, shadow)
catalog.set(shortCircuit.id, shortCircuit)
catalog.set(toll.id, toll)
catalog.set(encounter.id, encounter)
catalog.set(coils.id, coils)
catalog.set(underbridge.id, underbridge)
catalog.set(paradox.id, paradox)
catalog.set(exchange.id, exchange)
catalog.set(phaseShift.id, phaseShift)
catalog.set(copier.id, copier)
catalog.set(ratchet.id, ratchet)
catalog.set(shearFault.id, shearFault)
catalog.set(pistons.id, pistons)
catalog.set(fold.id, fold)
catalog.set(marsh.id, marsh)
catalog.set(mobius.id, mobius)
catalog.set(suture.id, suture)
catalog.set(alterEgo.id, alterEgo)
catalog.set(irisCore.id, irisCore)
catalog.set(uppour.id, uppour)
catalog.set(negativeType.id, negativeType)
catalog.set(shroud.id, shroud)
catalog.set(prismFold.id, prismFold)
catalog.set(undertow.id, undertow)
catalog.set(moire.id, moire)
catalog.set(forestProfile.id, forestProfile)
catalog.set(farSide.id, farSide)
catalog.set(atletikaDj.id, atletikaDj)
catalog.set(splitFlap.id, splitFlap)
catalog.set(blackBoxLive.id, blackBoxLive)
catalog.set(blackBoxRedThree.id, blackBoxRedThree)
catalog.set(blackBoxTesseract.id, blackBoxTesseract)
catalog.set(blackBox.id, blackBox)
catalog.set(slick.id, slick)
catalog.set(needle.id, needle)
catalog.set(reverseOrbit.id, reverseOrbit)
catalog.set(shiftCity.id, shiftCity)
catalog.set(pinkMembrane.id, pinkMembrane)
catalog.set(mercury.id, mercury)
catalog.set(mitosis.id, mitosis)
catalog.set(eclipse.id, eclipse)
catalog.set(inkPlume.id, inkPlume)
catalog.set(junction.id, junction)
catalog.set(plunge.id, plunge)
catalog.set(section.id, section)
catalog.set(inversion.id, inversion)
catalog.set(rustle.id, rustle)
catalog.set(twice.id, twice)
catalog.set(doubleline.id, doubleline)
catalog.set(underskin.id, underskin)
catalog.set(ash.id, ash)
catalog.set(rind.id, rind)
catalog.set(arcflash.id, arcflash)
catalog.set(quicksilver.id, quicksilver)
catalog.set(floe.id, floe)
catalog.set(strain.id, strain)
catalog.set(opticglass.id, opticglass)
catalog.set(latemirrors.id, latemirrors)
catalog.set(hair.id, hair)
catalog.set(cinder.id, cinder)
catalog.set(wrongshade.id, wrongshade)
catalog.set(pillars.id, pillars)
catalog.set(merkaba.id, merkaba)
catalog.set(nineblades.id, nineblades)
catalog.set(fibonacci.id, fibonacci)
catalog.set(endlessknot.id, endlessknot)
catalog.set(openingvault.id, openingvault)
catalog.set(torusfield.id, torusfield)
catalog.set(manyhands.id, manyhands)
catalog.set(umbra.id, umbra)
catalog.set(atletikaVolt.id, atletikaVolt)
catalog.set(technoCube.id, technoCube)

// The synScene adapter also hosts our own .glsl scenes with beat and bass clocks.
const synFiles = import.meta.glob(['./syn/*.glsl', './own/*.glsl', '!./syn/preamble.glsl'], { query: '?raw', import: 'default', eager: true })
for (const [path, src] of Object.entries(synFiles)) {
  const id = path.slice('./'.length, -'.glsl'.length)
  try {
    const d = parseSyn(src as string, id)
    if (d.unsupported) throw new Error(`${id}: unsupported: ${d.unsupported}`) // fx/syn.test.ts keeps the bundled ones clean
    catalog.set(id, d)
  } catch (e) {
    console.error(e)
  }
}

// Transitions (design E7): a copied gl-transitions file names its Author and becomes `gl/<Name>`; ours `own/<stem>`.
const transitionFiles = import.meta.glob('./transitions/*.glsl', { query: '?raw', import: 'default', eager: true })
export const transitions: readonly string[] = Object.entries(transitionFiles).map(([path, src]) => {
  const name = path.slice('./transitions/'.length, -'.glsl'.length)
  const author = /^\/\/ Author: (.+)$/m.exec(src)?.[1]
  const def: ShaderDef = { id: `${author ? 'gl' : 'own'}/${name}`, name, kind: 'transition', credit: author ?? 'VeeJay Wizard', glsl: 300, passes: [], ...wrapTransition(src) }
  catalog.set(def.id, def)
  return def.id
})

// A toy's def and `#include` library: fx/toydef.ts (pure, so check.ts reads them without the natives).
export { lib, toyDef } from './toydef'
