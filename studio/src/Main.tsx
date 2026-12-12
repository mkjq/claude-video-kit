import React, {useMemo} from 'react';
import {AbsoluteFill, Html5Audio, Sequence, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {useAudioData, visualizeAudio} from '@remotion/media-utils';
import timeline from './timeline.json';
import {C, Mixed, RUQAA, Reveal, SANS, useEnter} from './theme';
import {VISUALS} from './visuals';

export type Word = {text: string; hl: boolean; start: number; end: number};
export type Segment = {
  chapter: string;
  title: string;
  accent: string;
  visual: string;
  words: Word[];
  start: number;
  end: number;
};

const SEGS = timeline.segments as Segment[];
const EXIT = 10; // frames of blur-out overlap between scenes

const clamp = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;

// ---------------- background ----------------
const Background: React.FC = () => (
  <AbsoluteFill
    style={{
      background: C.bg,
      backgroundImage: `linear-gradient(to right, ${C.grid} 2px, transparent 2px), linear-gradient(to bottom, ${C.grid} 2px, transparent 2px)`,
      backgroundSize: '72px 72px',
      backgroundPosition: '-1px -1px',
    }}
  >
    <AbsoluteFill style={{background: 'radial-gradient(ellipse at 50% 45%, rgba(250,250,248,0) 30%, rgba(250,250,248,0.85) 100%)'}} />
  </AbsoluteFill>
);

// ---------------- top bar: progress dashes + chapter pill ----------------
const TopBar: React.FC = () => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const t = frame / fps;
  let idx = SEGS.findIndex((s) => t >= s.start && t < s.end);
  if (idx < 0) idx = SEGS.length - 1;
  const segStart = Math.round(SEGS[idx].start * fps);
  const pop = spring({frame: frame - segStart, fps, config: {damping: 14, stiffness: 160, mass: 0.7}});
  const fill = interpolate(frame, [segStart, segStart + 14], [0, 1], clamp);
  return (
    <>
      <div style={{position: 'absolute', top: 246, left: 100, display: 'flex', gap: 12, direction: 'ltr'}}>
        {SEGS.map((_, i) => (
          <div key={i} style={{width: 52, height: 10, borderRadius: 5, background: '#E3E3EA', overflow: 'hidden'}}>
            <div style={{width: `${i < idx ? 100 : i === idx ? fill * 100 : 0}%`, height: '100%', background: C.purple}} />
          </div>
        ))}
      </div>
      <div
        style={{
          position: 'absolute',
          top: 222,
          right: 100,
          background: C.purple,
          color: C.white,
          fontFamily: SANS,
          fontWeight: 700,
          fontSize: 36,
          padding: '8px 30px 12px',
          borderRadius: 40,
          transform: `scale(${0.7 + 0.3 * pop})`,
          opacity: Math.min(1, pop * 1.5),
          transformOrigin: 'right center',
        }}
      >
        {String(idx + 1).padStart(2, '0')} · {SEGS[idx].chapter}
      </div>
    </>
  );
};

// ---------------- avatar that reacts to the voice ----------------
const Avatar: React.FC = () => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const audio = useAudioData(staticFile('voice.wav'));
  let amp = 0;
  if (audio) {
    const v = visualizeAudio({fps, frame, audioData: audio, numberOfSamples: 16});
    amp = v.slice(0, 8).reduce((a, b) => a + b, 0) / 8;
  }
  const enter = spring({frame: frame - 6, fps, config: {damping: 12, stiffness: 120}});
  const talk = Math.min(amp * 0.9, 0.09);
  const bob = Math.sin(frame / 9) * 3;
  return (
    <div
      style={{
        position: 'absolute',
        left: 90,
        top: 1420,
        width: 176,
        height: 176,
        transform: `scale(${enter * (1 + talk)}) translateY(${bob}px) rotate(${Math.sin(frame / 23) * 2}deg)`,
      }}
    >
      <div
        style={{
          position: 'absolute',
          inset: -14,
          borderRadius: '50%',
          border: `4px solid ${C.purple}`,
          opacity: Math.min(0.5, amp * 3),
          transform: `scale(${1 + talk * 1.6})`,
        }}
      />
      <div
        style={{
          width: '100%',
          height: '100%',
          borderRadius: '50%',
          background: `radial-gradient(circle at 35% 30%, #7A61FF, ${C.purple} 70%)`,
          border: `6px solid ${C.white}`,
          boxShadow: `0 0 0 3px ${C.ink}, 0 18px 40px rgba(79,47,232,0.35)`,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          color: C.white,
          fontFamily: RUQAA,
          fontWeight: 700,
          fontSize: 92,
          paddingBottom: 18,
        }}
      >
        ت
      </div>
    </div>
  );
};

const Watermark: React.FC = () => (
  <div
    style={{
      position: 'absolute',
      right: 70,
      top: 470,
      fontFamily: SANS,
      fontWeight: 700,
      fontSize: 30,
      color: C.ink,
      opacity: 0.12,
      letterSpacing: 1,
    }}
  >
    @{timeline.channel}
  </div>
);

