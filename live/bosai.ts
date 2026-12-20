export type EmergencyLevel = "info" | "caution" | "warning" | "emergency";

export type EmergencyLatestResponse = {
  ok: true;
  hasAlert: boolean;
  level: EmergencyLevel;
  title: string;
  message: string;
  source: "気象庁";
  updatedAt: string;
  feedStatus?: "available" | "partial" | "unavailable";
};

export const EMERGENCY_OFFICIAL_NOTICE =
  "最新情報は気象庁・自治体等の公式発表をご確認ください。";

type EmergencyFeedEntry = {
  title: string;
  updatedAt: string;
  link: string | null;
  feedType: "extra" | "eqvol";
};

type EmergencyCache = {
  expiresAt: number;
  data: EmergencyLatestResponse;
};

const FEEDS: Array<{ type: EmergencyFeedEntry["feedType"]; url: string }> = [
  {
    type: "extra",
    url: "https://www.data.jma.go.jp/developer/xml/feed/extra.xml",
  },
  {
    type: "eqvol",
    url: "https://www.data.jma.go.jp/developer/xml/feed/eqvol.xml",
  },
];

const CACHE_TTL_MS = 60_000;

declare global {
  var __liveShieldBosaiEmergencyCache: EmergencyCache | undefined;
}

let pendingRequest: Promise<EmergencyLatestResponse> | undefined;

export async function getLatestEmergencyInfo(
  now = new Date(),
): Promise<EmergencyLatestResponse> {
  const cached = globalThis.__liveShieldBosaiEmergencyCache;
  if (cached && cached.expiresAt > now.getTime()) {
    return cached.data;
  }

  if (!pendingRequest) {
    pendingRequest = fetchLatestEmergencyInfo(now).then(data => {
      globalThis.__liveShieldBosaiEmergencyCache = {expiresAt: Date.now() + CACHE_TTL_MS, data};
      return data;
    }).finally(() => {pendingRequest = undefined;});
  }
  return pendingRequest;
}

export async function fetchLatestEmergencyInfo(
  now = new Date(),
  fetcher: typeof fetch = fetch,
): Promise<EmergencyLatestResponse> {
  try {
    const settled = await Promise.allSettled(
      FEEDS.map(async (feed) => {
        const response = await fetcher(feed.url, {
          cache: "no-store",
          signal: AbortSignal.timeout(8000),
          headers: {
            Accept: "application/atom+xml, application/xml, text/xml",
            "User-Agent": "LiveShield-Bosai-OBS/0.1",
          },
        });
        if (!response.ok) {
          throw new Error("Feed unavailable");
        }
        return parseEmergencyAtomFeed(await response.text(), feed.type);
      }),
    );

    const healthy = settled.filter((feed) => feed.status === "fulfilled");
    const feedStatus = healthy.length === FEEDS.length ? "available" : healthy.length > 0 ? "partial" : "unavailable";
    const latest = healthy
      .flatMap((feed) => feed.value)
      .filter((entry) => {
        const age = now.getTime() - Date.parse(entry.updatedAt);
        return Number.isFinite(age) && age >= 0 && age < 600000 &&
          !/緊急地震速報|訓練|試験/.test(entry.title) &&
          /震度速報|地震情報|震源|津波|気象警報|特別警報|気象防災速報|土砂災害警戒情報/.test(entry.title);
      })
      .sort(
        (a, b) =>
          new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime(),
      )
      .at(0);

    if (!latest) {
      return { ...buildStandbyResponse(now), feedStatus };
    }

    const level: EmergencyLevel = "info";
    return {
      ok: true,
      hasAlert: true,
      level,
      title: publicTitleForLevel(level),
      message: latest.title,
      source: "気象庁",
      updatedAt: latest.updatedAt,
      feedStatus,
    };
  } catch {
    return { ...buildStandbyResponse(now), feedStatus: "unavailable" };
  }
}

export function parseEmergencyAtomFeed(
  xml: string,
  feedType: EmergencyFeedEntry["feedType"],
): EmergencyFeedEntry[] {
  const entries = xml.match(/<entry[\s\S]*?<\/entry>/g) ?? [];
  return entries.map((entry) => ({
    title: decodeXml(extractTag(entry, "title") ?? ""),
    updatedAt:
      normalizeIsoDate(extractTag(entry, "updated")) ?? new Date(0).toISOString(),
    link: extractLinkHref(entry),
    feedType,
  }));
}

export function classifyEmergencyLevel(title: string): EmergencyLevel {
  if (
    /大津波警報|特別警報|緊急地震速報|噴火警報/.test(title)
  ) {
    return "emergency";
  }
  if (/津波警報|警報|震度|地震|火山/.test(title)) {
    return "warning";
  }
  if (/注意報|津波注意報|竜巻注意情報/.test(title)) {
    return "caution";
  }
  return "info";
}

function buildStandbyResponse(now: Date): EmergencyLatestResponse {
  return {
    ok: true,
    hasAlert: false,
    level: "info",
    title: "防災情報",
    message: "",
    source: "気象庁",
    updatedAt: now.toISOString(),
  };
}

export function buildEmergencyTickerText(
  status: Pick<
    EmergencyLatestResponse,
    "hasAlert" | "message" | "source" | "title" | "updatedAt"
  >,
): string | null {
  if (!status.hasAlert) {
    return null;
  }

  const body = (status.message || status.title || "").trim();
  if (!body) {
    return null;
  }

  const source = status.source || "気象庁";
  const updatedAt = formatUpdatedAtForTicker(status.updatedAt);
  return [
    `【防災情報】${body}`,
    `出典: ${source} 防災情報XML（LiveShieldで抜粋・整形）`,
    updatedAt ? `更新: ${updatedAt}` : null,
    EMERGENCY_OFFICIAL_NOTICE,
  ]
    .filter(Boolean)
    .join(" / ");
}

function formatUpdatedAtForTicker(value: string): string | null {
  const time = new Date(value).getTime();
  if (Number.isNaN(time)) {
    return null;
  }
  return new Date(time).toISOString();
}

function publicTitleForLevel(level: EmergencyLevel): string {
  if (level === "emergency") {
    return "防災情報";
  }
  if (level === "warning") {
    return "防災情報";
  }
  if (level === "caution") {
    return "防災情報";
  }
  return "防災情報";
}

function extractTag(xml: string, tagName: string): string | null {
  const match = xml.match(
    new RegExp(`<${tagName}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${tagName}>`, "i"),
  );
  return match?.[1]?.trim() ?? null;
}

function extractLinkHref(xml: string): string | null {
  const match = xml.match(/<link[^>]*href="([^"]+)"[^>]*>/i);
  return match?.[1] ? decodeXml(match[1]) : null;
}

function normalizeIsoDate(value: string | null): string | null {
  if (!value) {
    return null;
  }
  const time = new Date(value).getTime();
  if (Number.isNaN(time)) {
    return null;
  }
  return new Date(time).toISOString();
}

function decodeXml(value: string): string {
  return value
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");
}
