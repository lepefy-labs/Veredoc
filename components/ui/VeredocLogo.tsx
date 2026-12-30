interface VeredocLogoProps {
  variant?: "full" | "icon" | "wordmark";
  size?: "sm" | "md" | "lg";
  theme?: "light" | "dark";
  className?: string;
}

const iconSizes = { sm: 24, md: 32, lg: 48 };
const fullSizes = {
  sm: { w: 100, h: 22 },
  md: { w: 140, h: 30 },
  lg: { w: 200, h: 44 },
};

function Icon({ size }: { size: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 96 96" fill="none" xmlns="http://www.w3.org/2000/svg">
      <rect width="96" height="96" rx="26" fill="#1B4FD8" />
      <path d="M22 24h21l8 9h23v10H22Z" fill="#a5caff"/>
      <path d="m23 49 18 19 32-35" stroke="#fff" strokeWidth="10" strokeLinecap="round" strokeLinejoin="round"/>
      <circle cx="70" cy="68" r="7" fill="#58f2bf"/>
    </svg>
  );
}

function Wordmark({ w, h, textColor }: { w: number; h: number; textColor: string }) {
  return (
    <svg width={w} height={h} viewBox="0 0 160 36" fill="none" xmlns="http://www.w3.org/2000/svg">
      <text
        fontFamily="var(--font-inter), sans-serif" letterSpacing="-1.25"
        fontWeight="800"
        fontSize="32"
        y="30"
      >
        <tspan fill={textColor}>vere</tspan>
        <tspan fill={textColor === "white" ? "#58f2bf" : "#05755d"}>doc</tspan>
      </text>
    </svg>
  );
}

export default function VeredocLogo({
  variant = "full",
  size = "md",
  theme = "light",
  className,
}: VeredocLogoProps) {
  const iconSize = iconSizes[size];
  const { w, h } = fullSizes[size];
  const textColor = theme === "dark" ? "white" : "#1B4FD8";

  if (variant === "icon") {
    return (
      <span className={className}>
        <Icon size={iconSize} />
      </span>
    );
  }

  if (variant === "wordmark") {
    return (
      <span className={className}>
        <Wordmark w={w} h={h} textColor={textColor} />
      </span>
    );
  }

  return (
    <div className={`flex items-center gap-2.5 ${className ?? ""}`}>
      <Icon size={iconSize} />
      <Wordmark w={w} h={h} textColor={textColor} />
    </div>
  );
}