// ---------------- title: bold line + purple calligraphy line ----------------
const Accent: React.FC<{text: string; delay: number}> = ({text, delay}) => {
  const p = useEnter(delay, 30);
  return (
    <div
      style={{
        fontFamily: RUQAA,
        fontWeight: 700,
        fontSize: 124,
        color: C.purple,
        lineHeight: 1.35,
        clipPath: `inset(-20% 0 -20% ${(1 - p) * 100}%)`,
        filter: `blur(${(1 - p) * 5}px)`,
        marginTop: -6,
      }}
    >
      <Mixed text={text} />
    </div>
  );
};

const Title: React.FC<{seg: Segment}> = ({seg}) => (
  <div style={{position: 'absolute', top: 330, width: '100%', textAlign: 'center'}}>
    <Reveal delay={0.05}>
      <div style={{fontFamily: SANS, fontWeight: 700, fontSize: 112, color: C.ink, lineHeight: 1.2}}>{seg.title}</div>
    </Reveal>
    <Accent text={seg.accent} delay={0.4} />
  </div>
);

// ---------------- word-synced captions ----------------
const BREAK = /[،.…:؟!,]$/;

const makeChunks = (words: Word[]) => {
  const out: Word[][] = [];
  let cur: Word[] = [];
  for (const w of words) {
    cur.push(w);
    if (cur.length === 3 || BREAK.test(w.text)) {
      out.push(cur);
      cur = [];
    }
  }
  if (cur.length) out.push(cur);
  return out;
};

const clean = (s: string) => s.replace(/[،.…:]+$/, '');

const CapWord: React.FC<{w: Word; segStart: number}> = ({w, segStart}) => {
  const p = useEnter(w.start - segStart - 0.03, 7);
  const h = useEnter(w.start - segStart + 0.04, 9);
  return (
    <span
      style={{
        position: 'relative',
        display: 'inline-block',
        opacity: p,
        filter: `blur(${(1 - p) * 8}px)`,
        transform: `translateY(${(1 - p) * 14}px)`,
        isolation: 'isolate',
        padding: '0 6px',
      }}
    >
      {w.hl && (
        <span
          style={{
            position: 'absolute',
            inset: '14% -4px 6% -4px',
            background: C.lime,
            borderRadius: 12,
            transform: `scaleX(${h})`,
            transformOrigin: 'right center',
            zIndex: -1,
          }}
        />
      )}
      {clean(w.text)}
    </span>
  );
};

const Captions: React.FC<{seg: Segment}> = ({seg}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const chunks = useMemo(() => makeChunks(seg.words), [seg]);
  const t = frame / fps + seg.start;
  let active = -1;
  chunks.forEach((c, i) => {
    if (t >= c[0].start - 0.08) active = i;
  });
  const row = (c: Word[], i: number, exitP: number) => (
    <div
      key={i}
      style={{
        position: 'absolute',
        inset: 0,
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        gap: 10,
        opacity: 1 - exitP,
        filter: `blur(${exitP * 10}px)`,
        transform: `translateY(${-exitP * 16}px)`,
      }}
    >
      {c.map((w, k) => (
        <CapWord key={k} w={w} segStart={seg.start} />
      ))}
    </div>
  );
  const nodes: React.ReactNode[] = [];
  if (active > 0) {
    const f0 = (chunks[active][0].start - 0.08 - seg.start) * fps;
    const e = interpolate(frame, [f0, f0 + 6], [0, 1], clamp);
    if (e < 1) nodes.push(row(chunks[active - 1], active - 1, e));
  }
  if (active >= 0) nodes.push(row(chunks[active], active, 0));
  return (
    <div
      style={{
        position: 'absolute',
        top: 1300,
        left: 60,
        right: 60,
        height: 120,
        fontFamily: SANS,
        fontWeight: 700,
        fontSize: 70,
        color: C.ink,
      }}
    >
      {nodes}
    </div>
  );
};

// ---------------- one scene ----------------
const Scene: React.FC<{seg: Segment}> = ({seg}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const L = Math.round((seg.end - seg.start) * fps);
  const e = interpolate(frame, [L, L + EXIT], [0, 1], clamp);
  const Visual = VISUALS[seg.visual];
  const wt = (needle: string, fallback = 1) => {
    const w = seg.words.find((x) => x.text.includes(needle));
    return w ? w.start - seg.start : fallback;
  };
  return (
    <AbsoluteFill
      style={{
        opacity: 1 - e,
        filter: e > 0 ? `blur(${e * 16}px)` : undefined,
        transform: `translateY(${-e * 30}px) scale(${1 - e * 0.03})`,
      }}
    >
      <Title seg={seg} />
      <div style={{position: 'absolute', top: 700, height: 560, left: 0, right: 0, display: 'flex', alignItems: 'center', justifyContent: 'center'}}>
        {Visual ? <Visual seg={seg} wt={wt} /> : null}
      </div>
      <Captions seg={seg} />
    </AbsoluteFill>
  );
};

export const Main: React.FC = () => {
  const {fps} = useVideoConfig();
  return (
    <AbsoluteFill style={{direction: 'rtl'}}>
      <Background />
      <Html5Audio src={staticFile('voice.wav')} />
      {SEGS.map((s, i) => (
        <Sequence key={i} from={Math.round(s.start * fps)} durationInFrames={Math.round((s.end - s.start) * fps) + EXIT}>
          <Scene seg={s} />
        </Sequence>
      ))}
      <TopBar />
      <Watermark />
      <Avatar />
    </AbsoluteFill>
  );
};
