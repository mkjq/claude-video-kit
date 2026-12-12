import React from 'react';
import {interpolate, interpolateColors, useCurrentFrame, useVideoConfig} from 'remotion';
import type {Segment} from './Main';
import {C, Check, MONO, Reveal, SANS, card, countUp, useEnter, usePop} from './theme';

type VProps = {seg: Segment; wt: (needle: string, fallback?: number) => number};

const clamp = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;

const LimeTag: React.FC<{text: string; p: number; style?: React.CSSProperties; mono?: boolean}> = ({text, p, style, mono}) => (
  <div
    style={{
      background: C.lime,
      color: C.ink,
      fontFamily: mono ? MONO : SANS,
      fontWeight: 700,
      fontSize: 40,
      padding: '8px 28px 12px',
      borderRadius: 18,
      border: `3px solid ${C.ink}`,
      boxShadow: `5px 6px 0 ${C.ink}`,
      transform: `scale(${p}) ${style?.transform ?? ''}`,
      opacity: Math.min(1, p * 2),
      whiteSpace: 'nowrap',
      ...style,
    }}
  >
    {text}
  </div>
);

// 1 — monthly subscriptions that turn into $0
const Price: React.FC<VProps> = ({wt}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const rows: [string, number][] = [
    ['برنامج تصميم', 23],
    ['إضافات تشغيل', 5],
    ['أدوات خصوصية', 8],
  ];
  const free = wt('مجانية', 5);
  const total = countUp(frame, fps, 0, 36, 1.3, 1.1);
  const strike = useEnter(free, 10);
  const zero = usePop(free + 0.15);
  return (
    <Reveal delay={0.25} style={{...card, width: 820, padding: '40px 50px', position: 'relative'}}>
      <div style={{fontFamily: SANS, fontWeight: 500, fontSize: 34, color: C.muted, marginBottom: 18}}>اشتراكاتك الشهرية</div>
      {rows.map(([label, v], i) => (
        <Reveal key={i} delay={0.5 + i * 0.22} rise={14}>
          <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '14px 0', borderBottom: `2px solid ${C.line}`}}>
            <span style={{fontFamily: SANS, fontWeight: 700, fontSize: 42, color: C.ink}}>{label}</span>
            <span style={{fontFamily: MONO, fontSize: 40, color: C.muted, direction: 'ltr'}}>${v}</span>
          </div>
        </Reveal>
      ))}
      <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 24}}>
        <span style={{fontFamily: SANS, fontWeight: 500, fontSize: 38, color: C.muted}}>كل شهر</span>
        <span style={{position: 'relative', fontFamily: MONO, fontWeight: 500, fontSize: 76, color: C.ink, direction: 'ltr'}}>
          ${total}
          <span
            style={{
              position: 'absolute',
              left: -10,
              right: -10,
              top: '52%',
              height: 8,
              borderRadius: 4,
              background: C.purple,
              transform: `scaleX(${strike})`,
              transformOrigin: 'left center',
            }}
          />
        </span>
      </div>
      <LimeTag text="$0" mono p={zero} style={{position: 'absolute', left: -30, bottom: -46, transform: 'rotate(-6deg)'}} />
    </Reveal>
  );
};

