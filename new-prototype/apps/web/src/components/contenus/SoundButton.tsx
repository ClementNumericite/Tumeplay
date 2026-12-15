"use client";

import { Button, IconSound, VisuallyHidden, cx, typo } from "@repo/ui";
import { useEffect, useId, useRef, useState } from "react";

const PLAY_EVENT = "tmp-sound-play";

export interface SoundButtonProps {
  src: string;
  /** What is read aloud, e.g. the content title. */
  label: string;
  className?: string;
}

/** Plays one CMS audio at a time; starting another sound stops this one. */
export function SoundButton({ src, label, className }: SoundButtonProps) {
  const id = useId();
  const audio = useRef<HTMLAudioElement | null>(null);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    const stop = (event: Event) => {
      if ((event as CustomEvent<string>).detail === id) return;
      audio.current?.pause();
      setPlaying(false);
    };
    window.addEventListener(PLAY_EVENT, stop);
    return () => {
      window.removeEventListener(PLAY_EVENT, stop);
      audio.current?.pause();
    };
  }, [id]);

  function toggle() {
    if (playing) {
      audio.current?.pause();
      setPlaying(false);
      return;
    }
    if (!audio.current) {
      audio.current = new Audio(src);
      audio.current.addEventListener("ended", () => setPlaying(false));
      audio.current.addEventListener("error", () => setPlaying(false));
    }
    window.dispatchEvent(new CustomEvent(PLAY_EVENT, { detail: id }));
    audio.current.currentTime = 0;
    void audio.current.play().catch(() => setPlaying(false));
    setPlaying(true);
  }

  return (
    <>
      <Button
        variant="secondary"
        size="md"
        className={cx("tmp-sound-button", className)}
        aria-pressed={playing}
        icon={<IconSound />}
        onClick={toggle}
        data-testid="sound-button"
      >
        <VisuallyHidden>
          {typo(`${playing ? "Arrêter l'écoute" : "Écouter"} : ${label}`)}
        </VisuallyHidden>
      </Button>
      <noscript>
        <audio controls preload="none" src={src} className="tmp-sound-fallback" />
      </noscript>
    </>
  );
}
