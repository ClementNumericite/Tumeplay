"use client";

import Image from "next/image";
import { useState } from "react";
import type { Image as CmsImageData } from "@/server/contenus";
import { ImageFallback, type ImageFallbackProps } from "./ImageFallback";

export interface CmsImageProps {
  image: CmsImageData | null;
  /** Empty: the picture is decorative (the card title already names it). */
  alt?: string;
  sizes: string;
  priority?: boolean;
  fallback?: ImageFallbackProps;
}

/** A CMS picture that fills its frame, replaced by the designed fallback when absent or broken. */
export function CmsImage({ image, alt, sizes, priority = false, fallback }: CmsImageProps) {
  const [broken, setBroken] = useState(false);
  if (!image || broken) return <ImageFallback {...fallback} />;
  return (
    <Image
      src={image.url}
      alt={alt ?? image.alt}
      fill
      sizes={sizes}
      priority={priority}
      onError={() => setBroken(true)}
    />
  );
}
