export const sourceGroupsRu: Readonly<Record<string, string>> = {
  levels: 'Уровни', drums: 'Ударные', bass: 'Бас', arrangement: 'Структура трека', melody: 'Мелодия',
  timing: 'Ритм', camera: 'Камера', hands: 'Руки', face: 'Лицо', custom: 'Свои полосы', band: 'Спектр',
  'donor levels': 'Уровни vs2', 'donor hits': 'Удары vs2', 'donor presence': 'Присутствие vs2',
  'donor macros': 'Макросы vs2', 'donor beat': 'Ритм vs2',
}

const sourcesRu: Readonly<Record<string, string>> = {
  bass: 'Низкие', mid: 'Средние', treb: 'Высокие', kick: 'Бочка', snare: 'Малый', hats: 'Хэты',
  kickAccent: 'Акцент бочки', sub: 'Саб-бас', reese: 'Reese', wobble: 'Пульсация баса',
  wobbleDepth: 'Глубина пульсации', reeseLevel: 'Уровень Reese', subBody: 'Плотность саба', reeseBody: 'Плотность Reese',
  onset: 'Атака звука', beat: 'Доля', bar: 'Такт', lfo: 'Генератор (LFO)', confidence: 'Уверенность в ритме',
  build: 'Билдап', drop: 'Дроп', energy: 'Энергия', tonal: 'Тональность', pitch: 'Высота тона', voice: 'Голос',
  presence: 'Человек в кадре', hands: 'Руки в кадре', face: 'Лицо в кадре', handLX: 'Левая рука X', handLY: 'Левая рука Y',
  handRX: 'Правая рука X', handRY: 'Правая рука Y', pinchL: 'Щипок слева', pinchR: 'Щипок справа',
  gripL: 'Хват слева', gripR: 'Хват справа', spread: 'Размах рук', headX: 'Голова X', headY: 'Голова Y',
  headSize: 'Размер головы', mouthOpen: 'Раскрытие рта',
}

export const sourceLabel = (id: string) => Object.hasOwn(sourcesRu, id) ? sourcesRu[id] : id

const paramsRu: Readonly<Record<string, string>> = {
  opacity: 'Прозрачность', 'layer speed': 'Скорость слоя', res: 'Разрешение',
  speed: 'Скорость', scale: 'Масштаб', zoom: 'Масштаб', rot: 'Поворот', rotation: 'Поворот', rotate: 'Поворот',
  width: 'Ширина', height: 'Высота', size: 'Размер', spacing: 'Расстояние', radius: 'Радиус', round: 'Скругление',
  color: 'Цвет', colour: 'Цвет', fill: 'Заливка', tint: 'Оттенок', hue: 'Тон', hueStep: 'Шаг тона',
  saturation: 'Насыщенность', sat: 'Насыщенность', contrast: 'Контраст', exposure: 'Экспозиция',
  bloom: 'Свечение', glow: 'Свечение', vignette: 'Виньетка', gain: 'Усиление', grain: 'Зерно',
  text: 'Текст', font: 'Шрифт', 'dj name (all)': 'Имя DJ (общее)', mode: 'Режим', layout: 'Раскладка',
  shape: 'Форма', mirror: 'Отразить', phase: 'Фаза', count: 'Количество', density: 'Плотность',
  drift: 'Дрейф', orbit: 'Орбита', spin: 'Вращение', pulse: 'Пульс', jump: 'Прыжок', fit: 'Заполнение',
  fade: 'Затухание', decay: 'Затухание', spread: 'Разброс', depth: 'Глубина', wave: 'Волна',
  trail: 'Шлейф', curl: 'Завихрение', ring: 'Кольцо', rings: 'Кольца', source: 'Источник',
  steps: 'Шаги', level: 'Уровень', kick: 'Бочка', snare: 'Малый', hats: 'Хэты', bass: 'Бас', treb: 'Высокие',
  mid: 'Средние', hold: 'Удержание', build: 'Билдап', drop: 'Дроп', hit: 'Удар', burst: 'Импульс',
  move: 'Сдвиг', 'corner radius': 'Радиус углов', 'line width': 'Ширина линии', 'line + glow': 'Линия и свечение',
  'fill (alpha 0: none)': 'Заливка (α 0 — выкл.)', 'tint (alpha: amount)': 'Оттенок (сила по α)',
  'crop zoom': 'Масштаб кадра', 'eye zoom': 'Масштаб глаз', 'eye spacing': 'Расстояние между глазами',
  'eye center x': 'Центр глаз X', 'eye line y': 'Линия глаз Y', 'eye x': 'Глаз X', 'eye y': 'Глаз Y',
  'camera energy': 'Энергия камеры', 'camera motion': 'Движение в кадре', 'ai camera': 'Камера с ИИ',
  'hold (bars)': 'Удержание (такты)', 'slit width': 'Ширина прорезей', 'manual framing': 'Кадр вручную',
  phosphor: 'Цвет люминофора', glyphsize: 'Размер символов', velocity: 'Скорость', grille: 'Решётка',
  arc: 'Цвет дуги', corona: 'Цвет ореола', rimwidth: 'Ширина контура', detail: 'Детализация',
  pressure: 'Давление', phrase: 'Фраза', surge: 'Всплеск', snap: 'Рывок',
  contour: 'Контур', mask: 'Маска', cut: 'Срез', reply: 'Отклик', 'generated gaze': 'Взгляд из портрета',
  'gaze score': 'Режим взгляда', 'circuit journey': 'Путь по схеме', 'scale size': 'Размер чешуек',
  'rails + torrent': 'Линии и поток', 'eye reflection': 'Отражение глаза', 'face response': 'Реакция на лицо',
  'macro zoom': 'Крупный план', 'crack detail': 'Детали трещин',
  rhythm: 'Ритм', triangle: 'Треугольник', look: 'Обработка', geometry: 'Геометрия',
}

export function paramLabel(label: string) {
  const key = label.toLowerCase()
  return Object.hasOwn(paramsRu, key) ? paramsRu[key] : label
}

export const directionModeLabel = {
  Manual: 'Вручную', Preroll: 'Подготовка', Armed: 'Ожидание старта', Take: 'Дубль',
  Held: 'Остановлено', Return: 'Возврат', Travel: 'Переход',
} as const
