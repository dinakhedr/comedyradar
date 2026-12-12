"use client";

import { useEffect, useState } from "react";

/**
 * The hero's scanning pill: types a city, holds it, unTypes it, then the next
 * (cities from the database). With reduced motion it shows the first city.
 */
export function CityTyper({ cities }: { cities: string[] }) {
  const [text, setText] = useState(cities[0] ?? "");

  useEffect(() => {
    if (cities.length < 2) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let city = 0;
    let len = cities[0].length;
    let typing = false;
    let timer = 0;
    const step = () => {
      const word = cities[city];
      if (typing) {
        len += 1;
        setText(word.slice(0, len));
        timer = window.setTimeout(step, len >= word.length ? ((typing = false), 1600) : 90);
      } else {
        len -= 1;
        setText(word.slice(0, Math.max(len, 0)));
        if (len <= 0) {
          city = (city + 1) % cities.length;
          len = 0;
          typing = true;
          timer = window.setTimeout(step, 260);
        } else timer = window.setTimeout(step, 45);
      }
    };
    timer = window.setTimeout(step, 1600);
    return () => window.clearTimeout(timer);
  }, [cities]);

  return (
    <span className="rh-scan-city">
      {text}
      <span className="rh-caret" aria-hidden="true" />
    </span>
  );
}
