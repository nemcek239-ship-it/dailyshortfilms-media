import React from "react";
import { Composition, Folder } from "remotion";
import { FILM_FRAMES, LastDoor3D } from "./Film";
export const LastDoor3DRoot: React.FC = () => (
  <Folder name="last-door-3d">
    <Composition id="last-door-3d-FILM" component={LastDoor3D} width={1080} height={1920} fps={30} durationInFrames={FILM_FRAMES} />
  </Folder>
);
