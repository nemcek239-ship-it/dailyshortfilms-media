import React from "react";
import { Composition, Folder, Still } from "remotion";
import { AdriftFilm, AdriftThumb, FILM_FRAMES } from "./Film";
export const AdriftRoot: React.FC = () => (
  <Folder name="adrift">
    <Composition id="adrift-FILM" component={AdriftFilm} width={1080} height={1920} fps={30} durationInFrames={FILM_FRAMES} />
    <Still id="adrift-THUMB" component={AdriftThumb} width={1080} height={1920} />
  </Folder>
);