// 2 — player that opens every format
const Player: React.FC<VProps> = ({wt}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const formats = ['MP4', 'MKV', 'AVI', 'MOV', 'MP3', 'FLAC'];
  const tFormats = wt('صيغ', 3);
  const tDirect = wt('مباشرة', 5);
  const tNoAddon = wt('إضافة', 7);
  const play = usePop(0.5);
  const bar = interpolate(frame, [tFormats * fps, (tFormats + 6) * fps], [0, 1], clamp);
  const tag = usePop(tNoAddon);
  return (
    <div style={{position: 'relative', width: 840}}>
      <Reveal delay={0.25} style={{...card, padding: 24}}>
        <div style={{height: 300, borderRadius: 22, background: C.ink, position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden'}}>
          <div style={{width: 128, height: 128, borderRadius: 64, background: C.purple, display: 'flex', alignItems: 'center', justifyContent: 'center', transform: `scale(${play})`}}>
            <svg width="54" height="54" viewBox="0 0 24 24">
              <path d="M7 4.5v15l13-7.5z" fill="#fff" />
            </svg>
          </div>
          <div style={{position: 'absolute', bottom: 26, left: 30, right: 30, height: 10, borderRadius: 5, background: 'rgba(255,255,255,0.18)', direction: 'ltr'}}>
            <div style={{width: `${bar * 100}%`, height: '100%', borderRadius: 5, background: C.purpleSoft}} />
          </div>
        </div>
      </Reveal>
      <div style={{display: 'flex', justifyContent: 'center', gap: 14, marginTop: 34, direction: 'ltr'}}>
        {formats.map((f, i) => {
          const p = usePop(tFormats + i * 0.12);
          const on = interpolate(frame, [(tDirect + i * 0.07) * fps, (tDirect + i * 0.07 + 0.2) * fps], [0, 1], clamp);
          return (
            <div
              key={f}
              style={{
                fontFamily: MONO,
                fontWeight: 500,
                fontSize: 32,
                padding: '10px 20px',
                borderRadius: 16,
                border: `2.5px solid ${interpolateColors(on, [0, 1], [C.line, C.purple])}`,
                background: interpolateColors(on, [0, 1], [C.white, C.purple]),
                color: interpolateColors(on, [0, 1], [C.ink, C.white]),
                transform: `scale(${p})`,
                boxShadow: '0 8px 20px rgba(30,24,70,0.08)',
              }}
            >
              {f}
            </div>
          );
        })}
      </div>
      <LimeTag text="إضافات مطلوبة: 0" p={tag} style={{position: 'absolute', left: -20, top: -40, transform: 'rotate(-5deg)'}} />
    </div>
  );
};

// 3 — browser with tracking protection switching on
const Browser: React.FC<VProps> = ({wt}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const url = 'about:preferences#privacy';
  const typed = Math.round(interpolate(frame, [0.5 * fps, 1.6 * fps], [0, url.length], clamp));
  const tOn = wt('حماية', 6);
  const on = interpolate(frame, [tOn * fps, (tOn + 0.25) * fps], [0, 1], {...clamp, easing: (t) => 1 - Math.pow(1 - t, 3)});
  const rows = ['متتبعات مواقع التواصل', 'الكوكيز بين المواقع', 'برمجيات التعدين الخفية'];
  return (
    <Reveal delay={0.25} style={{...card, width: 860, overflow: 'hidden'}}>
      <div style={{height: 84, background: '#F3F3F6', display: 'flex', alignItems: 'center', padding: '0 28px', gap: 20, direction: 'ltr', borderBottom: `2px solid ${C.line}`}}>
        <div style={{display: 'flex', gap: 10}}>
          {['#FF5F57', '#FEBC2E', '#28C840'].map((c) => (
            <div key={c} style={{width: 18, height: 18, borderRadius: 9, background: c}} />
          ))}
        </div>
        <div style={{flex: 1, height: 52, borderRadius: 26, background: C.white, border: `2px solid ${C.line}`, display: 'flex', alignItems: 'center', padding: '0 24px', fontFamily: MONO, fontSize: 26, color: C.muted}}>
          {url.slice(0, typed)}
          <span style={{opacity: typed < url.length && Math.floor(frame / 8) % 2 === 0 ? 1 : 0}}>|</span>
        </div>
      </div>
      <div style={{padding: '34px 44px 40px'}}>
        <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 18}}>
          <span style={{fontFamily: SANS, fontWeight: 700, fontSize: 44, color: C.ink}}>حماية من التتبع</span>
          <div style={{width: 116, height: 64, borderRadius: 32, background: interpolateColors(on, [0, 1], ['#D7D7DE', C.purple]), position: 'relative', direction: 'ltr'}}>
            <div style={{position: 'absolute', top: 7, left: 7 + on * 52, width: 50, height: 50, borderRadius: 25, background: C.white, boxShadow: '0 3px 8px rgba(0,0,0,0.2)'}} />
          </div>
        </div>
        {rows.map((r, i) => {
          const p = usePop(tOn + 0.35 + i * 0.25);
          return (
            <div key={r} style={{display: 'flex', alignItems: 'center', gap: 20, padding: '14px 0', opacity: Math.min(1, p * 1.5)}}>
              <Check p={p} size={46} />
              <span style={{fontFamily: SANS, fontWeight: 500, fontSize: 38, color: C.ink}}>{r}</span>
            </div>
          );
        })}
      </div>
    </Reveal>
  );
};

