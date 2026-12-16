import { Innertube } from "youtubei.js";

let innertube: Innertube | null = null;

export async function getInnertube(): Promise<Innertube> {
  if (!innertube) {
    innertube = await Innertube.create({
      retrieve_player: false,
    });
  }
  return innertube;
}
