import { BarChart, GroupedBarChart, LineChart, StackedAreaChart } from '@startupjafari/charts';
import { Eye, Hand, Keyboard, Pause, Play, Shuffle, StepForward, ZoomIn } from 'lucide-react';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { months, rng } from '../data';
import { defineCards, useCards, useLang, useT, useText, type L } from '../i18n';
import { useAnimation } from '../context';
import { Hint, ScenePage } from '../scene-page';
import { Button } from '../../ui/button';
import { ChartCard, CardGrid, Readout } from '../../ui/chart-card';
import { Kbd } from '../../ui/kbd';

/**
 * Motion: what animates is the view — x range, value range, series presence and the values
 * themselves — never the drawn shapes, so a drag follows the pointer, the value axis glides
 * after it and points keep their dates.
 */

const DAY = 864e5;
const YEAR = Date.UTC(2025, 0, 1);
const iso = (t: number) => new Date(t).toISOString().slice(0, 10);

// A year of daily visits: quiet summer, busy autumn, so the value axis has to travel.
const year = (() => {
  const r = rng(11);
  return Array.from({ length: 365 }, (_, i) => {
    const season = Math.max(0, Math.sin(((i - 170) / 365) * 2 * Math.PI));
    const visits = Math.round(80 + season * 820 + r() * 60 + (i % 7 < 5 ? 40 : 0));
    return { date: iso(YEAR + i * DAY), visits, signups: Math.round(visits / 7 + r() * 10) };
  });
})();
const range = (from: string, to: string) =>
  [Date.parse(`${from}T00:00:00Z`), Date.parse(`${to}T00:00:00Z`)] as const;
const PRESETS = {
  july: range('2025-07-01', '2025-07-31'),
  autumn: range('2025-09-01', '2025-11-30'),
};

// Live: one reading a second, the last 40 kept.
const LIVE_STEP = 1000;
const LIVE_START = Date.UTC(2025, 8, 1, 9, 0, 0);
function reading(i: number, previous: number, r: () => number) {
  return {
    time: LIVE_START + i * LIVE_STEP,
    load: Math.max(5, Math.min(95, Math.round(previous + (r() - 0.5) * 18))),
  };
}

// New data: four weeks of daily values; "next week" drops the first seven days.
function weeks(start: number, seed: number) {
  const r = rng(seed);
  return Array.from({ length: 28 }, (_, i) => ({
    date: iso(YEAR + (start + i) * DAY),
    students: Math.round(120 + Math.sin((start + i) / 4) * 40 + r() * 30),
    teachers: Math.round(40 + Math.cos((start + i) / 5) * 15 + r() * 10),
  }));
}

const r2 = rng(5);
const faculties = ['Engineering', 'Medicine', 'Law', 'Arts'] as const;
const quarters = months.map((month, i) => ({
  month,
  Engineering: Math.round(300 + i * 12 + r2() * 60),
  Medicine: Math.round(220 + Math.sin(i / 2) * 60 + r2() * 40),
  Law: Math.round(120 + r2() * 50),
  Arts: Math.round(80 + i * 6 + r2() * 30),
}));
const groups = months.slice(0, 6).map((month) => ({
  month,
  lectures: Math.round(40 + r2() * 30),
  labs: Math.round(20 + r2() * 25),
  exams: Math.round(5 + r2() * 12),
}));
// Two years of growth: the first months are small, the value axis follows the window.
const growth = Array.from({ length: 24 }, (_, i) => ({
  month: `${months[i % 12]} ${i < 12 ? 24 : 25}`,
  users: Math.round(20 + i * i * 1.6 + r2() * 25),
}));

