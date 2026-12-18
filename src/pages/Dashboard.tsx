import { Link } from 'react-router-dom';
import { useData } from '../data/store';
import { alerts, eggStock, liveHens, productionOn, productionRate, productionSeries, report, monthlySeries, active, flockStart } from '../domain/calc';
import { fmtShort, monthName, monthStart, today, addDays } from '../domain/dates';
import { num, omr } from '../domain/money';
import { Kpi } from '../components/ui';

export default function Dashboard() {
  const d = useData();
  const t = today();
  const s = d.settings;
  const live = liveHens(d, t);
  const p = productionOn(d, t);
  const r = report(d, monthStart(t), t);
  const stock = eggStock(d, t);
  const deathsMonth = active(d.flock).filter((e) => (e.type === 'death' || e.type === 'cull') && e.date >= monthStart(t)).reduce((a, e) => a + e.count, 0);
  const series = productionSeries(d, t, 14);
  const max = Math.max(100, ...series.map((x) => x.total ?? 0), live);
  const scale = 150 / max;
  const target = (live * s.targetRate) / 100;
  const months = monthlySeries(d, t, 6).filter((m) => m.month >= monthStart(flockStart(d) ?? t));
  const mMax = Math.max(1, ...months.flatMap((m) => [m.revenue, m.costs]));
  const al = alerts(d, t);

  if (!flockStart(d))
    return (
      <div className="card" style={{ maxWidth: 640 }}>
        <h2>أهلاً بك</h2>
        <p style={{ lineHeight: 1.8 }}>ابدأ بتسجيل دفعة الدجاج من صفحة <Link to="/flock">القطيع</Link>، ثم سجّل شراء العلف وإنتاج كل يوم. يمكنك أيضاً تجربة النظام ببيانات تجريبية من <Link to="/settings">الإعدادات</Link>.</p>
      </div>
    );

  return (
    <>
      <div className="grid-kpi">
        <Kpi label="الدجاج الحي" value={live} hint={deathsMonth ? `نفوق/استبعاد ${deathsMonth} هذا الشهر` : 'لا نفوق هذا الشهر'} tone={deathsMonth ? 'bad' : undefined} />
        <Kpi label="بيض اليوم" value={p ? p.total : '—'} hint={p ? `نسبة الإنتاج ${productionRate(p.total, live).toFixed(1)}% · الهدف ${s.targetRate}%` : <Link to="/quick">لم يُسجَّل بعد — سجّل الآن</Link>} tone={p ? (productionRate(p.total, live) >= s.targetRate ? 'ok' : 'bad') : undefined} />
        <Kpi label="إنتاج الشهر" value={num(r.produced)} hint={`صالح ${num(r.good)} · تالف ${num(r.damaged)}`} />
        <Kpi label="المباع هذا الشهر" value={num(r.soldPacks, r.soldPacks % 1 ? 1 : 0)} unit="عبوة" hint={`${num(r.soldEggs)} بيضة`} />
        <Kpi label="مخزون البيض المتاح" value={num(stock)} hint={`= ${Math.floor(stock / s.packSize)} عبوات${stock % s.packSize ? ` + ${stock % s.packSize} بيضة` : ''}`} />
      </div>
      <div className="grid-kpi">
        <Kpi hero label={`صافي الربح التقديري (${monthName(t)})`} value={omr(r.netProfit)} unit="ر.ع" hint="تقديري — ليس ربحاً مضموناً" />
        <Kpi label="الإيرادات" value={omr(r.revenue + r.otherIncome)} unit="ر.ع" hint={r.dueTotal ? `منها آجل غير محصّل ${omr(r.dueTotal)}` : undefined} />
        <Kpi label="تكلفة العلف المستهلك" value={omr(r.feedCost)} unit="ر.ع" hint={`${num(r.feedKg, 1)} كجم`} />
        <Kpi label="المصروفات التشغيلية" value={omr(r.opex)} unit="ر.ع" hint={r.rent ? `منها إيجار ${omr(r.rent)}` : undefined} />
        <Kpi label="تكلفة البيضة / العبوة" value={(r.costPerEgg / 1000).toFixed(3)} unit="ر.ع" hint={`العبوة ${(r.costPerPack / 1000).toFixed(3)} ر.ع`} />
      </div>
      <div className="row">
        <div className="card" style={{ flex: '2 1 460px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
            <h2 style={{ margin: 0 }}>الإنتاج اليومي — آخر 14 يوماً</h2>
            <div className="sub">الخط المتقطع = المتوقع ({Math.round(target)} بيضة)</div>
          </div>
          <div className="bars">
            <div className="target" style={{ bottom: target * scale }} />
            {series.map((x) => (
              <div className="bar" key={x.date} title={x.rate ? `${x.rate.toFixed(1)}%` : 'لا يوجد تسجيل'}>
                {x.total ?? '—'}
                <i className={x.total !== null && x.total < target ? 'low' : ''} style={{ height: (x.total ?? 0) * scale }} />
              </div>
            ))}
          </div>
          <div style={{ display: 'flex', gap: 6, marginTop: 6 }}>
            {series.map((x) => <div key={x.date} style={{ flex: 1, textAlign: 'center', fontSize: 11, color: 'var(--muted)' }}>{x.date.slice(8)}</div>)}
          </div>
        </div>
        <div className="card" style={{ flex: '1 1 280px', display: 'flex', flexDirection: 'column', gap: 10 }}>
          <h2 style={{ margin: 0 }}>التنبيهات</h2>
          {al.length === 0 && <div className="alert info">لا توجد تنبيهات. كل شيء على ما يرام.</div>}
          {al.map((a, i) => (
            <Link key={i} to={a.to ?? '/'} className={`alert ${a.level}`}><b>{a.title}:</b> {a.text}</Link>
          ))}
        </div>
      </div>
      <div className="card">
        <h2>الإيرادات مقابل التكاليف حسب الشهر</h2>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {months.map((m) => (
            <div key={m.month} style={{ display: 'grid', gridTemplateColumns: '90px 1fr', gap: 10, alignItems: 'center', fontSize: 13 }}>
              <div>{monthName(m.month)}</div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
                <div className="hbar"><div className="tr"><i style={{ width: `${(m.revenue / mMax) * 100}%`, background: 'var(--yolk)' }} /></div><div className="v">{omr(m.revenue)}</div></div>
                <div className="hbar"><div className="tr"><i style={{ width: `${(m.costs / mMax) * 100}%` }} /></div><div className="v">{omr(m.costs)}</div></div>
              </div>
            </div>
          ))}
          <div className="sub">الأصفر = الإيرادات · الأخضر = العلف المستهلك + المصروفات التشغيلية · حتى {fmtShort(addDays(t, 0))}</div>
        </div>
      </div>
    </>
  );
}
