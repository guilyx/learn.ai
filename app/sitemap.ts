import type { MetadataRoute } from "next";
import { CHAPTERS } from "@/content/curriculum";

const site = (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/$/, "");

/** Every public page: home, the journey, each chapter and lesson, the playground and the plan. */
export default function sitemap(): MetadataRoute.Sitemap {
  const page = (path: string, priority: number): MetadataRoute.Sitemap[number] => ({ url: `${site}${path}`, changeFrequency: "weekly", priority });
  return [
    page("/", 1),
    page("/learn", 0.9),
    page("/playground", 0.6),
    page("/plan", 0.5),
    ...CHAPTERS.flatMap((c) => [page(`/learn/${c.slug}`, 0.8), ...c.lessons.map((l) => page(`/learn/${c.slug}/${l.slug}`, 0.7))]),
  ];
}
