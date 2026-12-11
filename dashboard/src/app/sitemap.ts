import { MetadataRoute } from "next";

export default function sitemap(): MetadataRoute.Sitemap {
  const baseUrl = "https://syncink.site";
  const now = new Date();

  return [
    { url: `${baseUrl}/`, lastModified: now, priority: 1.0 },
    { url: `${baseUrl}/about`, lastModified: now, priority: 0.9 },
    {
      url: `${baseUrl}/updates`,
      lastModified: now,
      changeFrequency: "daily",
      priority: 0.9,
    },
    { url: `${baseUrl}/audia`, lastModified: now, priority: 0.85 },
    { url: `${baseUrl}/dashboard/radio`, lastModified: now, priority: 0.8 },
    { url: `${baseUrl}/radio/architecture`, lastModified: now, priority: 0.8 },
    { url: `${baseUrl}/radio/architecture/download`, lastModified: now, priority: 0.7 },
    { url: `${baseUrl}/dashboard/tickets/guides`, lastModified: now, priority: 0.7 },
    { url: `${baseUrl}/dashboard/tickets/faq`, lastModified: now, priority: 0.7 },
    { url: `${baseUrl}/dashboard/tickets/status`, lastModified: now, priority: 0.65 },
    { url: `${baseUrl}/dashboard/tickets/terms`, lastModified: now, priority: 0.6 },
    { url: `${baseUrl}/dashboard/tickets/privacy`, lastModified: now, priority: 0.6 },
    { url: `${baseUrl}/apply`, lastModified: now, priority: 0.7 },
    { url: `${baseUrl}/report`, lastModified: now, priority: 0.65 },
    { url: `${baseUrl}/rules`, lastModified: now, priority: 0.7 },
    { url: `${baseUrl}/faq`, lastModified: now, priority: 0.75 },
    { url: `${baseUrl}/terms`, lastModified: now, priority: 0.65 },
    { url: `${baseUrl}/privacy`, lastModified: now, priority: 0.65 },
  ];
}
