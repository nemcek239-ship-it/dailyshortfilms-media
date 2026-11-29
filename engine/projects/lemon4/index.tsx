import React from "react";
import { Composition, Folder } from "remotion";
import { FILM_FRAMES, LemonJuice } from "./Film";
export const LemonRoot: React.FC = () => (
  <Folder name="lemon4">
    <Composition id="lemon4-FILM" component={LemonJuice} width={1080} height={1920} fps={30} durationInFrames={FILM_FRAMES} />
  </Folder>
);
