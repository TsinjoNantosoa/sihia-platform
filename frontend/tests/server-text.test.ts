import { describe, expect, test } from "vitest";

import type { Alert } from "../src/lib/api/types";
import { DICTIONARIES, type Locale } from "../src/lib/i18n/dictionaries";
import { translateServerText } from "../src/lib/i18n/serverText";
import { lastObservedDate } from "../src/lib/ml/today";
import { getAlertDestination, getAlertText } from "../src/lib/notifications/alertActions";

const translator = (locale: Locale) => (key: string, vars?: Record<string, string | number>) =>
  Object.entries(vars ?? {}).reduce(
    (text, [name, value]) => text.replaceAll(`{{${name}}}`, String(value)),
    DICTIONARIES[locale][key] ?? key,
  );

const noShowAlert: Alert = {
  id: "al-noshow",
  level: "critical",
  title: "Risque d'absences (no-show)",
  description: "28 rendez-vous à risque élevé d'absence sur 7 jours. Envoyer des rappels ciblés.",
  area: "Rappels",
  createdAt: "2026-12-23T15:31:00Z",
  params: { count: 28 },
  action: { code: "reminderList", href: "/prediction", label: "Liste à rappeler" },
};

describe("dictionaries", () => {
  test.each(["en", "ar"] as const)("%s has the same keys and variables as fr", (locale) => {
    const variables = (text: string) => (text.match(/{{\s*\w+\s*}}/g) ?? []).sort();
    expect(Object.keys(DICTIONARIES[locale]).sort()).toEqual(Object.keys(DICTIONARIES.fr).sort());
    for (const [key, text] of Object.entries(DICTIONARIES.fr)) {
      expect(variables(DICTIONARIES[locale][key]), key).toEqual(variables(text));
    }
  });
});

describe("server texts", () => {
  test("alerts follow the interface language", () => {
    expect(getAlertText(noShowAlert, translator("en"))).toEqual({
      title: "No-show risk",
      description:
        "28 appointments at high no-show risk over the next 7 days. Send targeted reminders.",
      area: "Reminders",
    });
    expect(getAlertDestination(noShowAlert, translator("en"))?.label).toBe("Reminder list");
  });

  test("the French wording is unchanged", () => {
    const { title, description, area } = noShowAlert;
    expect(getAlertText(noShowAlert, translator("fr"))).toEqual({ title, description, area });
  });

  test("an older API without values keeps its own sentence", () => {
    const text = getAlertText({ ...noShowAlert, params: undefined }, translator("en"));
    expect(text.description).toBe(noShowAlert.description);
  });

  test("an unknown code keeps the received text", () => {
    expect(translateServerText(translator("en"), "alert.action.undefined", "Ouvrir")).toBe(
      "Ouvrir",
    );
  });
});

describe("forecast chart", () => {
  test("puts the today marker on the last observed day, even with zero patients", () => {
    expect(
      lastObservedDate([
        { date: "2026-12-22", actual: 14 },
        { date: "2026-12-23", actual: 0 },
        { date: "2026-12-24", forecast: 16, upper: 19, lower: 13 },
      ]),
    ).toBe("2026-12-23");
    expect(lastObservedDate([])).toBeUndefined();
  });
});
