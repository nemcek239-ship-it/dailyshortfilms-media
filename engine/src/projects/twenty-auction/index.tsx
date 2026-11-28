import React from "react";
import { Composition, Folder, Still } from "remotion";
import { AuctionFilm, AuctionThumb, FILM_FRAMES } from "./Film";
export const AuctionRoot: React.FC = () => (
  <Folder name="twenty-auction">
    <Composition id="twenty-auction-FILM" component={AuctionFilm} width={1080} height={1920} fps={30} durationInFrames={FILM_FRAMES} />
    <Still id="twenty-auction-THUMB" component={AuctionThumb} width={1080} height={1920} />
  </Folder>
);