const CARDS = defineCards({
  en: {
    zoom: {
      title: 'Zoom and pan: the value axis catches up',
      description:
        'Drag and pinch move x with the pointer; the value axis glides to the visible data, ticks fading in and out as they ride along. Presets animate both axes.',
    },
    live: {
      title: 'Live data',
      description:
        'A reading every second: the line slides left as one piece instead of every point jumping to its neighbour’s value.',
    },
    data: {
      title: 'New data: points keep their dates',
      description:
        'New values morph in place; the next week slides in from the right while shared days stay put.',
    },
    stack: {
      title: 'Stacked areas: hiding a series',
      description:
        'Click a legend item: its layer fades and collapses, the layers above settle down and the axis rescales with them.',
    },
    groups: {
      title: 'Grouped bars: hiding a series',
      description: 'The hidden series narrows away; its neighbours widen into the space it leaves.',
    },
    window: {
      title: 'Category window',
      description:
        'Whole months slide in and out of the window; the value axis follows the months you look at.',
    },
  },
  ru: {
    zoom: {
      title: 'Масштаб и сдвиг: ось значений догоняет',
      description:
        'Перетаскивание и щипок двигают X вместе с указателем; ось значений плавно подстраивается под видимые данные, деления едут вместе со шкалой и проявляются или гаснут. Пресеты анимируют обе оси.',
    },
    live: {
      title: 'Живые данные',
      description:
        'Новое значение каждую секунду: линия целиком уезжает влево, а не каждая точка прыгает к значению соседки.',
    },
    data: {
      title: 'Новые данные: точки держатся своих дат',
      description:
        'Новые значения перетекают на месте; следующая неделя въезжает справа, а общие дни остаются где были.',
    },
    stack: {
      title: 'Области с накоплением: скрытие серии',
      description:
        'Щёлкните пункт легенды: слой гаснет и схлопывается, верхние слои опускаются, а ось перестраивается вместе с ними.',
    },
    groups: {
      title: 'Сгруппированные столбцы: скрытие серии',
      description: 'Скрытая серия сужается до нуля, соседние столбцы расширяются на её место.',
    },
    window: {
      title: 'Окно категорий',
      description:
        'Целые месяцы въезжают в окно и выезжают из него; ось значений следует за месяцами, которые вы смотрите.',
    },
  },
  kk: {
    zoom: {
      title: 'Масштаб және жылжыту: мәндер осі ілеседі',
      description:
        'Сүйреу мен шымшу X-ті меңзермен бірге жылжытады; мәндер осі көрінетін деректерге бірқалыпты бейімделеді, бөліктер шкаламен бірге жылжып, пайда болады не сөнеді. Дайын баптаулар екі осьті де анимациялайды.',
    },
    live: {
      title: 'Тірі деректер',
      description:
        'Әр секунд сайын жаңа мән: әр нүкте көршісінің мәніне секірмей, сызық тұтасымен солға жылжиды.',
    },
    data: {
      title: 'Жаңа деректер: нүктелер өз күндерінде қалады',
      description:
        'Жаңа мәндер орнында ауысады; келесі апта оңнан кіреді, ортақ күндер орнында қалады.',
    },
    stack: {
      title: 'Жинақталған аймақтар: серияны жасыру',
      description:
        'Шартты белгіні басыңыз: оның қабаты сөніп, жиырылады, жоғарғы қабаттар төмен түседі, ось солармен бірге қайта құрылады.',
    },
    groups: {
      title: 'Топталған бағаналар: серияны жасыру',
      description: 'Жасырылған серия жіңішкеріп жоғалады, көршілері оның орнына кеңейеді.',
    },
    window: {
      title: 'Санаттар терезесі',
      description:
        'Толық айлар терезеге кіріп-шығады; мәндер осі сіз қарап тұрған айларға ілеседі.',
    },
  },
});

interface MotionText {
  wheel: (mod: ReactNode) => ReactNode;
  drag: string;
  keyboard: (keys: ReactNode) => ReactNode;
  legend: string;
  july: string;
  autumn: string;
  wholeYear: string;
  pause: string;
  resume: string;
  newValues: string;
  nextWeek: string;
  firstHalf: string;
  lastHalf: string;
  allMonths: string;
  visible: string;
  readings: string;
}

