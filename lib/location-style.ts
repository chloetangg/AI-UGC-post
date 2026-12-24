import { branchKey, OFFICIAL_LOCATIONS } from "@/lib/locations";

/** 3楼 or 3F, and 10:00–22:00 or 10am–10pm. Each is drawn on its own, once per post. */
export type LocationStyle = { floor: "zh" | "f"; hours: "24h" | "12h" };

export function pickLocationStyle(random: () => number = Math.random): LocationStyle {
  return { floor: random() < 0.5 ? "zh" : "f", hours: random() < 0.5 ? "24h" : "12h" };
}

/** 3楼 → 3F */
export function shortFloor(floorZh: string) {
  return floorZh.replace(/楼$/, "F");
}

/** 10:30–21:00 → 10:30am–9pm */
export function twelveHourText(hours: string) {
  return hours.replace(/(\d{1,2}):(\d{2})/g, (_, hour: string, minute: string) => {
    const value = Number(hour) % 24;
    return `${value % 12 || 12}${minute === "00" ? "" : `:${minute}`}${value < 12 ? "am" : "pm"}`;
  });
}

/**
 * Rewrites the official floor and hours of the 📍/⏰ lines only, so the diner's own words stay as written.
 * The facts themselves come from OFFICIAL_LOCATIONS and never change. Run it after the deployment check,
 * which reads the official spelling.
 */
export function applyLocationStyle(caption: string, branch: string, style: LocationStyle) {
  const key = branchKey(branch);
  if (!key) return caption;
  const { floorZh, hoursDisplay } = OFFICIAL_LOCATIONS[key];
  return caption
    .split("\n")
    .map((line) => {
      if (!/[📍⏰]/u.test(line)) return line;
      const floored = style.floor === "f" ? line.replaceAll(floorZh, shortFloor(floorZh)) : line;
      return style.hours === "12h" ? floored.replaceAll(hoursDisplay, twelveHourText(hoursDisplay)) : floored;
    })
    .join("\n");
}
