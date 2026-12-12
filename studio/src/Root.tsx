import React from 'react';
import {Composition} from 'remotion';
import {Main} from './Main';
import timeline from './timeline.json';

export const FPS = 30;

export const RemotionRoot: React.FC = () => (
  <Composition
    id="Main"
    component={Main}
    durationInFrames={Math.ceil(timeline.duration * FPS)}
    fps={FPS}
    width={1080}
    height={1920}
  />
);
