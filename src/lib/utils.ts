import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

/**
 * An absolute URL on this app, for emails and Stripe redirects.
 * Prefers NEXT_PUBLIC_APP_URL, then Vercel's production domain (stable, unlike
 * VERCEL_URL, which names one deployment), then the deployment URL for previews.
 * Falls back to localhost only outside production.
 */
export function getAbsoluteUrl(path: string = "") {
  const normalizedPath = path && !path.startsWith("/") ? `/${path}` : path;

  if (process.env.NEXT_PUBLIC_APP_URL) {
    return `${process.env.NEXT_PUBLIC_APP_URL.replace(/\/+$/, "")}${normalizedPath}`;
  }
  if (process.env.VERCEL_ENV === "production" && process.env.VERCEL_PROJECT_PRODUCTION_URL) {
    return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}${normalizedPath}`;
  }
  if (process.env.VERCEL_URL) {
    return `https://${process.env.VERCEL_URL}${normalizedPath}`;
  }
  if (process.env.NODE_ENV === "production") {
    throw new Error("Set NEXT_PUBLIC_APP_URL: there is no URL to build links from");
  }
  return `http://localhost:3000${normalizedPath}`;
}
