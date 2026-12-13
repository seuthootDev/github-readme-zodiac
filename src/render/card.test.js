import { describe, it } from "node:test";
import assert from "node:assert/strict";
import signs from "../data/zodiac.js";
import { renderZodiacCard, textWidth } from "./card.js";

describe("renderZodiacCard stats", () => {
  it("sizes bars relative to the highest of the three shown stats", () => {
    const svg = renderZodiacCard({
      profile: {
        username: "alice",
        name: "Alice",
        role: "Dev",
        languages: [{ name: "JS" }],
      },
      zodiac: signs[0],
      stats: {
        builder: 200,
        explorer: 100,
        debugger: 50,
        consistency: 1,
        openSource: 1,
      },
    });

    const anim = [
      ...svg.matchAll(/attributeName="width" from="0" to="(\d+)"/g),
    ].map((m) => Number(m[1]));

    assert.deepEqual(anim, [160, 80, 40]);
    assert.match(svg, />200</);
    assert.match(svg, />100</);
    assert.match(svg, />50</);
  });
});

describe("renderZodiacCard forecast and activity", () => {
  const input = {
    profile: { username: "alice", languages: [] },
    zodiac: signs[0],
    stats: { builder: 1, explorer: 1, debugger: 1 },
  };

  it("shows the daily forecast and activity footer when given", () => {
    const svg = renderZodiacCard({
      ...input,
      forecast: { luckyLanguage: "Go", advice: "Ship it, then polish it.", dateLabel: "Oct 27" },
      activity: { streak: 14, contributions: 412 },
    });
    assert.match(svg, /TODAY · OCT 27/);
    assert.match(svg, />Go</);
    assert.match(svg, />14-day<\/tspan> streak/);
    assert.match(svg, />412<\/tspan> contributions this year/);
    assert.doesNotMatch(svg, /written in the stars/);
  });

  it("falls back to the sign blurb and tagline", () => {
    const svg = renderZodiacCard(input);
    assert.match(svg, /written in the stars/);
    assert.doesNotMatch(svg, /TODAY ·/);
  });
});

describe("renderZodiacCard source label", () => {
  const input = {
    profile: { username: "alice", languages: [] },
    zodiac: signs[0],
    stats: { builder: 1, explorer: 1, debugger: 1 },
  };

  it("says the sign was chosen when it came from sign=", () => {
    const svg = renderZodiacCard({ ...input, meta: { source: "param" } });
    assert.match(svg, /chosen sign/);
    assert.doesNotMatch(svg, /mapped by/);
  });

  it("keeps the birthdate and star-seed labels", () => {
    assert.match(
      renderZodiacCard({ ...input, meta: { source: "birthdate" } }),
      /mapped by birthdate/,
    );
    assert.match(
      renderZodiacCard({ ...input, meta: { source: "username" } }),
      /mapped by star-seed/,
    );
  });
});

describe("Mercury retrograde orbit", () => {
  const input = {
    profile: { username: "alice", languages: [] },
    zodiac: signs[0],
    stats: { builder: 1, explorer: 1, debugger: 1, consistency: 1, openSource: 1 },
  };
  const retrograde = { start: "2026-10-24", end: "2026-11-13" };

  it("sends a tiny Mercury backwards around the character while retrograde", () => {
    const svg = renderZodiacCard({ ...input, meta: { retrograde } });
    assert.match(svg, /class="rx-orbit"/);
    assert.match(svg, /to="-360 470 112"/);
    assert.match(svg, />Rx</);
    const opens = (svg.match(/<g[\s>]/g) || []).length;
    const closes = (svg.match(/<\/g>/g) || []).length;
    assert.equal(opens, closes);
  });

  it("drops the corner tape", () => {
    const svg = renderZodiacCard({ ...input, meta: { retrograde } });
    assert.doesNotMatch(svg, /DEPLOY WITH CARE/);
    assert.doesNotMatch(svg, /class="retrograde"/);
  });

  it("no orbit otherwise", () => {
    const svg = renderZodiacCard({ ...input, meta: {} });
    assert.doesNotMatch(svg, /rx-orbit/);
  });
});

describe("renderZodiacCard name line", () => {
  const render = (profile) =>
    renderZodiacCard({
      profile: { languages: [], ...profile },
      zodiac: signs[0],
      stats: { builder: 1, explorer: 1, debugger: 1 },
    });
  const visibleName = (svg) => {
    const m = svg.match(/<text class="body" x="30" y="114"[^>]*font-size="20"[^>]*>([\s\S]*?)<\/text>/);
    const login = m[1].replace(/<tspan[^>]*>[\s\S]*?<\/tspan>/, "").trim();
    const sub = m[1].match(/<tspan[^>]*>([\s\S]*?)<\/tspan>/);
    return { login, sub: sub ? sub[1].trim() : "" };
  };
  const width = ({ login, sub }) =>
    textWidth(login, 20) + (sub ? textWidth("  ", 13) + textWidth(sub, 13) : 0);

  it("leaves a short login and name untouched", () => {
    const svg = render({ username: "seuthootDev", name: "Jung Seunghoon" });
    assert.match(
      svg,
      /\n\s+seuthootDev<tspan fill="#[0-9a-f]{6}" font-size="13" font-weight="700">  Jung Seunghoon<\/tspan>\n/,
    );
    assert.doesNotMatch(svg, /…/);
  });

  it("truncates a 39-character login and drops the display name", () => {
    const username = "a".repeat(39);
    const svg = render({ username, name: "Some Name" });
    const shown = visibleName(svg);
    assert.match(shown.login, /…$/);
    assert.equal(shown.sub, "");
    assert.ok(width(shown) <= 350);
    assert.ok(svg.includes(`${username} (Some Name)`));
  });

  it("shortens a long display name next to a normal login", () => {
    const svg = render({ username: "alexander-konstantinopoulos", name: "Alexander Konstantinopoulos" });
    const shown = visibleName(svg);
    assert.equal(shown.login, "alexander-konstantinopoulos");
    assert.ok(width(shown) <= 350);
    // 27 login characters leave about 10px, too little for a readable name.
    assert.equal(shown.sub, "");
    assert.ok(svg.includes("<title>alexander-konstantinopoulos (Alexander Konstantinopoulos)"));
  });

  it("shortens a long display name with a short login", () => {
    const shown = visibleName(
      render({ username: "seuthootDev", name: "Maximilian Alexander von Hohenzollern" }),
    );
    assert.equal(shown.login, "seuthootDev");
    assert.equal(shown.sub, "Maximilian Alexander von…");
    assert.ok(width(shown) <= 350);
  });
});
