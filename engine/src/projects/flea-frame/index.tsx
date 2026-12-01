import React from "react";
import { Composition, Folder, Still } from "remotion";
import { FleaFilm, FleaThumb, FILM_FRAMES } from "./Film";
export const FleaRoot: React.FC = () => (
  <Folder name="flea-frame">
    <Composition id="flea-frame-FILM" component={FleaFilm} width={1080} height={1920} fps={30} durationInFrames={FILM_FRAMES} />
    <Still id="flea-frame-THUMB" component={FleaThumb} width={1080} height={1920} />
  </Folder>
);
