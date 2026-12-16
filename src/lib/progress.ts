export type LoadStage = {
  id: string;
  label: string;
};

export const SONG_LOAD_STAGES: LoadStage[] = [
  { id: "metadata", label: "Fetching track metadata" },
  { id: "video", label: "Finding YouTube video" },
  { id: "lyrics", label: "Fetching lyrics" },
  { id: "providers", label: "Checking lyrics sources" },
  { id: "save", label: "Saving to cache" },
];

export type ProgressReporter = (update: {
  stage: string;
  message: string;
  stageIndex: number;
}) => void;

export type StreamEvent =
  | { type: "progress"; stage: string; message: string; stageIndex: number; stages: LoadStage[] }
  | { type: "done"; song: unknown }
  | { type: "error"; message: string };

export function encodeStreamEvent(event: StreamEvent): Uint8Array {
  return new TextEncoder().encode(`${JSON.stringify(event)}\n`);
}
