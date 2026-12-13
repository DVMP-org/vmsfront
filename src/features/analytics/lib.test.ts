import { describe, expect, it } from "vitest";

import {
    MAX_METRICS,
    analyticsPresets,
    anomalyIndex,
    chartPoints,
    confidenceLabel,
    confidencePercent,
    defaultQuery,
    domainAnalyticsCopy,
    drilldownRegisterHref,
    insightTone,
    interpretQuestion,
    mergeForecast,
    normalizeQuery,
    parseSavedQueries,
    queryFromParams,
    queryToParams,
    seriesMetaFor,
    summarizePoints,
    toggleMetric,
} from "./lib";

const serverPoints = [
    { date: "2026-11-02", values: { places: 1, parties: 4, denied_passages: 1 } },
    { date: "2026-11-09", values: { places: 3, parties: 2, denied_passages: 3 } },
];

describe("analytics query model", () => {
    it("opens with the domain's resources", () => {
        expect(defaultQuery("residential").metrics).toEqual([
            "places",
            "relationships",
            "visit_authorizations",
            "visit_guests",
        ]);
        expect(defaultQuery("hospitality").metrics).toContain("visit_sessions");
        expect(defaultQuery("commercial").metrics).toContain("relationships");
        expect(domainAnalyticsCopy("hospitality").description).toMatch(/rooms/i);
    });

    it("labels series with the domain vocabulary", () => {
        expect(seriesMetaFor("places", "residential").label).toBe("Units & places");
        expect(seriesMetaFor("parties", "commercial").label).toBe("People in directory");
        expect(seriesMetaFor("relationships", "residential").label).toBe("Occupancies");
        expect(seriesMetaFor("visit_guests", "residential").label).toBe("Invited visitors");
        expect(seriesMetaFor("visit_sessions", "hospitality").label).toBe("Visit sessions");
        expect(seriesMetaFor("checkpoint_events", "hospitality").label).toBe(
            "Checkpoint events",
        );
    });

    it("normalises partial and malformed queries", () => {
        expect(normalizeQuery({ range: 60, bucket: "month" as never }, "mixed_use")).toEqual(
            expect.objectContaining({ range: 14, bucket: "day", chart: "line" }),
        );
        expect(
            normalizeQuery({ metrics: ["places", "nope", "places"] as never }, "mixed_use")
                .metrics,
        ).toEqual(["places"]);
        expect(normalizeQuery({ range: 90 }, "mixed_use").range).toBe(90);
    });

    it("caps the plotted resources and never leaves the chart empty", () => {
        let query = normalizeQuery({ metrics: ["places"] }, "mixed_use");
        query = toggleMetric(query, "places");
        expect(query.metrics).toEqual(["places"]);

        for (const key of [
            "parties",
            "relationships",
            "visit_authorizations",
            "visit_sessions",
        ] as const) {
            query = toggleMetric(query, key);
        }
        expect(query.metrics).toHaveLength(MAX_METRICS);
    });

    it("round-trips through URL parameters", () => {
        const query = normalizeQuery(
            { metrics: ["places", "denied_passages"], range: 30, bucket: "week", chart: "bar" },
            "mixed_use",
        );
        const params = new URLSearchParams(queryToParams(query));

        expect(queryFromParams(params, "mixed_use")).toEqual(query);
    });

    it("bundles domain-aware presets", () => {
        const names = analyticsPresets("hospitality").map((preset) => preset.name);
        expect(names).toEqual([
            "Inventory baseline",
            "Authorization outcomes",
            "Traffic flow",
        ]);
    });
});

describe("server-backed chart points", () => {
    it("labels the buckets the API returned without changing the values", () => {
        const points = chartPoints(serverPoints, "day");

        expect(points.map((point) => point.label)).toEqual(["Nov 2", "Nov 9"]);
        expect(points[0]).toEqual(
            expect.objectContaining({
                date: "2026-11-02",
                values: { places: 1, parties: 4, denied_passages: 1 },
            }),
        );
    });

    it("labels a weekly bucket as a week", () => {
        expect(chartPoints(serverPoints, "week")[0].label).toBe("Week of Nov 2");
    });

    it("falls back to the raw date when the bucket key is unparsable", () => {
        expect(
            chartPoints([{ date: "not-a-date", values: {} }], "day")[0].label,
        ).toBe("not-a-date");
    });
});

describe("analytics summaries", () => {
    const points = chartPoints(serverPoints, "day");

    it("uses the API totals and the window's peak bucket", () => {
        const [summary] = summarizePoints(
            points,
            { denied_passages: 4 },
            {},
            ["denied_passages"],
            "mixed_use",
        );

        expect(summary.total).toBe(4);
        expect(summary.average).toBe(2);
        expect(summary.peak).toEqual({ label: "Nov 9", value: 3 });
    });

    it("compares with the previous window when it holds records", () => {
        const [summary] = summarizePoints(
            points,
            { denied_passages: 4 },
            { denied_passages: 2 },
            ["denied_passages"],
            "mixed_use",
        );

        expect(summary.previousDelta).toBe(100);
    });

    it("stays silent when the previous window was empty", () => {
        const [summary] = summarizePoints(
            points,
            { denied_passages: 4 },
            { denied_passages: 0 },
            ["denied_passages"],
            "mixed_use",
        );

        expect(summary.previousDelta).toBeNull();
    });

    it("reports an empty selection without inventing a peak", () => {
        const [summary] = summarizePoints(
            points,
            {},
            {},
            ["relationships"],
            "commercial",
        );

        expect(summary.total).toBe(0);
        expect(summary.average).toBe(0);
        expect(summary.peak).toBeNull();
    });

    it("names the summary with the domain's vocabulary", () => {
        const [summary] = summarizePoints([], {}, {}, ["parties"], "commercial");
        expect(summary.label).toBe("People in directory");
    });
});

