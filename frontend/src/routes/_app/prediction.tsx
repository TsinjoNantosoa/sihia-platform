import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  ComposedChart,
  Area,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
  ReferenceLine,
} from "recharts";
import { format, parseISO } from "date-fns";
import { DisclaimerNote } from "@/components/shared/DisclaimerNote";
import { RefreshCw, TrendingUp, AlertCircle, Info, LineChart, Activity } from "lucide-react";
import { useT } from "@/lib/i18n/store";
import { PageHeader } from "@/components/shared/PageHeader";
import { KpiCard } from "@/components/shared/KpiCard";
import { EmptyState, LoadingState } from "@/components/shared/States";
import { MlForecastMeta } from "@/components/shared/MlForecastMeta";
import { MlMetricsPanel } from "@/components/shared/MlMetricsPanel";
import { formatMlModelLabel, ML_UNAVAILABLE } from "@/lib/ml/format";
import { lastObservedDate } from "@/lib/ml/today";
import { translateServerText } from "@/lib/i18n/serverText";
import { getAlertText } from "@/lib/notifications/alertActions";
import { hasMeaningfulForecast } from "@/lib/dashboard/kpiHelpers";
import { requireRoutePermission } from "@/lib/auth/routeGuard";
import { mlService, alertsService } from "@/lib/api/services";
import { NoShowRiskPanel } from "@/components/shared/NoShowRiskPanel";

export const Route = createFileRoute("/_app/prediction")({
  beforeLoad: requireRoutePermission("view_prediction"),
  head: () => ({ meta: [{ title: "Prédiction IA — SIHIA" }] }),
  component: PredictionPage,
});

type Horizon = "7d" | "30d";

