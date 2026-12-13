import { cn } from "@/lib/utils";

interface SkillVaultMarkProps {
  className?: string;
  size?: number;
}

export function SkillVaultMark({
  className,
  size = 20,
}: SkillVaultMarkProps) {
  const height = Math.round((size * 440) / 660);

  return (
    <svg
      width={size}
      height={height}
      viewBox="0 0 660 440"
      fill="none"
      aria-hidden="true"
      className={cn("shrink-0 text-[#ededed]", className)}
    >
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M330 0L660 439H0L330 0ZM244 251C244 238.85 253.85 229 266 229H394C406.15 229 416 238.85 416 251V381L330 325L244 381V251Z"
        fill="currentColor"
      />
    </svg>
  );
}
