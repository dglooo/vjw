// Stage S (design_gpu_engine C3 rule 2, rev 3 C16): the boot plan after a WebGL context loss, pure. The app never
// replays a suspect: the boot marks them rework, parks the draft and starts on the playlist (S.3 applies the plan).
import type { SceneDoc, SceneId } from './doc'
import { isBuiltin } from './library'

/** localStorage `vjw.lost`, written by the loss handler before its reload: the scenes on stage, the user scene whose
 *  create or `warm()` compile was unfinished (the one-key marker), and the document of an unsaved draft among them. */
export interface Lost { stage: SceneId[]; flight?: SceneId; draft?: SceneDoc }
/** The `rework` marks to set, the draft for `parked` (aidb.ts), the list's view (Rework would rotate the marked
 *  scenes), and the notice that names them. */
export interface Plan { marks: SceneId[]; park?: SceneDoc; view: 'all'; notice: string }

/** The suspects are the scenes on stage plus at most one user scene in flight; a built-in that was only being warmed
 *  never is. Only a stored scene takes a mark (`lib`: the loaded library); an unsaved draft is parked instead. */
export function restorePlan(lost: Lost, lib: { get(id: SceneId): SceneDoc | undefined }): Plan {
  const flight = lost.flight !== undefined && !isBuiltin(lost.flight) ? [lost.flight] : []
  const marks = [...new Set([...lost.stage, ...flight])].filter((id) => lib.get(id))
  const notice = [
    'Графика перезапустилась после сбоя видеокарты.',
    marks.length ? `На доработку: ${marks.map((id) => lib.get(id)!.name).join(', ')}.` : '',
    lost.draft ? `Черновик отложен: ${lost.draft.name}.` : '',
  ]
  return { marks, park: lost.draft, view: 'all', notice: notice.filter(Boolean).join(' ') }
}
