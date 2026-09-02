import { Check, X, ShieldCheck, ShieldAlert, ShieldQuestion } from "lucide-react";

import { cn } from "@/lib/utils";
import type { SiteInfoResult } from "@/lib/audit/types";

function Row({
  ok,
  label,
  detail,
}: {
  ok: boolean;
  label: string;
  detail?: string;
}) {
  return (
    <li className="flex items-start gap-3 py-2.5">
      <span
        className={cn(
          "mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full",
          ok ? "bg-brand/10 text-brand-ink" : "bg-score-poor/10 text-score-poor-ink"
        )}
      >
        {ok ? <Check className="h-3 w-3" aria-hidden /> : <X className="h-3 w-3" aria-hidden />}
      </span>
      <span className="flex-1 text-sm text-fg-secondary">
        {label}
        {detail && (
          <span className="mt-0.5 block break-words text-xs text-fg-muted">{detail}</span>
        )}
      </span>
    </li>
  );
}

function SslStatus({ ssl }: { ssl: SiteInfoResult["ssl"] }) {
  if (!ssl.checked) {
    return (
      <li className="flex items-start gap-3 py-2.5">
        <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-surface-2 text-fg-muted">
          <ShieldQuestion className="h-3 w-3" aria-hidden />
        </span>
        <span className="flex-1 text-sm text-fg-secondary">
          SSL certificate
          <span className="mt-0.5 block text-xs text-fg-muted">
            Not on HTTPS, or the certificate couldn&apos;t be reached.
          </span>
        </span>
      </li>
    );
  }

  const expiring = ssl.daysUntilExpiry !== null && ssl.daysUntilExpiry < 30;
  const Icon = !ssl.valid ? ShieldAlert : expiring ? ShieldAlert : ShieldCheck;
  const tone = !ssl.valid
    ? "bg-score-poor/10 text-score-poor-ink"
    : expiring
      ? "bg-score-ok/10 text-score-ok-ink"
      : "bg-brand/10 text-brand-ink";

  const detail = !ssl.valid
    ? "Not trusted by browsers"
    : [
        ssl.issuer && `Issued by ${ssl.issuer}`,
        ssl.daysUntilExpiry !== null &&
          (ssl.daysUntilExpiry < 0
            ? "Expired"
            : `Expires in ${ssl.daysUntilExpiry} day${ssl.daysUntilExpiry === 1 ? "" : "s"}`),
      ]
        .filter(Boolean)
        .join(" · ");

  return (
    <li className="flex items-start gap-3 py-2.5">
      <span className={cn("mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full", tone)}>
        <Icon className="h-3 w-3" aria-hidden />
      </span>
      <span className="flex-1 text-sm text-fg-secondary">
        SSL certificate
        {detail && <span className="mt-0.5 block text-xs text-fg-muted">{detail}</span>}
      </span>
    </li>
  );
}

export function SiteInfoCard({ siteInfo }: { siteInfo: SiteInfoResult | undefined }) {
  if (!siteInfo || siteInfo.status === "unavailable") return null;

  const { meta, robots, ssl, techStack } = siteInfo;

  return (
    <div className="rounded-2xl border border-border bg-surface-1 p-6 shadow-elev-1">
      <h3 className="text-h3">Site details</h3>
      <p className="mt-1 text-xs text-fg-muted">
        Extra detail beyond the score — doesn&apos;t affect it.
      </p>

      {(meta.title || meta.description) && (
        <div className="mt-4 rounded-lg border border-hairline bg-surface-2/60 p-3">
          <p className="truncate text-sm font-medium text-brand-ink">
            {meta.title ?? "(no title)"}
          </p>
          <p className="mt-1 line-clamp-2 text-xs text-fg-muted">
            {meta.description ?? "(no meta description)"}
          </p>
        </div>
      )}

      <ul className="mt-2 divide-y divide-[hsl(var(--hairline)/0.07)]">
        <Row ok={meta.favicon} label="Favicon" />
        <Row ok={!!meta.ogImage} label="Social preview image (og:image)" />
        <Row ok={robots.robotsTxtPresent && !robots.robotsTxtBlocksAll} label="robots.txt" detail={robots.robotsTxtBlocksAll ? "Blocks all crawlers" : undefined} />
        <Row ok={robots.sitemapPresent} label="Sitemap" />
        <SslStatus ssl={ssl} />
      </ul>

      {techStack.detected.length > 0 && (
        <div className="mt-4">
          <p className="text-xs font-semibold uppercase tracking-widest text-fg-muted">
            Detected
          </p>
          <ul className="mt-2 flex flex-wrap gap-1.5">
            {techStack.detected.map((t) => (
              <li
                key={t}
                className="rounded-full border border-border bg-surface-2 px-2.5 py-1 text-xs font-medium text-fg-secondary"
              >
                {t}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
