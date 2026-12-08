import Link from "next/link"
import { ChevronLeft, ChevronRight } from "lucide-react"
import { Button } from "@/components/ui/button"

interface PaginationProps {
  page: number
  pageCount: number
  /** The list's path, e.g. "/invoices". */
  path: string
  /** Other query parameters to keep, e.g. the status filter. */
  params?: Record<string, string | undefined>
}

/** Previous and next links for a paged list. Renders nothing for a single page. */
export function Pagination({ page, pageCount, path, params = {} }: PaginationProps) {
  if (pageCount <= 1) return null

  const href = (target: number) => {
    const query = new URLSearchParams()
    for (const [key, value] of Object.entries(params)) {
      if (value) query.set(key, value)
    }
    if (target > 1) query.set("page", String(target))
    const qs = query.toString()
    return qs ? `${path}?${qs}` : path
  }

  return (
    <nav aria-label="Pages" className="flex items-center justify-between gap-4 pt-2">
      {page > 1 ? (
        <Button variant="outline" size="sm" asChild>
          <Link href={href(page - 1)} rel="prev"><ChevronLeft className="mr-1 h-4 w-4" /> Previous</Link>
        </Button>
      ) : <span />}
      <span className="text-sm text-muted-foreground">Page {page} of {pageCount}</span>
      {page < pageCount ? (
        <Button variant="outline" size="sm" asChild>
          <Link href={href(page + 1)} rel="next">Next <ChevronRight className="ml-1 h-4 w-4" /></Link>
        </Button>
      ) : <span />}
    </nav>
  )
}
