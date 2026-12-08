"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"

import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb"
import { navItemFor } from "@/components/app-sidebar"

/** What one record under a section is called, for the last crumb of a detail page. */
const DETAIL_LABELS: Record<string, string> = {
  "/clients": "Client",
  "/invoices": "Invoice",
  "/projects": "Project",
  "/expenses": "Expense",
}

/** The page you are on, and the section it sits in when it is a detail page. */
export function AppBreadcrumb() {
  const pathname = usePathname()
  const section = navItemFor(pathname)
  if (!section) return null

  const isDetail = pathname !== section.url
  const detail = DETAIL_LABELS[section.url] ?? "Details"

  return (
    <Breadcrumb>
      <BreadcrumbList>
        <BreadcrumbItem>
          {isDetail ? (
            <BreadcrumbLink asChild>
              <Link href={section.url}>{section.title}</Link>
            </BreadcrumbLink>
          ) : (
            <BreadcrumbPage>{section.title}</BreadcrumbPage>
          )}
        </BreadcrumbItem>
        {isDetail && (
          <>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbPage>{detail}</BreadcrumbPage>
            </BreadcrumbItem>
          </>
        )}
      </BreadcrumbList>
    </Breadcrumb>
  )
}