// 4 — tool list that fills slot by slot (like the reference's 3/5 list)
const Layers: React.FC<VProps> = ({wt}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const t = frame / fps;
  const items = [
    {label: 'طبقات', sub: 'Layers', at: wt('طبقات', 3)},
    {label: 'فلاتر', sub: 'Filters', at: wt('وفلاتر', 4)},
    {label: 'تعديل ألوان', sub: 'Curves · Levels', at: wt('وتعديل', 5)},
  ];
  const n = items.filter((x) => t >= x.at).length;
  const free = usePop(wt('ببلاش', 9));
  return (
    <div style={{width: 860, position: 'relative'}}>
      <Reveal delay={0.2}>
        <div style={{fontFamily: MONO, fontWeight: 500, fontSize: 40, color: C.purple, marginBottom: 14, textAlign: 'left', direction: 'ltr'}}>{n}/3</div>
      </Reveal>
      {items.map((it, i) => {
        const p = usePop(it.at);
        const filled = t >= it.at;
        return (
          <div
            key={it.label}
            style={{
              height: 104,
              borderRadius: 24,
              marginBottom: 18,
              border: filled ? `3px solid ${C.purple}` : '3px dashed #D5D5DD',
              background: filled ? C.white : 'transparent',
              boxShadow: filled ? '0 14px 34px rgba(79,47,232,0.12)' : 'none',
              display: 'flex',
              alignItems: 'center',
              gap: 24,
              padding: '0 30px',
              transform: `scale(${filled ? 0.94 + 0.06 * p : 1})`,
            }}
          >
            {filled && (
              <>
                <Check p={p} size={50} />
                <span style={{fontFamily: SANS, fontWeight: 700, fontSize: 46, color: C.ink, opacity: Math.min(1, p * 1.5)}}>{it.label}</span>
                <span style={{marginRight: 'auto', fontFamily: MONO, fontSize: 28, color: C.muted, opacity: Math.min(1, p * 1.5)}}>{it.sub}</span>
              </>
            )}
          </div>
        );
      })}
      <LimeTag text={"السعر: ⁦$0⁩"} p={free} style={{position: 'absolute', left: 10, bottom: -70, transform: 'rotate(-4deg)'}} />
    </div>
  );
};

// 5 — comment box typing the viewer's answer
const Comment: React.FC<VProps> = ({wt}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const msg = 'ما بستغني عن VLC';
  const tType = wt('أداة', 2.5);
  const tSend = wt('اكتبها', 5);
  const chars = Math.round(interpolate(frame, [tType * fps, (tType + 1.6) * fps], [0, msg.length], clamp));
  const press = interpolate(frame, [tSend * fps, (tSend + 0.12) * fps, (tSend + 0.3) * fps], [1, 0.9, 1], clamp);
  const sent = usePop(tSend + 0.3);
  return (
    <Reveal delay={0.25} style={{...card, width: 860, padding: '36px 40px'}}>
      <div style={{fontFamily: SANS, fontWeight: 500, fontSize: 32, color: C.muted, marginBottom: 20}}>التعليقات</div>
      <div style={{display: 'flex', alignItems: 'center', gap: 22}}>
        <div style={{width: 72, height: 72, borderRadius: 36, background: '#E9E6FD', flexShrink: 0}} />
        <div style={{flex: 1, minHeight: 84, borderRadius: 22, border: `2.5px solid ${chars ? C.purple : C.line}`, display: 'flex', alignItems: 'center', padding: '0 26px', fontFamily: SANS, fontWeight: 500, fontSize: 40, color: chars ? C.ink : '#A3A6AE'}}>
          {chars ? msg.slice(0, chars) : 'أضف تعليقاً…'}
          <span style={{color: C.purple, opacity: Math.floor(frame / 8) % 2 === 0 && sent < 0.5 ? 1 : 0}}>|</span>
        </div>
      </div>
      <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 28}}>
        <div style={{display: 'flex', alignItems: 'center', gap: 14, opacity: Math.min(1, sent * 1.5)}}>
          <Check p={sent} size={44} />
          <span style={{fontFamily: SANS, fontWeight: 700, fontSize: 34, color: C.ink}}>تم النشر</span>
        </div>
        <div style={{background: C.purple, color: C.white, fontFamily: SANS, fontWeight: 700, fontSize: 36, padding: '12px 44px 16px', borderRadius: 30, transform: `scale(${press})`}}>نشر</div>
      </div>
    </Reveal>
  );
};

export const VISUALS: Record<string, React.FC<VProps>> = {
  price: Price,
  player: Player,
  browser: Browser,
  layers: Layers,
  comment: Comment,
};