const TEXT: L<MotionText> = {
  en: {
    wheel: (mod) => <>{mod} + wheel zooms</>,
    drag: 'Drag pans a zoomed chart',
    keyboard: (keys) => <>Focused: {keys} zoom with animation</>,
    legend: 'Click legend items to hide series',
    july: 'July',
    autumn: 'Autumn',
    wholeYear: 'Whole year',
    pause: 'Pause',
    resume: 'Resume',
    newValues: 'New values',
    nextWeek: 'Next week',
    firstHalf: 'First 6 months',
    lastHalf: 'Last 6 months',
    allMonths: 'All months',
    visible: 'Visible',
    readings: 'Readings',
  },
  ru: {
    wheel: (mod) => <>{mod} + колесо — масштаб</>,
    drag: 'Перетаскивание сдвигает увеличенный график',
    keyboard: (keys) => <>В фокусе: {keys} — масштаб с анимацией</>,
    legend: 'Щёлкните пункт легенды, чтобы скрыть серию',
    july: 'Июль',
    autumn: 'Осень',
    wholeYear: 'Весь год',
    pause: 'Пауза',
    resume: 'Продолжить',
    newValues: 'Новые значения',
    nextWeek: 'Следующая неделя',
    firstHalf: 'Первые 6 месяцев',
    lastHalf: 'Последние 6 месяцев',
    allMonths: 'Все месяцы',
    visible: 'Видно',
    readings: 'Показаний',
  },
  kk: {
    wheel: (mod) => <>{mod} + дөңгелек — масштаб</>,
    drag: 'Үлкейтілген графикті сүйреу жылжытады',
    keyboard: (keys) => <>Фокуста: {keys} — анимациямен масштаб</>,
    legend: 'Серияны жасыру үшін шартты белгіні басыңыз',
    july: 'Шілде',
    autumn: 'Күз',
    wholeYear: 'Бүкіл жыл',
    pause: 'Кідірту',
    resume: 'Жалғастыру',
    newValues: 'Жаңа мәндер',
    nextWeek: 'Келесі апта',
    firstHalf: 'Алғашқы 6 ай',
    lastHalf: 'Соңғы 6 ай',
    allMonths: 'Барлық айлар',
    visible: 'Көрінеді',
    readings: 'Көрсеткіштер',
  },
};

const MOD = (
  <>
    <Kbd>Ctrl</Kbd>/<Kbd>⌘</Kbd>
  </>
);

function Presets({ children }: { children: ReactNode }) {
  return <span className="flex flex-wrap items-center gap-2">{children}</span>;
}

function Preset({ onClick, children }: { onClick: () => void; children: ReactNode }) {
  return (
    <Button variant="outline" size="sm" onClick={onClick}>
      {children}
    </Button>
  );
}

