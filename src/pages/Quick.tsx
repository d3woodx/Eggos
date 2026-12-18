import { useRef, useState } from 'react';
import { store, useData } from '../data/store';
import { liveHens, productionOn, productionRate } from '../domain/calc';
import { today } from '../domain/dates';
import { int, normalizeDigits, toast } from '../components/ui';
import './quick.css';

type K = 'total' | 'damaged' | 'internal';
const LABELS: Record<K, string> = { total: 'إجمالي البيض', damaged: 'مكسور / تالف', internal: 'استهلاك داخلي' };

export default function Quick() {
  const d = useData();
  const t = today();
  const [v, setV] = useState<Record<K, number>>({ total: 0, damaged: 0, internal: 0 });
  const [n, setN] = useState(0);
  const [sound, setSound] = useState(() => localStorage.getItem('eggos:sound') !== 'off');
  const ctx = useRef<AudioContext | null>(null);
  const live = liveHens(d, t);
  const rec = productionOn(d, t);
  const dayTotal = (rec?.total ?? 0) + v.total;
  const sellable = Math.max(0, v.total - v.damaged - v.internal);
  const eggsInNest = Math.min(5, Math.max(1, Math.ceil((rec?.total ?? 0) / 20)));

  const cluck = () => {
    if (!sound) return;
    const C = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!C) return;
    const a = ctx.current ?? (ctx.current = new C());
    if (a.state === 'suspended') void a.resume();
    const t0 = a.currentTime;
    const note = (at: number, f1: number, f2: number, dur: number, vol: number, q: number) => {
      const o = a.createOscillator(), g = a.createGain(), bp = a.createBiquadFilter(), lfo = a.createOscillator(), lg = a.createGain();
      o.type = 'sawtooth'; bp.type = 'bandpass'; bp.frequency.value = q; bp.Q.value = 3;
      o.frequency.setValueAtTime(f1, at); o.frequency.exponentialRampToValueAtTime(f2, at + dur);
      lfo.frequency.value = 38; lg.gain.value = 40; lfo.connect(lg); lg.connect(o.frequency);
      g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(vol, at + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
      o.connect(bp); bp.connect(g); g.connect(a.destination);
      o.start(at); lfo.start(at); o.stop(at + dur + 0.03); lfo.stop(at + dur + 0.03);
    };
    note(t0, 560, 380, 0.1, 0.5, 1200);
    note(t0 + 0.15, 580, 390, 0.1, 0.5, 1200);
    note(t0 + 0.3, 600, 400, 0.1, 0.5, 1200);
    note(t0 + 0.5, 750, 1150, 0.22, 0.6, 1600);
    note(t0 + 0.72, 1150, 620, 0.35, 0.5, 1500);
  };

  const add = () => {
    if (!v.total) return toast('أدخل عدد البيض أولاً');
    if (v.damaged + v.internal > v.total) return toast('التالف + الداخلي أكبر من الإجمالي');
    cluck();
    const merged = { total: (rec?.total ?? 0) + v.total, broken: (rec?.broken ?? 0) + v.damaged, dirty: rec?.dirty ?? 0, internal: (rec?.internal ?? 0) + v.internal };
    if (rec) store.cancel('production', rec.id, 'دمج مع إضافة جديدة لنفس اليوم');
    store.add('production', { date: t, ...merged, notes: rec?.notes }, `إضافة ${v.total} بيضة (المجموع ${merged.total})`);
    setN(n + 1);
    setV({ total: 0, damaged: 0, internal: 0 });
    toast(`تمت إضافة ${v.total} بيضة — مجموع اليوم ${merged.total}`);
  };

  const toggleSound = () => { localStorage.setItem('eggos:sound', sound ? 'off' : 'on'); setSound(!sound); };

  return (
    <div className="quick">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div className="sub">الدجاج الحي: {live} · مسجّل اليوم: <b>{rec?.total ?? 0}</b> بيضة</div>
        <button className="btn2" style={{ minHeight: 40, fontSize: 13, borderRadius: 999 }} onClick={toggleSound}>{sound ? 'الصوت: يعمل' : 'الصوت: مغلق'}</button>
      </div>
      <div className="stage">
        <div key={`b${n}`} className={`bub${n ? ' go' : ''}`} aria-hidden="true">كاااك كاك!</div>
        <svg key={`h${n}`} className={`hen${n ? ' go' : ''}`} width="200" height="170" viewBox="0 0 200 170" role="img" aria-label="دجاجة على العش">
          <path d="M46 92 C20 70 18 38 38 30 C42 50 52 60 64 70 Z" fill="#7A3E1A" />
          <path d="M50 98 C30 84 30 60 44 52 C48 70 58 78 68 84 Z" fill="#94491F" />
          <ellipse cx="100" cy="104" rx="60" ry="46" fill="#C4692F" />
          <ellipse cx="140" cy="76" rx="22" ry="30" fill="#C4692F" />
          <circle cx="150" cy="52" r="22" fill="#CF7638" />
          <path d="M136 34 C136 22 146 22 147 30 C149 18 160 20 158 31 C164 24 172 30 165 38 Z" fill="#D63A2A" />
          <ellipse cx="166" cy="72" rx="5" ry="9" fill="#D63A2A" />
          <path d="M169 48 L188 55 L169 62 Z" fill="#E8A317" />
          <circle cx="157" cy="47" r="4" fill="#1F2A22" /><circle cx="158.5" cy="45.5" r="1.3" fill="#fff" />
          <path className="wing" d="M70 100 C76 78 112 74 128 92 C126 116 98 128 74 118 Z" fill="#A4521F" />
          <path d="M84 104 C96 100 110 100 120 104 M82 112 C94 108 106 108 116 112" stroke="#7A3E1A" strokeWidth="2" fill="none" strokeLinecap="round" />
        </svg>
        <svg className="nest" width="240" height="70" viewBox="0 0 240 70" aria-hidden="true">
          <ellipse cx="120" cy="40" rx="112" ry="26" fill="#B8893F" />
          <ellipse cx="120" cy="30" rx="96" ry="14" fill="#8C6428" />
          <path d="M14 38 Q60 54 120 50 Q180 54 226 38 M24 48 Q80 64 120 58 Q170 64 216 48 M40 30 L70 44 M200 30 L170 44 M110 24 L130 52 M150 26 L138 52 M90 26 L100 52" stroke="#E2BF73" strokeWidth="3" fill="none" strokeLinecap="round" />
        </svg>
        <div className="eggs" aria-hidden="true">
          {Array.from({ length: eggsInNest }, (_, i) => (
            <div key={i === eggsInNest - 1 ? `new${n}` : i} className={`egg${i === eggsInNest - 1 && n ? ' new' : ''}`} />
          ))}
        </div>
      </div>
      {(Object.keys(LABELS) as K[]).map((k) => (
        <div className="counter" key={k}>
          <div className="r">
            <button className="plus" aria-label={`زيادة ${LABELS[k]}`} onClick={() => setV({ ...v, [k]: v[k] + 1 })}>+</button>
            <label className="mid">
              <span className="t">{LABELS[k]}</span>
              <input aria-label={LABELS[k]} inputMode="numeric" value={v[k]} onFocus={(e) => e.target.select()} onChange={(e) => setV({ ...v, [k]: int(normalizeDigits(e.target.value)) })} />
            </label>
            <button className="minus" aria-label={`إنقاص ${LABELS[k]}`} onClick={() => setV({ ...v, [k]: Math.max(0, v[k] - 1) })}>−</button>
          </div>
        </div>
      ))}
      <div style={{ textAlign: 'center', fontSize: 14, color: 'var(--muted)' }}>
        الصالح للبيع من هذه الإضافة: <b style={{ color: 'var(--green-t)', fontSize: 16 }}>{sellable}</b> · نسبة اليوم بعد الإضافة <b style={{ color: 'var(--ink)' }}>{productionRate(dayTotal, live).toFixed(1)}%</b>
      </div>
      <button className="addbtn" onClick={add}>إضافة</button>
    </div>
  );
}
