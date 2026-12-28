import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { director } from '../app'
import { library, type Group, type Mark, type Rotation, type View } from '../library'
import { store } from '../store'
import { Icon } from '../ui/Pop'
import { GroupOptions, RotationControls, RotationFailure } from '../ui/Rotation'
import { H, tiles, visible, W } from './tiles'

const VIEWS: readonly [View, string][] = [['all', 'Все'], ['favourite', '★ Избранное'], ['trash', '🗑️ Корзина'], ['rework', '🔧 Доработать']]
const MARKS: readonly [Mark, string, string][] = [
  ['favourite', '★', 'Избранное'],
  ['trash', '🗑️', 'В корзину. Сцена исчезнет из общего списка, избранного и автопилота'],
  ['rework', '🔧', 'На доработку. Сцена доступна в разделе «Доработать» и пропускается в автопилоте'],
]
const KEY = 'vjw.search' // sessionStorage: the search, kept over a reload
let rev = 0 // +1 per library change (a scene, a mark, the view), as Panel.tsx's
library.onChange(() => rev++)
let wait = 0 // the hover delay (S3.4): a tile moves after 150 ms under the pointer, at once on a click

// The tiles on screen bake first (S3.3).
const io = new IntersectionObserver((es) => {
  for (const e of es) {
    const id = (e.target as HTMLElement).dataset.id!
    if (e.isIntersecting) visible.add(id)
    else visible.delete(id)
  }
})

/** A tile's baked still (S3.3), once it lands; transparent over the name placeholder until then. Rows come bottom-up. */
export function Still({ id, observe = true }: { id: string; observe?: boolean }) {
  const img = useSyncExternalStore(tiles.onChange, () => tiles.get(id))
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    if (!observe) return
    const c = ref.current!
    io.observe(c)
    return () => {
      io.unobserve(c)
      visible.delete(id)
    }
  }, [id, observe])
  useEffect(() => {
    if (img) ref.current!.getContext('2d')!.putImageData(img, 0, 0)
  }, [img])
  return <canvas ref={ref} data-id={id} width={W} height={H} />
}

type SceneList = Rotation['lists'][number]
const toggle = (ids: readonly string[], id: string) => ids.includes(id) ? ids.filter(x => x !== id) : [...ids, id]

/** Only an explicit change to «В эфире» selects a source. This editor always leaves the catalog searchable. */
function Lists({ list, select, save, remove }: {
  list?: SceneList
  select(id: string): void
  save(lists: Rotation['lists']): boolean
  remove(id: string): void
}) {
  const { lists, source } = library.rotation()
  const [name, type] = useState('')
  const [renaming, rename] = useState(false)
  const input = useRef<HTMLInputElement>(null)
  const members = list?.ids.filter(library.isPublic) ?? []
  function choose(id: string) {
    rename(false)
    type('')
    select(id)
  }
  function submit() {
    if (renaming && list) {
      if (save(lists.map(l => l === list ? { ...l, name } : l))) choose(list.id)
    } else {
      const id = crypto.randomUUID()
      if (save([...lists, { id, name, ids: [] }])) choose(id)
    }
  }
  function drop(item: SceneList) {
    const active = source === 'list:' + item.id
    if (!confirm('Удалить список «' + item.name + '»?' + (active ? ' Ротация останется пустой до выбора другого списка.' : ''))) return
    const rest = lists.filter(l => l !== item)
    if (save(rest)) choose(rest[0]?.id ?? '')
  }
  return <div className="lists">
    <form onSubmit={e => { e.preventDefault(); submit() }} onKeyDown={e => {
      if (e.key === 'Escape' && renaming && list) choose(list.id)
    }}>
      <input ref={input} aria-label="Название списка" placeholder="Название списка" value={name} onChange={e => type(e.target.value)} />
      {renaming ? <>
        <button aria-label="Сохранить название">Сохранить</button>
        <button type="button" aria-label="Отмена" title="Отмена" onClick={() => choose(list!.id)}>×</button>
      </> : <button aria-label="Создать список">Создать список</button>}
    </form>
    {list && <>
      <div>
        <select aria-label="Список сцен" value={list.id} title={list.name} onChange={e => choose(e.target.value)}>
          {lists.map(l => <option key={l.id} value={l.id}>{l.name}</option>)}
        </select>
        <button aria-label="Переименовать список" title="Переименовать список" onClick={() => {
          type(list.name)
          rename(true)
          requestAnimationFrame(() => input.current?.select())
        }}>✎</button>
        <button aria-label="Удалить список" title="Удалить список" onClick={() => drop(list)}>×</button>
      </div>
      <div className="member-count">Состав · {members.length}</div>
      {members.length ? <ol aria-label="Состав списка">
        {members.map(id => {
          const title = library.get(id)!.name
          return <li key={id}>
            <span title={title}>{title}</span>
            <button aria-label={'Убрать ' + title + ' из списка'} title="Убрать из списка" onClick={() => remove(id)}>×</button>
          </li>
        })}
      </ol> : <span>Нажмите «В список» под нужными сценами.</span>}
    </>}
  </div>
}

