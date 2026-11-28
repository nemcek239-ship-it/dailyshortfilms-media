import React from "react";
import { Composition, Folder, Still } from "remotion";
import { FILM_FRAMES, FiveSecondsFilm, FiveSecondsThumb } from "./Film";
// "Five Seconds" (9:16, 1080x1920, 30 fps). Render through this project's entry.tsx at scale 1.
export const FiveSecondsRoot: React.FC = () => (
  <Folder name="five-seconds">
    <Composition id="five-seconds-FILM" component={FiveSecondsFilm} width={1080} height={1920} fps={30} durationInFrames={FILM_FRAMES} />
    <Still id="five-seconds-THUMB" component={FiveSecondsThumb} width={1080} height={1920} />
  </Folder>
);
