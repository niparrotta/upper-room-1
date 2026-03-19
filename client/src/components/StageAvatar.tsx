import { TITLE_ORDER, type TitleName } from "@/lib/badges";

const SIZE_CLASS: Record<string, string> = {
  xs: "w-7 h-7",
  sm: "w-8 h-8",
  md: "w-9 h-9",
  lg: "w-10 h-10",
  xl: "w-20 h-20 sm:w-24 sm:h-24",
  "2xl": "w-24 h-24 sm:w-28 sm:h-28",
};

const TEXT_SIZE: Record<string, string> = {
  xs: "text-[10px]",
  sm: "text-xs",
  md: "text-xs",
  lg: "text-sm",
  xl: "text-3xl sm:text-4xl",
  "2xl": "text-4xl sm:text-5xl",
};

function getRingStyle(title: string): React.CSSProperties {
  const idx = TITLE_ORDER.indexOf(title as TitleName);

  if (idx >= 3) {
    return {
      border: "2px solid hsl(var(--primary) / 0.68)",
      boxShadow:
        "0 0 0 3px hsl(var(--primary) / 0.09), 0 0 18px hsl(var(--primary) / 0.26), 0 0 5px hsl(var(--primary) / 0.16)",
    };
  }
  if (idx === 2) {
    return {
      border: "2px solid hsl(var(--primary) / 0.50)",
      boxShadow:
        "0 0 14px hsl(var(--primary) / 0.20), 0 0 4px hsl(var(--primary) / 0.12)",
    };
  }
  if (idx === 1) {
    return {
      border: "2px solid hsl(var(--primary) / 0.36)",
      boxShadow:
        "0 0 10px hsl(var(--primary) / 0.12), 0 0 3px hsl(var(--primary) / 0.07)",
    };
  }
  return {
    border: "1px solid hsl(var(--primary) / 0.30)",
  };
}

export function StageAvatar({
  src,
  name,
  title = "Seeker",
  size = "lg",
  className = "",
}: {
  src?: string | null;
  name?: string;
  title?: string;
  size?: "xs" | "sm" | "md" | "lg" | "xl" | "2xl";
  className?: string;
}) {
  const sizeClass = SIZE_CLASS[size] ?? SIZE_CLASS.lg;
  const textClass = TEXT_SIZE[size] ?? TEXT_SIZE.lg;
  const ring = getRingStyle(title);
  const initials = name
    ? name
        .split(" ")
        .filter(Boolean)
        .map((w) => w[0])
        .join("")
        .slice(0, 2)
        .toUpperCase()
    : "?";

  if (src) {
    return (
      <img
        src={src}
        alt={name || "Profile"}
        className={`${sizeClass} rounded-full object-cover flex-shrink-0 ${className}`}
        style={ring}
      />
    );
  }

  return (
    <div
      className={`${sizeClass} rounded-full bg-primary/15 flex items-center justify-center flex-shrink-0 ${className}`}
      style={ring}
    >
      <span className={`${textClass} font-bold text-primary`}>{initials}</span>
    </div>
  );
}
