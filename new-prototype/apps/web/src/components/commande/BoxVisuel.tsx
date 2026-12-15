"use client";

import Image from "next/image";
import { useState } from "react";
import type { ImageBox } from "@/server/commandes/catalogue";
import { IconGift } from "./icons";

/** The box picture (or its theme's), replaced by a drawn placeholder when missing or broken. */
export function BoxVisuel({
  image,
  sizes,
  priority = false,
}: {
  image: ImageBox | null;
  sizes: string;
  priority?: boolean;
}) {
  const [broken, setBroken] = useState(false);
  if (!image || broken) {
    return (
      <div className="tmp-commande-visuel" aria-hidden="true">
        <IconGift className="tmp-commande-visuel__icon" />
      </div>
    );
  }
  return (
    <Image
      src={image.url}
      alt=""
      fill
      sizes={sizes}
      priority={priority}
      onError={() => setBroken(true)}
    />
  );
}
