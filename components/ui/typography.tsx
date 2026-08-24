import { cn } from "@/lib/utils";

interface EyebrowProps {
  children: React.ReactNode;
  className?: string;
  /** Render muted instead of brand. */
  muted?: boolean;
  /** Prefix with a small accent tick. */
  tick?: boolean;
}

export function Eyebrow({ children, className, muted, tick }: EyebrowProps) {
  return (
    <span className={cn("eyebrow", muted && "eyebrow-muted", className)}>
      {tick && (
        <span className="h-1.5 w-1.5 rounded-full bg-brand-strong shadow-brand" aria-hidden />
      )}
      {children}
    </span>
  );
}

interface SectionHeadingProps {
  eyebrow?: string;
  title: React.ReactNode;
  lead?: React.ReactNode;
  align?: "left" | "center";
  className?: string;
}

export function SectionHeading({
  eyebrow,
  title,
  lead,
  align = "center",
  className,
}: SectionHeadingProps) {
  return (
    <div
      className={cn(
        "flex flex-col gap-4",
        align === "center" ? "mx-auto max-w-2xl items-center text-center" : "items-start",
        className
      )}
    >
      {eyebrow && <Eyebrow tick>{eyebrow}</Eyebrow>}
      <h2 className="text-h2 text-balance">{title}</h2>
      {lead && (
        <p className="max-w-xl text-lead text-fg-muted text-pretty">{lead}</p>
      )}
    </div>
  );
}
