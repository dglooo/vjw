import { memo, useState, useSyncExternalStore, type ReactNode } from 'react'
import { library, type Group, type Rotation } from '../library'
import { store } from '../store'

const GROUPS: readonly [Exclude<Group, 'all'>, string][] = [
  ['milk', 'MilkDrop'], ['ours', 'Свои'], ['vs2', 'vs2'], ['vs3', 'vs3'], ['camera', 'Камера'], ['mine', 'Мои'],
]

export function GroupOptions({ live = false }: { live?: boolean }) {
  return GROUPS.map(([id, name]) => <option key={id} value={live ? 'group:' + id : id}>
    {live ? 'Группа · ' + name : name}
  </option>)
}

/** The same recovery stays reachable when the editor covers the live bar. */
export function RotationFailure() {
  const [error, report] = useState<string | null>(null)
  if (library.loadError()) return <>
    {library.loadError()} <button onClick={() => location.reload()}>Перезагрузить страницу</button>
  </>
  return <>
    {error ?? library.rotationError()}
    <button onClick={() => { report(null); library.retryRotation() }}>Повторить</button>
    <button onClick={() => {
      if (confirm('Сбросить ротацию? Все списки и отметки «Только для сетов» будут удалены. Сцены снова станут общедоступными. Сеты сохранятся.'))
        report(library.resetRotation())
    }}>Сбросить ротацию</button>
  </>
}

export const RotationControls = memo(function RotationControls({ count, children }: { count: number; children?: ReactNode }) {
  const prefs = useSyncExternalStore(library.onChange, library.rotation)
  const armed = useSyncExternalStore(store.subscribe, () => store.getSnapshot().armedSet !== null)
  const [error, report] = useState<string | null>(null)
  const { lists, source, order } = prefs
  const named = lists.find(l => 'list:' + l.id === source)
  return <div className="rotation">
    <label>В эфире
      <select aria-label="В эфире" value={source} title={named?.name}
        onChange={e => report(library.setRotation({ ...prefs, source: e.target.value as Rotation['source'] }))}>
        <option value="all">Все</option>
        <option value="favourite">Избранное</option>
        {!named && source.startsWith('list:') && <option value={source} disabled>Список удалён</option>}
        {!!lists.length && <optgroup label="Мои списки">
          {lists.map(l => <option key={l.id} value={'list:' + l.id}>{l.name}</option>)}
        </optgroup>}
        <optgroup label="Группы"><GroupOptions live /></optgroup>
      </select>
    </label>
    <label>Порядок сцен
      <select aria-label="Порядок сцен" value={order}
        onChange={e => report(library.setRotation({ ...prefs, order: e.target.value as Rotation['order'] }))}>
        <option value="ordered">По порядку</option>
        <option value="shuffle">Вразброс</option>
      </select>
    </label>
    <div className="rotation-count">
      <span role="status">{count ? 'Доступно сцен · ' + count : 'Нет сцен в ротации'}</span>
      {children}
    </div>
    {armed && <strong>Идёт сет. Ротация продолжится после остановки сета.</strong>}
    {error && <span role="alert">{error}</span>}
  </div>
})
