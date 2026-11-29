import React from "react";
import { Composition, Folder, Still } from "remotion";
import { PocketFilm, PocketThumb, FILM_FRAMES } from "./Film";
export const PocketRoot: React.FC = () => (
  <Folder name="air-pocket">
    <Composition id="air-pocket-FILM" component={PocketFilm} width={1080} height={1920} fps={30} durationInFrames={FILM_FRAMES} />
    <Still id="air-pocket-THUMB" component={PocketThumb} width={1080} height={1920} />
  </Folder>
);
