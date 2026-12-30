/** Covers are drawn on the Canva artboard (1050×1400) and exported at 1080×1440. */
export const ART_WIDTH = 1050;
export const ART_HEIGHT = 1400;
export const CANVAS_WIDTH = 1080;
export const CANVAS_HEIGHT = 1440;
/** Content-rule max for main titles (Chinese-character-equivalent units). */
export const MAX_TITLE_CHARS = 7;
export const MAX_SUBTITLE_CHARS = 16;

export type FontId =
  | "jiangchengheiti"
  | "jiangchengyuanti"
  | "jingnabobohei";

export type CropMode = "attention" | "center-top" | "center";

export type ComposeRequest = {
  title: string;
  subtitle?: string;
  /** Extra customer facts, drawn only as ticked lines on the memo cover. */
  points?: string[];
  /** Leaves out decorations that call the food good. */
  noPraise?: boolean;
  /** One dish is in the middle of the photo, so drawings may stand around it. */
  foodCentred?: boolean;
  templateId: string;
  image: Buffer;
  images?: Buffer[];
  format?: "png" | "jpeg";
};

export type UsedFont = {
  id: FontId;
  name: string;
  file: string;
};

export type ComposeResult = {
  buffer: Buffer;
  contentType: "image/png" | "image/jpeg";
  templateId: string;
  usedFont: UsedFont;
  width: number;
  height: number;
};

export type FontStatus = {
  id: FontId;
  name: string;
  file: string;
  loaded: boolean;
  error?: string;
};

export class CoverComposeError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
    this.name = "CoverComposeError";
  }
}