export function Motion() {
  const t = useT();
  const text = useText(TEXT);
  const card = useCards(CARDS);
  const { lang } = useLang();
  const animation = useAnimation();
  const motion = animation ? { duration: 260 } : false;

  const [domain, setDomain] = useState<readonly [number, number] | null>(null);
  const day = useMemo(
    () => new Intl.DateTimeFormat(lang, { day: 'numeric', month: 'short', timeZone: 'UTC' }),
    [lang],
  );

  const [live, setLive] = useState(() => {
    const r = rng(3);
    const out = [reading(0, 50, r)];
    for (let i = 1; i < 40; i++) out.push(reading(i, out[i - 1]!.load, r));
    return { rows: out, next: 40, r };
  });
  const [running, setRunning] = useState(true);
  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => {
      setLive((s) => {
        const last = s.rows[s.rows.length - 1]!;
        return {
          ...s,
          rows: [...s.rows.slice(1), reading(s.next, last.load, s.r)],
          next: s.next + 1,
        };
      });
    }, LIVE_STEP);
    return () => clearInterval(id);
  }, [running]);

  const [week, setWeek] = useState({ start: 0, seed: 1 });
  const fresh = useMemo(() => weeks(week.start, week.seed), [week]);

  const [monthWindow, setMonthWindow] = useState<readonly [number, number] | null>(null);

  return (
    <ScenePage
      scene="motion"
      hints={
        <>
          <Hint icon={ZoomIn}>{text.wheel(MOD)}</Hint>
          <Hint icon={Hand}>{text.drag}</Hint>
          <Hint icon={Eye}>{text.legend}</Hint>
          <Hint icon={Keyboard}>
            {text.keyboard(
              <>
                <Kbd>+</Kbd>
                <Kbd>−</Kbd>
                <Kbd>0</Kbd>
              </>,
            )}
          </Hint>
        </>
      }
    >
      <CardGrid>
        <ChartCard
          {...card('zoom')}
          wide
          footer={
            <>
              <Presets>
                <span className="text-muted-foreground">{t.controls.presets}</span>
                <Preset onClick={() => setDomain(PRESETS.july)}>{text.july}</Preset>
                <Preset onClick={() => setDomain(PRESETS.autumn)}>{text.autumn}</Preset>
                <Preset onClick={() => setDomain(null)}>{text.wholeYear}</Preset>
              </Presets>
              <Readout label={text.visible}>
                <output>
                  {domain ? `${day.format(domain[0])} – ${day.format(domain[1])}` : t.readout.full}
                </output>
              </Readout>
            </>
          }
        >
          <LineChart
            data={year}
            xKey="date"
            series={[
              { key: 'visits', label: 'Visits' },
              { key: 'signups', label: 'Sign-ups' },
            ]}
            zoom
            xDomain={domain}
            onXDomainChange={setDomain}
            animation={motion}
            height={300}
          />
        </ChartCard>

        <ChartCard
          {...card('live')}
          footer={
            <>
              <Button variant="outline" size="sm" onClick={() => setRunning((r) => !r)}>
                {running ? <Pause aria-hidden /> : <Play aria-hidden />}
                {running ? text.pause : text.resume}
              </Button>
              <Readout label={text.readings}>
                <output>{live.next}</output>
              </Readout>
            </>
          }
        >
          <LineChart
            data={live.rows}
            incremental
            xKey="time"
            yKey="load"
            label="Load, %"
            xAxis={{ type: 'time', utc: true }}
            yAxis={{ min: 0, max: 100 }}
            animation={motion}
            height={240}
          />
        </ChartCard>

        <ChartCard
          {...card('data')}
          footer={
            <Presets>
              <Preset onClick={() => setWeek((w) => ({ ...w, seed: w.seed + 1 }))}>
                <Shuffle aria-hidden />
                {text.newValues}
              </Preset>
              <Preset onClick={() => setWeek((w) => ({ start: w.start + 7, seed: w.seed }))}>
                <StepForward aria-hidden />
                {text.nextWeek}
              </Preset>
            </Presets>
          }
        >
          <LineChart
            data={fresh}
            xKey="date"
            series={[
              { key: 'students', label: 'Students' },
              { key: 'teachers', label: 'Teachers' },
            ]}
            dots
            animation={motion}
            height={240}
          />
        </ChartCard>

        <ChartCard {...card('stack')}>
          <StackedAreaChart
            data={quarters}
            xKey="month"
            series={faculties.map((key) => ({ key, label: key }))}
            animation={motion}
            height={240}
          />
        </ChartCard>

        <ChartCard {...card('groups')}>
          <GroupedBarChart
            data={groups}
            xKey="month"
            series={[
              { key: 'lectures', label: 'Lectures' },
              { key: 'labs', label: 'Labs' },
              { key: 'exams', label: 'Exams' },
            ]}
            animation={motion}
            height={240}
          />
        </ChartCard>

        <ChartCard
          {...card('window')}
          footer={
            <Presets>
              <Preset onClick={() => setMonthWindow([0, 5])}>{text.firstHalf}</Preset>
              <Preset onClick={() => setMonthWindow([18, 23])}>{text.lastHalf}</Preset>
              <Preset onClick={() => setMonthWindow(null)}>{text.allMonths}</Preset>
            </Presets>
          }
        >
          <BarChart
            data={growth}
            xKey="month"
            yKey="users"
            zoom
            categoryRange={monthWindow}
            onCategoryRangeChange={setMonthWindow}
            animation={motion}
            height={240}
          />
        </ChartCard>
      </CardGrid>
    </ScenePage>
  );
}
