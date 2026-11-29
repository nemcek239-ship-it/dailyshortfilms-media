import React from "react";
import { Composition, Folder, Still } from "remotion";
import { FILM_FRAMES, LastDoorFilm, LastDoorThumb } from "./Film";
export const LastDoorRoot: React.FC = () => (
  <Folder name="last-door">
    <Composition id="last-door-FILM" component={LastDoorFilm} width={1080} height={1920} fps={30} durationInFrames={FILM_FRAMES} />
    <Still id="last-door-THUMB" component={LastDoorThumb} width={1080} height={1920} />
  </Folder>
);
