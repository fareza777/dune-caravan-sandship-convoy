import React from 'react';
import { Composition } from 'remotion';
import { DuneCaravanTrailer } from './DuneCaravanTrailer';

export const RemotionRoot: React.FC = () => {
  return (
    <>
      <Composition
        id="DuneCaravanTrailerLandscape"
        component={DuneCaravanTrailer}
        durationInFrames={900}
        fps={30}
        width={1920}
        height={1080}
        defaultProps={{ orientation: 'landscape' as const }}
      />
      <Composition
        id="DuneCaravanTrailerPortrait"
        component={DuneCaravanTrailer}
        durationInFrames={900}
        fps={30}
        width={1080}
        height={1920}
        defaultProps={{ orientation: 'portrait' as const }}
      />
    </>
  );
};
