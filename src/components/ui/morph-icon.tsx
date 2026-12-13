"use client";

import { MorphIcon, type MorphIconProps } from "morphicons/react";

export function AppMorphIcon({
  reducedMotion = "user",
  spring = "snappy",
  size = 16,
  strokeWidth = 1.5,
  ...props
}: MorphIconProps) {
  return (
    <MorphIcon
      reducedMotion={reducedMotion}
      spring={spring}
      size={size}
      strokeWidth={strokeWidth}
      {...props}
    />
  );
}
