import type { Alert, AlertAction } from "@/lib/api/types";
import { translateServerText, type TranslateFn } from "@/lib/i18n/serverText";

export interface AlertDestination {
  href: string;
  label: string;
}

const SAFE_STATIC_TARGETS = new Set([
  "/",
  "/appointments",
  "/analytics",
  "/prediction",
  "/patients",
  "/notifications",
]);

const FALLBACK_DESTINATIONS: Record<string, { href: string; code: string }> = {
  "al-occupancy": { href: "/analytics", code: "analyzeOccupancy" },
  "al-occupancy-warn": { href: "/analytics", code: "viewIndicators" },
  "al-overload": { href: "/prediction", code: "viewForecast" },
  "al-overload-warn": { href: "/appointments", code: "openSchedule" },
  "al-noshow": { href: "/prediction", code: "reminderList" },
  "al-backlog": { href: "/appointments", code: "confirmAppointments" },
  "al-pending": { href: "/appointments", code: "viewAppointments" },
  "al-today-appts": { href: "/appointments", code: "openSchedule" },
  "al-ok": { href: "/", code: "viewDashboard" },
};

export function isSafeNotificationHref(href: string): boolean {
  if (SAFE_STATIC_TARGETS.has(href)) return true;
  return /^\/patients\/[A-Za-z0-9_-]+$/.test(href);
}

/** Titre, description et service d'une alerte dans la langue de l'interface. */
export function getAlertText(alert: Alert, t: TranslateFn) {
  const key = `alert.${alert.id}`;
  return {
    title: translateServerText(t, `${key}.title`, alert.title),
    description: translateServerText(t, `${key}.description`, alert.description, alert.params),
    area: translateServerText(t, `${key}.area`, alert.area),
  };
}

export function getAlertActionLabel(action: AlertAction, t: TranslateFn): string {
  return translateServerText(t, `alert.action.${action.code}`, action.label);
}

export function getAlertDestination(alert: Alert, t: TranslateFn): AlertDestination | null {
  const href = alert.action?.href?.trim();
  const label = alert.action?.label?.trim();
  if (alert.action && href && label && isSafeNotificationHref(href)) {
    return { href, label: getAlertActionLabel({ ...alert.action, label }, t) };
  }
  const fallback = FALLBACK_DESTINATIONS[alert.id];
  return fallback ? { href: fallback.href, label: t(`alert.action.${fallback.code}`) } : null;
}
