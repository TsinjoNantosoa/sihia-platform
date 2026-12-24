import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { Mail, Lock, Loader2, Brain, LineChart, PhoneCall, ShieldCheck } from "lucide-react";
import { SidebarBrand } from "@/components/brand/SidebarBrand";
import { SihiaLogo } from "@/components/brand/SihiaLogo";
import { useAuth } from "@/lib/auth/store";
import { useT, useI18n } from "@/lib/i18n/store";
import { LOCALES, type Locale } from "@/lib/i18n/dictionaries";
import { toast } from "sonner";

export const Route = createFileRoute("/login")({
  head: () => ({
    meta: [
      { title: "Connexion — SIHIA" },
      { name: "description", content: "Connectez-vous à la plateforme SIHIA." },
    ],
  }),
  component: LoginPage,
});

const CAPABILITIES = [
  { key: "login.marketing.capability.rag", icon: Brain },
  { key: "login.marketing.capability.analytics", icon: LineChart },
  { key: "login.marketing.capability.voice", icon: PhoneCall },
  { key: "login.marketing.capability.rbac", icon: ShieldCheck },
] as const;

function LoginPage() {
  const t = useT();
  const { locale, setLocale } = useI18n();
  const login = useAuth((s) => s.login);
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!email || !password) {
      setError(t("login.error"));
      return;
    }
    setLoading(true);
    try {
      await login(email.trim(), password);
      toast.success(t("login.submit"));
      navigate({ to: "/dashboard" });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "";
      if (msg.includes("Failed to fetch") || msg.includes("NetworkError")) {
        setError(t("login.backendUnreachable"));
      } else if (msg && msg !== "AUTH_FAILED") {
        setError(msg);
      } else {
        setError(t("login.error"));
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="grid min-h-[100dvh] w-full lg:grid-cols-2">
      <div className="flex items-center justify-center bg-background p-6 sm:p-12">
        <div className="w-full max-w-sm">
          <div className="mb-8 lg:hidden">
            <SidebarBrand />
          </div>

          <h1 className="text-2xl font-semibold tracking-tight">{t("login.title")}</h1>
          <p className="mt-1 text-sm text-muted-foreground">{t("login.subtitle")}</p>

          <form onSubmit={onSubmit} className="mt-8 flex flex-col gap-4">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="email" className="text-xs font-medium text-foreground">
                {t("login.email")}
              </label>
              <div className="flex items-center gap-2 rounded-lg border border-border bg-card px-3 py-2.5 transition-colors focus-within:border-ring focus-within:ring-2 focus-within:ring-ring/20">
                <Mail className="size-4 text-muted-foreground" aria-hidden />
                <input
                  id="email"
                  data-testid="login-email"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full bg-transparent text-sm focus:outline-none"
                  placeholder={t("common.emailPlaceholder")}
                />
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="password" className="text-xs font-medium text-foreground">
                {t("login.password")}
              </label>
              <div className="flex items-center gap-2 rounded-lg border border-border bg-card px-3 py-2.5 transition-colors focus-within:border-ring focus-within:ring-2 focus-within:ring-ring/20">
                <Lock className="size-4 text-muted-foreground" aria-hidden />
                <input
                  id="password"
                  data-testid="login-password"
                  type="password"
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full bg-transparent text-sm focus:outline-none"
                  placeholder="••••••••"
                />
              </div>
            </div>

            {error ? (
              <div
                role="alert"
                className="rounded-lg border border-destructive/30 bg-destructive-soft px-3 py-2 text-xs text-destructive"
              >
                {error}
              </div>
            ) : null}

            <button
              type="submit"
              data-testid="login-submit"
              disabled={loading}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/30 disabled:opacity-60"
            >
              {loading ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
              {t("login.submit")}
            </button>

            <div className="flex items-center justify-between text-xs">
              <Link to="/forgot-password" className="text-primary hover:underline">
                {t("login.forgot")}
              </Link>
              <div className="flex gap-1.5 text-muted-foreground">
                {LOCALES.map((l) => (
                  <button
                    key={l.code}
                    type="button"
                    onClick={() => setLocale(l.code as Locale)}
                    className={`rounded px-1.5 py-0.5 text-[10px] uppercase transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/30 ${
                      locale === l.code
                        ? "bg-primary-soft font-semibold text-primary"
                        : "hover:text-foreground"
                    }`}
                  >
                    {l.code}
                  </button>
                ))}
              </div>
            </div>

            <p className="rounded-lg border border-dashed border-border bg-muted/40 px-3 py-2 text-center text-[11px] text-muted-foreground">
              {t("login.demoHint")}
            </p>
          </form>
        </div>
      </div>

      <div className="relative hidden overflow-hidden bg-gradient-to-br from-[oklch(0.28_0.06_250)] via-[oklch(0.32_0.08_235)] to-[oklch(0.35_0.07_165)] lg:block">
        <div
          className="absolute inset-0 opacity-15"
          style={{
            backgroundImage:
              "radial-gradient(circle at 20% 20%, white 0, transparent 35%), radial-gradient(circle at 80% 70%, white 0, transparent 35%)",
          }}
          aria-hidden
        />
        <div className="relative flex h-full flex-col justify-between gap-10 p-12">
          <div className="flex items-center gap-2.5">
            <SihiaLogo variant="icon" decorative className="size-10 shrink-0 opacity-95" />
            <span className="text-xl font-semibold tracking-tight text-white">SIHIA</span>
          </div>

          <div className="space-y-6 text-white">
            <h2 className="max-w-lg text-3xl font-semibold leading-tight tracking-tight">
              {t("login.marketing.title")}
            </h2>
            <p className="max-w-md text-sm leading-relaxed text-white/85">
              {t("login.marketing.subtitle")}
            </p>
            <div className="grid grid-cols-2 gap-3 pt-2">
              {CAPABILITIES.map(({ key, icon: Icon }) => (
                <div
                  key={key}
                  className="flex items-center gap-2.5 rounded-xl border border-white/15 bg-white/8 px-3 py-2.5"
                >
                  <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-white/10">
                    <Icon className="size-4 text-white/90" aria-hidden />
                  </span>
                  <span className="text-sm font-medium text-white/95">{t(key)}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between text-xs text-white/60">
            <span>{t("login.marketing.footer")}</span>
            <span>© 2026 SIHIA</span>
          </div>
        </div>
      </div>
    </div>
  );
}
