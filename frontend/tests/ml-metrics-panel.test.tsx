import { describe, expect, test } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

import { MlMetricsPanel } from "@/components/shared/MlMetricsPanel";
import type { MlMetricsResponse } from "@/lib/api/types";
import { DICTIONARIES } from "@/lib/i18n/dictionaries";

const metrics: MlMetricsResponse = {
  model: "prophet",
  model_version: "prophet-1.0",
  engine: "prophet",
  mae: 0,
  mape: 4.2,
  holdoutDays: 7,
  samples: 7,
  historyDays: 60,
  source: "postgresql",
  generatedAt: "2026-12-23T15:31:00Z",
  status: "ok",
  targetMapePercent: 15,
  withinTarget: true,
};
const insufficient = DICTIONARIES.fr["ml.metrics.insufficient"];

describe("MlMetricsPanel", () => {
  test("shows the scores when they exist, even a perfect zero error", () => {
    const html = renderToStaticMarkup(<MlMetricsPanel data={metrics} />);
    expect(html).toContain("0.0");
    expect(html).toContain("4.2%");
    expect(html).not.toContain(insufficient);
  });

  test("explains missing scores instead of crashing", () => {
    const html = renderToStaticMarkup(
      <MlMetricsPanel
        data={{ ...metrics, mae: null, mape: null, samples: 0, status: "insufficient_data" }}
      />,
    );
    expect(html).toContain(insufficient);
  });
});