describe("drill-down links", () => {
    it("links a bucket to the register that owns it", () => {
        expect(drilldownRegisterHref("denied_passages", "2026-11-02", "mixed_use")).toBe(
            "/admin/passages?movement_date=2026-11-02",
        );
        expect(drilldownRegisterHref("places", "2026-11-02", "mixed_use")).toBe(
            "/admin/places",
        );
        expect(drilldownRegisterHref("parties", "2026-11-02", "mixed_use")).toBeNull();
    });
});

describe("saved queries", () => {
    it("drops corrupt entries and normalises valid ones", () => {
        expect(parseSavedQueries("not json", "mixed_use")).toEqual([]);
        expect(parseSavedQueries("{}", "mixed_use")).toEqual([]);

        const saved = parseSavedQueries(
            JSON.stringify([
                { id: "a", name: "Access", query: { metrics: ["denied_passages"], range: 500 } },
                { id: "b" },
            ]),
            "mixed_use",
        );
        expect(saved).toHaveLength(1);
        expect(saved[0]).toEqual(
            expect.objectContaining({
                id: "a",
                name: "Access",
                query: expect.objectContaining({ metrics: ["denied_passages"], range: 14 }),
            }),
        );
    });
});

describe("plain-language questions", () => {
    it("keeps invited visitors separate from directory people and relationships", () => {
        const current = defaultQuery("residential");
        expect(interpretQuestion("show visitor passes", current, "residential")?.query.metrics).toEqual([
            "visit_guests",
        ]);
        expect(interpretQuestion("show residents", current, "residential")?.query.metrics).toEqual([
            "relationships",
        ]);
        expect(
            interpretQuestion("show visitor invitations", current, "residential")?.query.metrics,
        ).toContain("visit_authorizations");
    });

    it("reads signals, a lookback and a granularity", () => {
        const parsed = interpretQuestion(
            "denied decisions last 30 days weekly",
            defaultQuery("residential"),
            "residential",
        );

        expect(parsed?.query.metrics).toEqual(["denied_passages"]);
        expect(parsed?.query.range).toBe(30);
        expect(parsed?.query.bucket).toBe("week");
        expect(parsed?.note).toMatch(/Read as 1 signal \(Denied decisions\)/);
    });

    it("keeps the current query for the parts the question does not name", () => {
        const current = normalizeQuery(
            { metrics: ["parties"], range: 7, bucket: "day", chart: "bar" },
            "commercial",
        );
        const parsed = interpretQuestion("90 days area", current, "commercial");

        expect(parsed?.query.range).toBe(90);
        expect(parsed?.query.chart).toBe("area");
        expect(parsed?.query.metrics).toEqual(["parties"]);
        expect(parsed?.query.bucket).toBe("day");
    });

    it("returns nothing when the question names nothing it understands", () => {
        expect(
            interpretQuestion("hello there", defaultQuery("mixed_use"), "mixed_use"),
        ).toBeNull();
        expect(interpretQuestion("a", defaultQuery("mixed_use"), "mixed_use")).toBeNull();
    });
});

describe("insight presentation", () => {
    it("bands confidence from the raw score", () => {
        expect(confidenceLabel(0.9)).toBe("High confidence · 90%");
        expect(confidenceLabel(0.65)).toBe("Medium confidence · 65%");
        expect(confidenceLabel(0.4)).toBe("Low confidence · 40%");
        expect(confidencePercent(0.876)).toBe(88);
    });

    it("maps severity onto the tone system", () => {
        expect(insightTone("critical")).toBe("danger");
        expect(insightTone("warning")).toBe("warning");
        expect(insightTone("positive")).toBe("success");
        expect(insightTone("info")).toBe("info");
    });

    it("joins observed days with the projection", () => {
        const rows = mergeForecast(
            [
                { metric: "places", date: "2026-11-02", value: 1 },
                { metric: "places", date: "2026-11-03", value: 2 },
                { metric: "parties", date: "2026-11-03", value: 9 },
            ],
            [
                { metric: "places", date: "2026-11-04", value: 3.5, lower: 2, upper: 5 },
                { metric: "places", date: "2026-11-05", value: 4, lower: 2.5, upper: 6 },
            ],
            "places",
        );

        expect(rows).toHaveLength(4);
        expect(rows.filter((row) => row.observed !== null)).toHaveLength(2);
        expect(rows[1].forecast).toBe(2);
        expect(rows[2]).toEqual(
            expect.objectContaining({ observed: null, forecast: 3.5, band: [2, 5] }),
        );
        expect(rows.map((row) => row.label)).toEqual([
            "Nov 2",
            "Nov 3",
            "Nov 4",
            "Nov 5",
        ]);
    });

    it("leaves the series untouched when there is no projection", () => {
        const rows = mergeForecast(
            [{ metric: "places", date: "2026-11-02", value: 1 }],
            [],
            "places",
        );

        expect(rows).toHaveLength(1);
        expect(rows[0].forecast).toBeNull();
    });

    it("indexes anomalies by day for one signal", () => {
        const index = anomalyIndex(
            [
                { metric: "places", date: "2026-11-09", value: 5, z_score: 2.4 },
                { metric: "parties", date: "2026-11-09", value: 9, z_score: 3.1 },
            ],
            "places",
        );

        expect(index.get("2026-11-09")).toEqual({ value: 5, z_score: 2.4 });
        expect(index.size).toBe(1);
    });
});
