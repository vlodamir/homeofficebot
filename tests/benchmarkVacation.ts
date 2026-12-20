import { setTimeout as delay } from "node:timers/promises";
import { logger } from "../src/logger";
import { VacationAvatarCache } from "../src/vacationAvatars";
import { buildVacationMonth } from "../src/vacationMonth";
import { renderVacationTimeline } from "../src/vacationTimeline";

// Keep network and Slack upload times out of this renderer benchmark.
const avatar = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAAEElEQVR4nGPQDt4IRAwQCgAfGgS9zSS7UQAAAABJRU5ErkJggg==";
class FixtureAvatars extends VacationAvatarCache {
  constructor(private readonly slow: boolean) { super(); }

  override async get(url?: string) {
    if (this.slow && url?.endsWith("U0")) return delay(1500, undefined);
    return avatar;
  }
}

const date = (day: number) => `2026-11-${String(day).padStart(2, "0")}`;
const entries = Array.from({ length: 10 }, (_, i) => ({
  id: String(i), userId: `U${i}`, type: "vacation" as const, startDate: date(i + 1), endDate: date(i + 7),
}));
const profiles = new Map(entries.map(({ userId }, i) => [
  userId, { name: `Jana Nováková ${i}`, avatarUrl: `https://avatars.slack-edge.com/${userId}` },
]));

async function benchmark() {
  logger.info = () => {};
  await renderVacationTimeline(buildVacationMonth("2026-11", date(1), []), new Map());
  for (const scenario of ["new", "repeat", "slow avatar"]) {
    const avatars = new FixtureAvatars(scenario === "slow avatar");
    const samples = [];
    for (let i = 0; i < 5; i++) {
      // Vary the date marker to force a fresh render except for the repeat case.
      const day = scenario === "repeat" ? 1 : scenario === "new" ? i + 1 : i + 11;
      const model = buildVacationMonth("2026-11", date(day), entries);
      const start = performance.now();
      await renderVacationTimeline(model, profiles, avatars);
      samples.push(performance.now() - start);
    }
    samples.sort((a, b) => a - b);
    console.log(`${scenario} (10 rows, median of 5) ${samples[2].toFixed(2)} ms`);
  }
}

void benchmark();
