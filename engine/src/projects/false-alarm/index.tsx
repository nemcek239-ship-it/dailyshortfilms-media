import React from "react";
import { Composition, Folder, Still } from "remotion";
import { AlarmFilm, AlarmThumb, FILM_FRAMES } from "./Film";
export const AlarmRoot: React.FC = () => (
  <Folder name="false-alarm">
    <Composition id="false-alarm-FILM" component={AlarmFilm} width={1080} height={1920} fps={30} durationInFrames={FILM_FRAMES} />
    <Still id="false-alarm-THUMB" component={AlarmThumb} width={1080} height={1920} />
  </Folder>
);
