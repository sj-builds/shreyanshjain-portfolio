import type projects from "@/data/projects.json";

export function artwork(work: (typeof projects)[number]) {
  return "/work/" + work.id + (work.id === "resumeiq" ? ".svg" : ".webp");
}

// Match the hero's overscan and the image preload in index.html. Reuse that file
// for the contact background so mobile browsers only need one sky texture.
export const earthImage = {
  src: "/orbit/earth.webp",
  srcSet: "/orbit/earth-small.webp 1200w, /orbit/earth.webp 2250w, /orbit/earth-4k.webp 3840w",
  sizes:
    "(max-width: 550px) 246vw, (max-width: 800px) and (max-height: 560px) 106vw, (max-width: 800px) 184vw, (max-width: 1100px) and (min-height: 881px) and (max-aspect-ratio: 9/10) 180vw, 106vw",
  width: 2250,
  height: 1500,
  alt: "",
};
