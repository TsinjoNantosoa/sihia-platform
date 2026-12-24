import { createFileRoute, Link, useParams } from "@tanstack/react-router";
import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  Phone,
  Mail,
  MapPin,
  Droplet,
  ShieldCheck,
  Calendar,
  Plus,
  Stethoscope,
  FileText,
  Pencil,
  MessageSquare,
} from "lucide-react";
import type { Patient } from "@/lib/api/types";
import { patientsService } from "@/lib/api/services";
import { requireRoutePermission } from "@/lib/auth/routeGuard";
import { useT } from "@/lib/i18n/store";
import { LoadingState, ErrorState } from "@/components/shared/States";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { PermissionGuard } from "@/components/shared/PermissionGuard";
import { PatientAiSummaryCard } from "@/components/shared/PatientAiSummaryCard";
import { PatientDocumentsPanel } from "@/components/shared/PatientDocumentsPanel";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";

export const Route = createFileRoute("/_app/patients/$patientId")({
  beforeLoad: requireRoutePermission("view_patients"),
  head: ({ params }) => ({
    meta: [{ title: `Dossier ${params.patientId} — SIHIA` }],
  }),
  component: PatientDetailPage,
});

function PatientDetailPage() {
  const t = useT();
  const qc = useQueryClient();
  const { patientId } = useParams({ from: "/_app/patients/$patientId" });
  const [showAddVisit, setShowAddVisit] = useState(false);
  const [showEdit, setShowEdit] = useState(false);

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["patient", patientId],
    queryFn: () => patientsService.get(patientId),
  });

  const { data: history, isLoading: histLoading } = useQuery({
    queryKey: ["patient-history", patientId],
    queryFn: () => patientsService.history(patientId),
    enabled: !!patientId,
  });

  const addVisitMut = useMutation({
    mutationFn: (visit: Parameters<typeof patientsService.addVisit>[1]) =>
      patientsService.addVisit(patientId, visit),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["patient-history", patientId] });
      toast.success(t("patients.visit.added"));
      setShowAddVisit(false);
    },
    onError: () => toast.error(t("patients.visit.addFailed")),
  });

  if (isLoading) return <LoadingState />;
  if (isError) return <ErrorState onRetry={() => refetch()} />;
  if (!data)
    return (
      <div className="rounded-2xl border border-border bg-card p-12 text-center">
        <p className="text-sm text-muted-foreground">{t("patients.notFound")}</p>
        <Link to="/patients" className="mt-4 inline-block text-sm font-semibold text-primary">
          ← {t("common.back")}
        </Link>
      </div>
    );

  const age = Math.floor((Date.now() - new Date(data.dob).getTime()) / (365.25 * 86400000));

  return (
    <div className="flex flex-col gap-6">
      <Link
        to="/patients"
        className="inline-flex w-fit items-center gap-2 text-sm font-medium text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" /> {t("common.back")}
      </Link>

      {/* Header card */}
      <div className="flex flex-col items-start gap-4 rounded-2xl border border-border bg-card p-6 shadow-[var(--shadow-card)] sm:flex-row sm:items-center">
        <div className="flex size-16 items-center justify-center rounded-2xl bg-gradient-to-br from-primary to-accent text-2xl font-bold text-primary-foreground">
          {data.firstName.charAt(0)}
          {data.lastName.charAt(0)}
        </div>
        <div className="flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-semibold tracking-tight">
              {data.firstName} {data.lastName}
            </h1>
            <StatusBadge
              tone={
                data.status === "active"
                  ? "success"
                  : data.status === "admitted"
                    ? "warning"
                    : "neutral"
              }
              dot
            >
              {t(`patients.status.${data.status}`)}
            </StatusBadge>
          </div>
          <p className="mt-1 font-mono text-xs text-muted-foreground">{data.recordNumber}</p>
          <p className="mt-2 text-sm text-muted-foreground">
            {t("patients.age", { age })} · {t(`patients.gender.${data.gender.toLowerCase()}`)} ·{" "}
            {data.bloodType}
          </p>
        </div>
        <PermissionGuard permission="patients:update">
          <button
            type="button"
            onClick={() => setShowEdit(true)}
            className="inline-flex items-center gap-2 rounded-lg border border-border bg-card px-3 py-2 text-sm font-medium hover:bg-muted"
          >
            <Pencil className="size-4" />
            {t("patients.edit")}
          </button>
        </PermissionGuard>
      </div>

      {/* Infos grid */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Section title={t("patients.detail.demographics")}>
          <Item
            icon={<Calendar className="size-4" />}
            label={t("patients.detail.dob")}
            value={data.dob}
          />
          <Item
            icon={<Phone className="size-4" />}
            label={t("patients.col.phone")}
            value={data.phone}
          />
          {data.email ? (
            <Item
              icon={<Mail className="size-4" />}
              label={t("patients.form.email")}
              value={data.email}
            />
          ) : null}
          <Item
            icon={<MapPin className="size-4" />}
            label={t("patients.detail.address")}
            value={data.address}
          />
        </Section>

        <Section title={t("patients.detail.medical")}>
          <Item
            icon={<Droplet className="size-4" />}
            label={t("patients.detail.bloodType")}
            value={data.bloodType}
          />
          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-medium uppercase text-muted-foreground">
              {t("patients.detail.allergies")}
            </span>
            <div className="flex flex-wrap gap-1.5">
              {data.allergies.length === 0 ? (
                <span className="text-sm text-muted-foreground">
                  {t("patients.detail.noAllergies")}
                </span>
              ) : (
                data.allergies.map((a: string) => (
                  <StatusBadge key={a} tone="warning">
                    {a}
                  </StatusBadge>
                ))
              )}
            </div>
          </div>
          {data.insurance ? (
            <Item
              icon={<ShieldCheck className="size-4" />}
              label={t("patients.detail.insurance")}
              value={data.insurance}
            />
          ) : null}
          <Item
            icon={<Stethoscope className="size-4" />}
            label={t("patients.detail.chronic")}
            value={data.chronicConditions || "—"}
          />
          <Item
            icon={<FileText className="size-4" />}
            label={t("patients.detail.treatments")}
            value={data.currentTreatments || "—"}
          />
          <Item
            icon={<Phone className="size-4" />}
            label={t("patients.detail.emergency")}
            value={data.emergencyContact || "—"}
          />
        </Section>
      </div>

      <PatientAiSummaryCard patientId={patientId} />
      <PatientDocumentsPanel patientId={patientId} />

      {/* Medical history */}
      <div className="rounded-2xl border border-border bg-card shadow-[var(--shadow-card)]">
        <div className="flex items-center justify-between border-b border-border px-5 py-4">
          <h2 className="flex items-center gap-2 text-sm font-semibold">
            <Stethoscope className="size-4 text-primary" />
            {t("patients.detail.history")}
          </h2>
          <PermissionGuard permission="patients:update">
            <button
              onClick={() => setShowAddVisit(true)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground hover:bg-primary/90"
            >
              <Plus className="size-3.5" /> {t("patients.visit.add")}
            </button>
          </PermissionGuard>
        </div>

        {histLoading ? (
          <div className="p-6">
            <LoadingState />
          </div>
        ) : !history || history.length === 0 ? (
          <div className="p-8 text-center text-sm text-muted-foreground">
            {t("patients.detail.noHistory")}
          </div>
        ) : (
          <div className="divide-y divide-border">
            {history.map(
              (v: {
                id: string;
                date: string;
                reason: string;
                doctorName: string;
                specialty: string;
                diagnosis: string;
                treatment?: string;
                notes?: string;
              }) => (
                <div key={v.id} className="flex gap-4 p-5">
                  <div className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary-soft text-primary">
                    <FileText className="size-4" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-sm font-semibold">{v.reason}</span>
                      <span className="font-mono text-xs text-muted-foreground">{v.date}</span>
                    </div>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {v.doctorName} · <span className="italic">{v.specialty}</span>
                    </p>
                    <p className="mt-2 text-sm">{v.diagnosis}</p>
                    {v.treatment && (
                      <p className="mt-1 text-xs text-muted-foreground">
                        <span className="font-medium">{t("patients.visit.treatmentLabel")}</span>{" "}
                        {v.treatment}
                      </p>
                    )}
                    {v.notes && (
                      <p className="mt-1 flex items-start gap-1.5 rounded-md bg-muted/50 px-2 py-1 text-xs text-muted-foreground">
                        <MessageSquare className="mt-0.5 size-3 shrink-0" aria-hidden />
                        <span>{v.notes}</span>
                      </p>
                    )}
                  </div>
                </div>
              ),
            )}
          </div>
        )}
      </div>

      <AddVisitDialog
        open={showAddVisit}
        onOpenChange={setShowAddVisit}
        onSubmit={(v) => addVisitMut.mutate(v)}
        isPending={addVisitMut.isPending}
      />

      <EditPatientDialog
        open={showEdit}
        onOpenChange={setShowEdit}
        patient={data}
        onSaved={() => {
          qc.invalidateQueries({ queryKey: ["patient", patientId] });
          qc.invalidateQueries({ queryKey: ["patients"] });
        }}
      />
    </div>
  );
}

function EditPatientDialog({
  open,
  onOpenChange,
  patient,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  patient: Patient;
  onSaved: () => void;
}) {
  const t = useT();
  const [form, setForm] = useState({
    firstName: patient.firstName,
    lastName: patient.lastName,
    dob: patient.dob,
    gender: patient.gender,
    phone: patient.phone,
    email: patient.email ?? "",
    address: patient.address,
    bloodType: patient.bloodType,
    allergies: patient.allergies.join(", "),
    insurance: patient.insurance ?? "",
    status: patient.status,
    chronicConditions: patient.chronicConditions ?? "",
    currentTreatments: patient.currentTreatments ?? "",
    emergencyContact: patient.emergencyContact ?? "",
  });

  const updateMut = useMutation({
    mutationFn: () =>
      patientsService.update(patient.id, {
        firstName: form.firstName.trim(),
        lastName: form.lastName.trim(),
        dob: form.dob,
        gender: form.gender,
        phone: form.phone.trim(),
        email: form.email.trim() || undefined,
        address: form.address.trim(),
        bloodType: form.bloodType,
        allergies: form.allergies
          .split(",")
          .map((a) => a.trim())
          .filter(Boolean),
        insurance: form.insurance.trim() || undefined,
        status: form.status,
        chronicConditions: form.chronicConditions.trim() || null,
        currentTreatments: form.currentTreatments.trim() || null,
        emergencyContact: form.emergencyContact.trim() || null,
      }),
    onSuccess: () => {
      toast.success(t("patients.edit.saved"));
      onSaved();
      onOpenChange(false);
    },
    onError: () => toast.error(t("common.updateFailed")),
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{t("patients.edit")}</DialogTitle>
          <DialogDescription>{patient.recordNumber}</DialogDescription>
        </DialogHeader>
        <div className="grid grid-cols-1 gap-3 py-2 sm:grid-cols-2">
          <label className="flex flex-col gap-1 text-xs font-medium">
            {t("patients.form.firstName")}
            <input
              value={form.firstName}
              onChange={(e) => setForm((f) => ({ ...f, firstName: e.target.value }))}
              className="rounded-lg border border-border px-3 py-2 text-sm"
            />
          </label>
          <label className="flex flex-col gap-1 text-xs font-medium">
            {t("patients.form.lastName")}
            <input
              value={form.lastName}
              onChange={(e) => setForm((f) => ({ ...f, lastName: e.target.value }))}
              className="rounded-lg border border-border px-3 py-2 text-sm"
            />
          </label>
          <label className="flex flex-col gap-1 text-xs font-medium">
            {t("patients.form.dob")}
            <input
              type="date"
              value={form.dob}
              onChange={(e) => setForm((f) => ({ ...f, dob: e.target.value }))}
              className="rounded-lg border border-border px-3 py-2 text-sm"
            />
          </label>
          <label className="flex flex-col gap-1 text-xs font-medium">
            {t("common.status")}
            <select
              value={form.status}
              onChange={(e) =>
                setForm((f) => ({ ...f, status: e.target.value as Patient["status"] }))
              }
              className="rounded-lg border border-border px-3 py-2 text-sm"
            >
              <option value="active">{t("patients.status.active")}</option>
              <option value="inactive">{t("patients.status.inactive")}</option>
              <option value="admitted">{t("patients.status.admitted")}</option>
            </select>
          </label>
          <label className="sm:col-span-2 flex flex-col gap-1 text-xs font-medium">
            {t("patients.form.phone")}
            <input
              value={form.phone}
              onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
              className="rounded-lg border border-border px-3 py-2 text-sm"
            />
          </label>
          <label className="sm:col-span-2 flex flex-col gap-1 text-xs font-medium">
            {t("patients.form.address")}
            <input
              value={form.address}
              onChange={(e) => setForm((f) => ({ ...f, address: e.target.value }))}
              className="rounded-lg border border-border px-3 py-2 text-sm"
            />
          </label>
          <label className="sm:col-span-2 flex flex-col gap-1 text-xs font-medium">
            {t("patients.form.allergies")} {t("patients.form.commaSeparated")}
            <input
              value={form.allergies}
              onChange={(e) => setForm((f) => ({ ...f, allergies: e.target.value }))}
              className="rounded-lg border border-border px-3 py-2 text-sm"
            />
          </label>
          <label className="sm:col-span-2 flex flex-col gap-1 text-xs font-medium">
            {t("patients.detail.chronic")}
            <input
              value={form.chronicConditions}
              onChange={(e) => setForm((f) => ({ ...f, chronicConditions: e.target.value }))}
              className="rounded-lg border border-border px-3 py-2 text-sm"
            />
          </label>
          <label className="sm:col-span-2 flex flex-col gap-1 text-xs font-medium">
            {t("patients.detail.treatments")}
            <input
              value={form.currentTreatments}
              onChange={(e) => setForm((f) => ({ ...f, currentTreatments: e.target.value }))}
              className="rounded-lg border border-border px-3 py-2 text-sm"
            />
          </label>
          <label className="sm:col-span-2 flex flex-col gap-1 text-xs font-medium">
            {t("patients.detail.emergency")}
            <input
              value={form.emergencyContact}
              onChange={(e) => setForm((f) => ({ ...f, emergencyContact: e.target.value }))}
              className="rounded-lg border border-border px-3 py-2 text-sm"
            />
          </label>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            {t("common.cancel")}
          </Button>
          <Button onClick={() => updateMut.mutate()} disabled={updateMut.isPending}>
            {updateMut.isPending ? t("common.saving") : t("common.save")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function AddVisitDialog({
  open,
  onOpenChange,
  onSubmit,
  isPending,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  onSubmit: (v: {
    date: string;
    reason: string;
    doctorName: string;
    specialty: string;
    diagnosis: string;
    treatment?: string;
    notes?: string;
  }) => void;
  isPending: boolean;
}) {
  const t = useT();
  const [form, setForm] = useState({
    date: new Date().toISOString().slice(0, 10),
    reason: "",
    doctorName: "",
    specialty: "",
    diagnosis: "",
    treatment: "",
    notes: "",
  });
  const [errors, setErrors] = useState<Record<string, string>>({});

  const field = (key: keyof typeof form, label: string, required = false, multiline = false) => (
    <div className="flex flex-col gap-1.5">
      <label className="text-xs font-medium">
        {label}
        {required && <span className="text-destructive"> *</span>}
      </label>
      {multiline ? (
        <textarea
          value={form[key]}
          onChange={(e) => setForm((f) => ({ ...f, [key]: e.target.value }))}
          rows={2}
          className="rounded-lg border border-border bg-background px-3 py-2 text-sm focus:border-ring focus:outline-none focus:ring-2 focus:ring-ring/20 resize-none"
        />
      ) : (
        <input
          type={key === "date" ? "date" : "text"}
          value={form[key]}
          onChange={(e) => setForm((f) => ({ ...f, [key]: e.target.value }))}
          className="rounded-lg border border-border bg-background px-3 py-2 text-sm focus:border-ring focus:outline-none focus:ring-2 focus:ring-ring/20"
        />
      )}
      {errors[key] && <span className="text-[11px] text-destructive">{errors[key]}</span>}
    </div>
  );

  const submit = () => {
    const errs: Record<string, string> = {};
    if (!form.date) errs.date = t("patients.validation.required");
    if (!form.reason) errs.reason = t("patients.validation.required");
    if (!form.doctorName) errs.doctorName = t("patients.validation.required");
    if (!form.specialty) errs.specialty = t("patients.validation.required");
    if (!form.diagnosis) errs.diagnosis = t("patients.validation.required");
    setErrors(errs);
    if (Object.keys(errs).length) return;
    onSubmit({
      ...form,
      treatment: form.treatment || undefined,
      notes: form.notes || undefined,
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{t("patients.visit.title")}</DialogTitle>
          <DialogDescription>{t("patients.visit.desc")}</DialogDescription>
        </DialogHeader>
        <div className="grid grid-cols-1 gap-4 py-2 sm:grid-cols-2">
          {field("date", t("patients.visit.date"), true)}
          {field("reason", t("patients.visit.reason"), true)}
          {field("doctorName", t("doctors.col.name"), true)}
          {field("specialty", t("doctors.col.specialty"), true)}
          <div className="sm:col-span-2">
            {field("diagnosis", t("patients.visit.diagnosis"), true, true)}
          </div>
          <div className="sm:col-span-2">
            {field("treatment", t("patients.visit.treatment"), false, true)}
          </div>
          <div className="sm:col-span-2">
            {field("notes", t("patients.visit.notes"), false, true)}
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            {t("common.cancel")}
          </Button>
          <Button onClick={submit} disabled={isPending}>
            {isPending ? t("common.saving") : t("common.save")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="rounded-2xl border border-border bg-card p-5 shadow-[var(--shadow-card)]">
      <h2 className="mb-4 text-sm font-semibold">{title}</h2>
      <div className="flex flex-col gap-3">{children}</div>
    </div>
  );
}

function Item({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="flex items-start gap-3">
      <div className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-md bg-primary-soft text-primary">
        {icon}
      </div>
      <div className="min-w-0">
        <div className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
          {label}
        </div>
        <div className="truncate text-sm">{value}</div>
      </div>
    </div>
  );
}