function PredictionPage() {
  const t = useT();
  const [horizon, setHorizon] = useState<Horizon>("7d");

  const pred = useQuery({
    queryKey: ["pred", horizon],
    queryFn: () => (horizon === "7d" ? mlService.predict7d() : mlService.predict30d()),
  });
  const metrics = useQuery({
    queryKey: ["ml-metrics"],
    queryFn: mlService.metrics,
  });
  const alerts = useQuery({ queryKey: ["alerts"], queryFn: alertsService.list });

  const forecastReady = pred.data && hasMeaningfulForecast(pred.data.historyDays, pred.data.points);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={t("prediction.title")}
        subtitle={t("prediction.subtitle")}
        actions={
          <div className="flex items-center gap-2">
            {/* Horizon toggle */}
            <div className="flex rounded-lg border border-border bg-card p-0.5">
              {(["7d", "30d"] as Horizon[]).map((h) => (
                <button
                  key={h}
                  onClick={() => setHorizon(h)}
                  className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                    horizon === h
                      ? "bg-primary text-primary-foreground shadow-sm"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {t(`horizon.${h}`)}
                </button>
              ))}
            </div>
            <button
              onClick={() => {
                void pred.refetch();
                void metrics.refetch();
              }}
              className="inline-flex items-center gap-2 rounded-lg border border-border bg-card px-3 py-2 text-sm font-medium hover:bg-muted"
            >
              <RefreshCw className={`size-4 ${pred.isFetching ? "animate-spin" : ""}`} />
              {t("prediction.regenerate")}
            </button>
          </div>
        }
      />

      {pred.isLoading || !pred.data ? (
        <LoadingState />
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
            <KpiCard
              label={t("prediction.model")}
              value={formatMlModelLabel(pred.data.model, t)}
              icon={<LineChart className="size-4" />}
            />
            <KpiCard
              label={t("prediction.confidence")}
              value={forecastReady ? `${Math.round(pred.data.confidence * 100)}%` : ML_UNAVAILABLE}
              variant={forecastReady ? "success" : "neutral"}
              progress={forecastReady ? pred.data.confidence * 100 : undefined}
            />
            <KpiCard
              label={t("prediction.peak")}
              value={forecastReady ? pred.data.peak.value : ML_UNAVAILABLE}
              unit={forecastReady ? `(${pred.data.peak.date.slice(5)})` : undefined}
              variant={forecastReady ? "warning" : "neutral"}
              icon={<TrendingUp className="size-4" />}
            />
            <KpiCard
              label={t("prediction.horizon")}
              value={t(`horizon.${horizon}`)}
              icon={<Info className="size-4" />}
            />
          </div>

          <MlForecastMeta data={pred.data} forecastAvailable={!!forecastReady} />
          {metrics.data ? (
            <MlMetricsPanel data={metrics.data} />
          ) : metrics.isLoading ? (
            <LoadingState />
          ) : null}
          <NoShowRiskPanel />
          {pred.data.drift_score !== undefined ? (
            <div className="rounded-xl border border-border bg-muted/20 px-5 py-2 text-xs text-muted-foreground">
              {t("prediction.drift")}{" "}
              <strong className={pred.data.drift_score > 0.05 ? "text-warning" : "text-success"}>
                {(pred.data.drift_score * 100).toFixed(1)}%
              </strong>
            </div>
          ) : null}

          <div className="rounded-2xl border border-border bg-card p-5 shadow-[var(--shadow-card)]">
            <h2 className="mb-3 text-sm font-semibold">
              {t("prediction.chartTitle", { horizon: t(`horizon.${horizon}`) })}
            </h2>
            {!forecastReady ? (
              <EmptyState
                title={t("dash.predictionUnavailable")}
                description={`${t("dash.predictionUnavailableDesc")} ${t("dash.predictionUnavailableHint")}`}
                icon={<Activity className="size-5" />}
              />
            ) : (
              <div className="h-80">
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart
                    data={pred.data.points}
                    margin={{ top: 8, right: 12, left: 0, bottom: 0 }}
                  >
                    <defs>
                      <linearGradient id="bandFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="var(--color-primary)" stopOpacity={0.18} />
                        <stop offset="100%" stopColor="var(--color-primary)" stopOpacity={0.02} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid
                      strokeDasharray="3 3"
                      stroke="var(--color-border)"
                      vertical={false}
                    />
                    <XAxis
                      dataKey="date"
                      stroke="var(--color-muted-foreground)"
                      fontSize={11}
                      tickLine={false}
                      axisLine={false}
                      tickFormatter={(v) => format(parseISO(v), "dd/MM")}
                      interval={horizon === "30d" ? 4 : 0}
                    />
                    <YAxis
                      stroke="var(--color-muted-foreground)"
                      fontSize={11}
                      tickLine={false}
                      axisLine={false}
                    />
                    <Tooltip
                      contentStyle={{
                        background: "var(--color-card)",
                        border: "1px solid var(--color-border)",
                        borderRadius: 12,
                        fontSize: 12,
                      }}
                    />
                    <Area type="monotone" dataKey="upper" stroke="none" fill="url(#bandFill)" />
                    <Area type="monotone" dataKey="lower" stroke="none" fill="var(--color-card)" />
                    <Line
                      type="monotone"
                      dataKey="actual"
                      stroke="var(--color-muted-foreground)"
                      strokeWidth={2.5}
                      dot={{ r: 2 }}
                    />
                    <Line
                      type="monotone"
                      dataKey="forecast"
                      stroke="var(--color-primary)"
                      strokeWidth={2.5}
                      strokeDasharray="6 4"
                      dot={{ r: 2 }}
                    />
                    <ReferenceLine
                      x={lastObservedDate(pred.data.points)}
                      stroke="var(--color-border)"
                      strokeDasharray="4 4"
                      label={{
                        value: t("common.today"),
                        position: "insideTopRight",
                        fontSize: 10,
                        fill: "var(--color-muted-foreground)",
                      }}
                    />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>

          {forecastReady ? (
            <div className="rounded-2xl border border-accent/30 bg-gradient-to-br from-accent/5 to-card p-5 shadow-[var(--shadow-card)]">
              <div className="flex items-start gap-3">
                <div className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-accent text-accent-foreground">
                  <LineChart className="size-4" />
                </div>
                <div className="flex-1">
                  <h3 className="text-sm font-semibold">{t("prediction.recommendation")}</h3>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {translateServerText(
                      t,
                      `prediction.recommendation.${pred.data.recommendationCode}`,
                      pred.data.recommendation,
                    )}
                  </p>
                </div>
              </div>
            </div>
          ) : null}

          <div className="rounded-2xl border border-border bg-card shadow-[var(--shadow-card)]">
            <div className="flex items-center justify-between border-b border-border p-5">
              <h2 className="text-sm font-semibold">{t("dash.alertsTitle")}</h2>
            </div>
            <div className="divide-y divide-border">
              {alerts.data?.map((a) => {
                const text = getAlertText(a, t);
                return (
                  <div key={a.id} className="flex gap-3 p-4">
                    <AlertCircle
                      className={`mt-0.5 size-4 shrink-0 ${a.level === "critical" ? "text-destructive" : "text-warning"}`}
                    />
                    <div className="flex-1">
                      <div className="text-sm font-semibold">{text.title}</div>
                      <p className="text-xs text-muted-foreground">{text.description}</p>
                      <div className="mt-1 text-[10px] uppercase text-muted-foreground">
                        {text.area}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <DisclaimerNote className="justify-center">{t("prediction.disclaimer")}</DisclaimerNote>
        </>
      )}
    </div>
  );
}
