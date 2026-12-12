import React from 'react';
import {interpolate, spring, useCurrentFrame, useVideoConfig} from 'remotion';
import {loadFont as loadPlex} from '@remotion/google-fonts/IBMPlexSansArabic';
import {loadFont as loadRuqaa} from '@remotion/google-fonts/ArefRuqaa';
import {loadFont as loadPlayfair} from '@remotion/google-fonts/PlayfairDisplay';
import {loadFont as loadMono} from '@remotion/google-fonts/IBMPlexMono';

export const SANS = loadPlex('normal', {weights: ['400', '500', '700'], subsets: ['arabic', 'latin']}).fontFamily;
export const RUQAA = loadRuqaa('normal', {weights: ['700'], subsets: ['arabic', 'latin']}).fontFamily;
export const SERIF = loadPlayfair('italic', {weights: ['600'], subsets: ['latin']}).fontFamily;
export const MONO = loadMono('normal', {weights: ['500'], subsets: ['latin']}).fontFamily;

export const C = {
  bg: '#FAFAF8',
  grid: 'rgba(17,18,22,0.05)',
  ink: '#111216',
  muted: '#70737D',
  line: '#E4E4EA',
  purple: '#4F2FE8',
  purpleSoft: '#C9BFFB',
  lime: '#DAF98C',
  white: '#FFFFFF',
};

export const card: React.CSSProperties = {
  background: C.white,
  border: `2px solid ${C.line}`,
  borderRadius: 34,
  boxShadow: '0 30px 80px rgba(30,24,70,0.10), 0 4px 12px rgba(30,24,70,0.06)',
};

/** 0→1 eased progress that starts `delay` seconds into the current sequence. */
export const useEnter = (delay: number, frames = 18) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  return spring({frame: frame - Math.round(delay * fps), fps, durationInFrames: frames, config: {damping: 200}});
};

/** Blur + rise + fade in. */
export const Reveal: React.FC<{delay: number; children: React.ReactNode; style?: React.CSSProperties; rise?: number}> = ({
  delay,
  children,
  style,
  rise = 26,
}) => {
  const p = useEnter(delay);
  return (
    <div
      style={{
        ...style,
        opacity: p,
        filter: `blur(${(1 - p) * 12}px)`,
        transform: `${style?.transform ?? ''} translateY(${(1 - p) * rise}px) scale(${0.96 + p * 0.04})`,
      }}
    >
      {children}
    </div>
  );
};

/** Pop with a little overshoot (for chips, badges, checks). */
export const usePop = (delay: number) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  return spring({frame: frame - Math.round(delay * fps), fps, config: {damping: 12, stiffness: 180, mass: 0.6}});
};

export const countUp = (frame: number, fps: number, from: number, to: number, start: number, dur: number) =>
  Math.round(
    interpolate(frame, [start * fps, (start + dur) * fps], [from, to], {
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
      easing: (t) => 1 - Math.pow(1 - t, 3),
    }),
  );

const LATIN = /([A-Za-z0-9][A-Za-z0-9 .\-#:/]*)/;

/** Arabic in Aref Ruqaa, Latin runs in Playfair italic, like the reference. */
export const Mixed: React.FC<{text: string}> = ({text}) => (
  <>
    {text.split(LATIN).map((part, i) =>
      LATIN.test(part) ? (
        <span key={i} style={{fontFamily: SERIF, fontStyle: 'italic', fontWeight: 600}}>
          {part}
        </span>
      ) : (
        <span key={i}>{part}</span>
      ),
    )}
  </>
);

export const Check: React.FC<{p: number; size?: number}> = ({p, size = 44}) => (
  <div
    style={{
      width: size,
      height: size,
      borderRadius: size,
      background: C.purple,
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      transform: `scale(${p})`,
      flexShrink: 0,
    }}
  >
    <svg width={size * 0.55} height={size * 0.55} viewBox="0 0 24 24">
      <path
        d="M4 12.5l5 5L20 6.5"
        fill="none"
        stroke="#fff"
        strokeWidth={3.4}
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeDasharray={30}
        strokeDashoffset={30 * (1 - Math.min(1, p))}
      />
    </svg>
  </div>
);
