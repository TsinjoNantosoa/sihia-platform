import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Database, FileText, Layers, RefreshCw, Trash2, Upload } from "lucide-react";
import { useMemo, useRef } from "react";
import { toast } from "sonner";

import { PageHeader } from "@/components/shared/PageHeader";
import { KpiCard } from "@/components/shared/KpiCard";
import { EmptyState, LoadingState } from "@/components/shared/States";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { knowledgeService } from "@/lib/api/services";
import { requireRoutePermission } from "@/lib/auth/routeGuard";
import { translateServerText } from "@/lib/i18n/serverText";
import { useI18n, useT } from "@/lib/i18n/store";

export const Route = createFileRoute("/_app/knowledge")({
  beforeLoad: requireRoutePermission("manage_roles"),
  head: () => ({ meta: [{ title: "Base de connaissances — SIHIA" }] }),
  component: KnowledgePage,
});

function KnowledgePage() {
  const t = useT();
  const locale = useI18n((s) => s.locale);
  const input = useRef<HTMLInputElement>(null);
  const queryClient = useQueryClient();
  const documents = useQuery({ queryKey: ["knowledge-documents"], queryFn: knowledgeService.list });
  const refresh = () => void queryClient.invalidateQueries({ queryKey: ["knowledge-documents"] });
  const upload = useMutation({
    mutationFn: knowledgeService.upload,
    onSuccess: () => {
      toast.success(t("knowledge.indexed"));
      refresh();
    },
    onError: (error) => toast.error(error.message || t("knowledge.indexFailed")),
  });
  const reindex = useMutation({
    mutationFn: knowledgeService.reindex,
    onSuccess: () => {
      toast.success(t("knowledge.reindexed"));
      refresh();
    },
    onError: () => toast.error(t("knowledge.reindexFailed")),
  });
  const remove = useMutation({
    mutationFn: knowledgeService.remove,
    onSuccess: () => {
      toast.success(t("knowledge.deleted"));
      refresh();
    },
    onError: () => toast.error(t("knowledge.deleteFailed")),
  });

  const stats = useMemo(() => {
    const items = documents.data?.items ?? [];
    const ready = items.filter((d) => d.status === "ready").length;
    const chunks = items.reduce((sum, d) => sum + (d.chunk_count ?? 0), 0);
    const lastIngestion = items.reduce<string | null>((latest, d) => {
      if (!d.created_at) return latest;
      if (!latest || d.created_at > latest) return d.created_at;
      return latest;
    }, null);
    return { total: items.length, ready, chunks, lastIngestion };
  }, [documents.data?.items]);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={t("knowledge.title")}
        subtitle={t("knowledge.subtitle")}
        actions={
          <>
            <input
              ref={input}
              className="hidden"
              type="file"
              accept=".pdf,.txt,.md,.markdown"
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (file) upload.mutate(file);
                event.target.value = "";
              }}
            />
            <Button disabled={upload.isPending} onClick={() => input.current?.click()}>
              <Upload className="mr-2 size-4" />
              {upload.isPending ? t("knowledge.indexing") : t("knowledge.add")}
            </Button>
          </>
        }
      />

      {!documents.isLoading && documents.data ? (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <KpiCard
            label={t("knowledge.kpi.documents")}
            value={stats.total}
            icon={<FileText className="size-4" />}
          />
          <KpiCard
            label={t("knowledge.kpi.indexed")}
            value={stats.ready}
            variant="success"
            icon={<Database className="size-4" />}
          />
          <KpiCard
            label={t("knowledge.kpi.chunks")}
            value={stats.chunks}
            icon={<Layers className="size-4" />}
          />
          <KpiCard
            label={t("knowledge.kpi.lastIngestion")}
            value={
              stats.lastIngestion
                ? new Date(stats.lastIngestion).toLocaleDateString(locale, {
                    day: "2-digit",
                    month: "short",
                  })
                : "—"
            }
            hint={
              stats.lastIngestion
                ? new Date(stats.lastIngestion).toLocaleTimeString(locale, {
                    hour: "2-digit",
                    minute: "2-digit",
                  })
                : t("knowledge.none")
            }
          />
        </div>
      ) : null}

      {documents.isLoading ? <LoadingState label={t("knowledge.loading")} /> : null}
      {documents.isError ? (
        <Card className="border-destructive p-6 text-sm text-destructive">
          {t("knowledge.loadFailed")}
        </Card>
      ) : null}
      {!documents.isLoading && documents.data?.items.length === 0 ? (
        <EmptyState
          title={t("knowledge.emptyTitle")}
          description={t("knowledge.emptyDesc")}
          icon={<FileText className="size-5" />}
          action={
            <Button onClick={() => input.current?.click()} disabled={upload.isPending}>
              <Upload className="mr-2 size-4" />
              {t("knowledge.import")}
            </Button>
          }
        />
      ) : null}
      <div className="grid gap-3">
        {documents.data?.items.map((document) => (
          <Card key={document.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
            <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-primary">
              <FileText className="size-5" aria-hidden />
            </div>
            <div className="min-w-0 flex-1">
              <div className="truncate font-medium">{document.filename}</div>
              <div className="text-xs text-muted-foreground">
                {document.content_type} ·{" "}
                {t("common.sizeKb", { size: (document.size_bytes / 1024).toFixed(1) })} ·{" "}
                {t("knowledge.chunks", { count: document.chunk_count })} ·{" "}
                {new Date(document.created_at).toLocaleString(locale)}
              </div>
              {document.error_message ? (
                <p className="mt-1 text-xs text-destructive">{document.error_message}</p>
              ) : null}
            </div>
            <span
              className={`rounded-full px-2 py-1 text-xs font-medium ${document.status === "ready" ? "bg-success/10 text-success" : document.status === "failed" ? "bg-destructive/10 text-destructive" : "bg-warning/10 text-warning"}`}
            >
              {translateServerText(t, `knowledge.status.${document.status}`, document.status)}
            </span>
            <Button
              variant="outline"
              size="icon"
              title={t("knowledge.reindex")}
              aria-label={t("knowledge.reindex")}
              disabled={reindex.isPending}
              onClick={() => reindex.mutate(document.id)}
            >
              <RefreshCw className="size-4" />
            </Button>
            <Button
              variant="outline"
              size="icon"
              title={t("common.delete")}
              aria-label={t("common.delete")}
              disabled={remove.isPending}
              onClick={() => {
                if (window.confirm(t("knowledge.deleteConfirm", { name: document.filename })))
                  remove.mutate(document.id);
              }}
            >
              <Trash2 className="size-4 text-destructive" />
            </Button>
          </Card>
        ))}
      </div>
    </div>
  );
}