/** The public picker, private restore view and live controls share one library subscription. */
export function Library() {
  useSyncExternalStore(library.onChange, () => rev)
  const playing = useSyncExternalStore(store.subscribe, () => store.getSnapshot().edited)
  const live = useSyncExternalStore(store.subscribe, () => store.getSnapshot().camLive)
  const points = useSyncExternalStore(store.subscribe, () => store.getSnapshot().camPoints)
  useEffect(() => tiles.want(library.publicScenes().map((d) => ({ id: d.id, scene: d }))))
  useEffect(() => () => {
    clearTimeout(wait)
    tiles.pause()
  }, []) // the editor closes
  const [text, setText] = useState(() => sessionStorage.getItem(KEY) ?? '')
  const [personal, showPrivate] = useState(false)
  const [manager, manage] = useState<string | null>(null)
  const [error, report] = useState<string | null>(null)
  if (!library.ready() || library.rotationError()) return <aside className="library" aria-label="Библиотека сцен">
    {library.loadError() || library.rotationError()
      ? <div className="lists" role="alert"><RotationFailure /></div>
      : 'Загрузка библиотеки…'}
  </aside>
  const prefs = library.rotation()
  const list = prefs.lists.find(l => l.id === manager)
  function choose(id: string | null) {
    report(null)
    manage(id)
  }
  function write(next: Partial<Rotation>) {
    const message = library.setRotation({ ...prefs, ...next })
    report(message)
    return !message
  }
  function membership(id: string) {
    if (!list || !library.isPublic(id)) return
    write({ lists: prefs.lists.map(l => l === list ? { ...l, ids: toggle(l.ids, id) } : l) })
  }
  const view = library.view()
  const marks = library.marks()
  const t = text.trim().toLowerCase()
  const shown = (personal ? library.privateScenes() : library.publicListed(view)).filter(d => d.name.toLowerCase().includes(t))
  const rotation = new Set(library.pool(live, points))
  return (
    <aside className="library" aria-label="Библиотека сцен" onKeyDown={e => {
      const field = e.target
      if (!(field instanceof HTMLInputElement || field instanceof HTMLSelectElement)) return
      e.stopPropagation()
      if (e.key === 'Escape' && !(field instanceof HTMLInputElement && field.type === 'search' && field.value)) field.blur()
    }}>
      <div className="top">
        <RotationControls count={rotation.size}>
          <button className="lists-toggle" aria-expanded={manager !== null} onClick={() => {
            const current = prefs.lists.find(l => 'list:' + l.id === prefs.source)
            choose(manager === null ? current?.id ?? prefs.lists[0]?.id ?? '' : null)
          }}><Icon name="list" />Списки</button>
        </RotationControls>
        {manager !== null && <Lists list={list} select={choose} save={lists => write({ lists })} remove={membership} />}
        {error && <span role="alert">{error}</span>}
        <div className="catalog-head">
          <strong>Каталог</strong>
          <select aria-label="Группа сцен" title="Фильтр каталога. Для показа группы выберите её в «В эфире»."
            disabled={personal} value={personal ? 'all' : library.group()} onChange={e => library.setGroup(e.target.value as Group)}>
            <option value="all">Все группы</option>
            <GroupOptions />
          </select>
        </div>
        <div className="chips">
          {VIEWS.map(([v, label]) => (
            <button key={v} aria-pressed={!personal && view === v} onClick={() => { showPrivate(false); library.setView(v) }}>
              {label}
            </button>
          ))}
          <button aria-pressed={personal} title="Показать закрытые сцены и вернуть их в каталог"
            onClick={() => showPrivate(!personal)}><Icon name="lock" />Только для сетов</button>
        </div>
        <input
          type="search"
          aria-label="Поиск сцен"
          placeholder="Поиск по имени"
          value={text}
          onChange={(e) => {
            setText(e.target.value)
            sessionStorage.setItem(KEY, e.target.value)
          }}
        />
      </div>
      {shown.length === 0 && <p className="hint">{t ? 'Ничего не найдено' : personal ? 'Замок на карточке оставит сцену только для сетов.' : 'Сцен нет'}</p>}
      <ul onClickCapture={e => { if (e.detail > 1) e.stopPropagation() }}>
        {shown.map((d) => personal ? (
          <li key={d.id} className="restore">
            <span title={d.name}><Icon name="lock" />{d.name}</span>
            <button aria-label="Вернуть в каталог" title="Вернуть в каталог и прежние списки"
              onClick={() => write({ privateIds: toggle(prefs.privateIds, d.id) })}>Вернуть в каталог</button>
          </li>
        ) : (
          <li
            key={d.id}
            className={`${rotation.has(d.id) ? '' : 'off '}${d.id === playing ? 'on' : ''}` || undefined}
            onPointerEnter={() => (wait = window.setTimeout(() => tiles.hover(d.id), 150))}
            onPointerLeave={() => {
              clearTimeout(wait)
              tiles.hover(null)
            }}
          >
            <button className="pick" title={rotation.has(d.id) ? d.name : `${d.name} · вне автопилота`} onClick={() => {
                if (director.cut(d.id)) tiles.hover(d.id)
              }}
            >
              <Still id={d.id} />
              <span>{d.name}</span>
            </button>
            <span className="marks">
              <button className="private" aria-label="Только для сетов" aria-pressed={false}
                title="Оставить только для сетов · убрать из всех общих списков и автосмены"
                onClick={() => {
                  clearTimeout(wait)
                  tiles.hover(null)
                  write({ privateIds: toggle(prefs.privateIds, d.id) })
                }}><Icon name="unlock" /></button>
              {MARKS.map(([m, icon, label]) => {
                const on = marks[m].has(d.id)
                return (
                  <button key={m} aria-pressed={on} aria-label={label} title={label} onClick={() => library.mark(m, d.id, !on)}>
                    {icon}
                  </button>
                )
              })}
            </span>
            {list && <button className="membership" aria-label="В список" aria-pressed={list.ids.includes(d.id)}
              title={(list.ids.includes(d.id) ? 'Убрать из списка «' : 'Добавить в список «') + list.name + '»'}
              onClick={() => membership(d.id)}>
              {list.ids.includes(d.id) ? '✓ В списке' : '+ В список'}
            </button>}
          </li>
        ))}
      </ul>
    </aside>
  )
}
