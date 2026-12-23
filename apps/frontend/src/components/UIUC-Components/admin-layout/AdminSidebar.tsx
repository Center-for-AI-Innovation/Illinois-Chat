import { type MouseEvent, useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/router'
import { cva } from 'class-variance-authority'
import { ChevronRight, Monitor, Moon, Sun, Undo2 } from 'lucide-react'

import { Avatar, AvatarImage } from '@/components/shadcn/ui/avatar'
import { buttonVariants } from '@/components/shadcn/ui/button'
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@/components/shadcn/ui/collapsible'
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuAction,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
  useSidebar,
} from '@/components/shadcn/ui/sidebar'
import {
  ToggleGroup,
  ToggleGroupItem,
} from '@/components/shadcn/ui/toggle-group'
import { cn } from '@/components/shadcn/lib/utils'
import { useTheme } from '~/contexts/ThemeContext'
import { ADMIN_HOME_PAGE, ADMIN_SETTINGS_PAGES } from './admin-pages'
import { type AdminPage } from './admin-pages.types'
import { readLocationHash, scrollContentToTop } from './adminScroll'
import {
  type ActiveSectionTracker,
  trackActiveSection,
} from './trackActiveSection'

/** Current URL hash, read after mount (SSR has none) and kept in sync. */
function useLocationHash() {
  const router = useRouter()
  const [hash, setHash] = useState('')

  useEffect(() => {
    const update = () => setHash(readLocationHash())
    update()
    router.events.on('hashChangeComplete', update)
    router.events.on('routeChangeComplete', update)
    window.addEventListener('hashchange', update)
    return () => {
      router.events.off('hashChangeComplete', update)
      router.events.off('routeChangeComplete', update)
      window.removeEventListener('hashchange', update)
    }
  }, [router.events])

  return [hash, setHash] as const
}

// Leave cmd/ctrl/shift/middle clicks to the browser (open in new tab, etc.).
const isPlainClick = (e: MouseEvent) =>
  e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey

// leading-none plus truncate clips descenders; a real line height fixes it.
const LABEL_LINE_HEIGHT = '[&>span:last-child]:leading-5'
const PAGE_ITEM_CLASS = cn('font-normal', LABEL_LINE_HEIGHT)

function PageItem({
  page,
  courseName,
  activePath,
  hash,
  onScrollStart,
}: {
  page: AdminPage
  courseName: string
  activePath: string
  hash: string
  /** Called before a click-triggered scroll, so scroll tracking pauses. */
  onScrollStart: () => void
}) {
  const router = useRouter()
  const { isMobile, setOpenMobile } = useSidebar()
  const href = `/${courseName}/${page.path}`
  const isCurrent = activePath === page.path
  const [sectionsOpen, setSectionsOpen] = useState(isCurrent)
  const Icon = page.icon

  // Section links are plain Links: the router updates the URL hash (history
  // and asPath stay correct) and scrolls to the heading, smoothly via the
  // content panel's scroll-smooth. Only the page item on the current page is
  // handled here: back to the top, and the hash cleared through the router.
  const onClick = (e: MouseEvent) => {
    if (isMobile) setOpenMobile(false)
    if (!isCurrent || !isPlainClick(e)) return
    e.preventDefault()
    onScrollStart()
    scrollContentToTop()
    if (window.location.hash)
      void router.replace(href, undefined, { shallow: true, scroll: false })
  }

  if (!page.sections?.length) {
    return (
      <SidebarMenuItem>
        <SidebarMenuButton
          isActive={isCurrent}
          className={PAGE_ITEM_CLASS}
          onClick={onClick}
          render={
            <Link href={href} aria-current={isCurrent ? 'page' : undefined} />
          }
        >
          <Icon aria-hidden="true" />
          <span>{page.title}</span>
        </SidebarMenuButton>
      </SidebarMenuItem>
    )
  }

  // On the page itself, highlight the section in the hash (first by default).
  const activeSection = isCurrent ? hash || page.sections[0]?.id : undefined

  return (
    <Collapsible
      open={sectionsOpen}
      onOpenChange={setSectionsOpen}
      render={<SidebarMenuItem />}
    >
      <SidebarMenuButton
        // An open list highlights the section instead of the page.
        isActive={isCurrent && !sectionsOpen}
        className={PAGE_ITEM_CLASS}
        onClick={onClick}
        render={
          <Link href={href} aria-current={isCurrent ? 'page' : undefined} />
        }
      >
        <Icon aria-hidden="true" />
        <span>{page.title}</span>
      </SidebarMenuButton>
      <CollapsibleTrigger
        render={
          <SidebarMenuAction
            aria-label={`Toggle ${page.title} sections`}
            className="right-1.5 data-panel-open:[&>svg]:rotate-90"
          />
        }
      >
        <ChevronRight aria-hidden="true" className="transition-transform" />
      </CollapsibleTrigger>
      <CollapsibleContent>
        <SidebarMenuSub>
          {page.sections.map((section) => (
            <SidebarMenuSubItem key={section.id}>
              <SidebarMenuSubButton
                className={LABEL_LINE_HEIGHT}
                isActive={activeSection === section.id}
                onClick={(e) => {
                  if (isMobile) setOpenMobile(false)
                  if (isCurrent && isPlainClick(e)) onScrollStart()
                }}
                render={
                  <Link
                    href={`${href}#${section.id}`}
                    aria-current={
                      activeSection === section.id ? 'location' : undefined
                    }
                  />
                }
              >
                <span>{section.title}</span>
              </SidebarMenuSubButton>
            </SidebarMenuSubItem>
          ))}
        </SidebarMenuSub>
      </CollapsibleContent>
    </Collapsible>
  )
}

// Not ThemeToggle: the footer needs a labelled three-way radiogroup.
const THEME_OPTIONS = [
  { value: 'light', label: 'Light', icon: Sun },
  { value: 'dark', label: 'Dark', icon: Moon },
  { value: 'system', label: 'Default', icon: Monitor },
] as const

function ThemeSwitcher() {
  const { theme, setTheme } = useTheme()
  return (
    <ToggleGroup
      value={[theme]}
      onValueChange={(value) => {
        const next = THEME_OPTIONS.find((option) => option.value === value[0])
        if (next) setTheme(next.value)
      }}
      aria-label="Theme"
      spacing={1}
      className="bg-muted h-9 w-full gap-0 rounded-lg p-[3px]"
    >
      {THEME_OPTIONS.map(({ value, label, icon: Icon }) => (
        <ToggleGroupItem
          key={value}
          value={value}
          className="text-foreground data-pressed:bg-background h-full flex-1 gap-2 px-2 data-pressed:shadow-sm [&_svg]:size-4"
        >
          <Icon aria-hidden="true" />
          {label}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  )
}

function SidebarBody({ courseName }: { courseName: string }) {
  const router = useRouter()
  const [hash, setHash] = useLocationHash()
  // "/[course_name]/ai-models" -> "ai-models"
  const activePath = router.pathname.split('/').pop() ?? ''

  // Highlight follows the section scrolled to; clicks pause it (holdTracking).
  const sections = ADMIN_SETTINGS_PAGES.find(
    (page) => page.path === activePath,
  )?.sections
  const tracker = useRef<ActiveSectionTracker | null>(null)
  useEffect(() => {
    if (!sections?.length) return undefined
    const t = trackActiveSection(
      sections.map((section) => section.id),
      setHash,
    )
    tracker.current = t
    return () => {
      t.stop()
      tracker.current = null
    }
  }, [sections, setHash])
  const holdTracking = () => tracker.current?.hold()

  return (
    <>
      <SidebarHeader>
        <div className="flex items-center gap-2 p-2">
          <Avatar shape="square" className="bg-(--illinois-blue) p-1">
            <AvatarImage src="/media/logo_illinois.png" alt="" />
          </Avatar>
          <span className="text-sidebar-foreground truncate text-sm leading-none font-semibold">
            {courseName}
          </span>
        </div>
      </SidebarHeader>
      <div className="px-2">
        <Link
          href={`/${courseName}/chat`}
          className={cn(
            buttonVariants({ variant: 'outline', size: 'lg' }),
            'w-full',
          )}
        >
          <Undo2 aria-hidden="true" />
          Go to Chat
        </Link>
      </div>
      <SidebarContent>
        <SidebarGroup>
          <SidebarMenu>
            <PageItem
              page={ADMIN_HOME_PAGE}
              courseName={courseName}
              activePath={activePath}
              hash={hash}
              onScrollStart={holdTracking}
            />
          </SidebarMenu>
          <SidebarGroupLabel className="text-sidebar-foreground pt-0">
            Project Settings
          </SidebarGroupLabel>
          <SidebarMenu>
            {ADMIN_SETTINGS_PAGES.map((page) => (
              <PageItem
                key={page.path}
                page={page}
                courseName={courseName}
                activePath={activePath}
                hash={hash}
                onScrollStart={holdTracking}
              />
            ))}
          </SidebarMenu>
        </SidebarGroup>
      </SidebarContent>
      <SidebarFooter className="border-sidebar-border border-t">
        <ThemeSwitcher />
      </SidebarFooter>
    </>
  )
}

const desktopSidebarVariants = cva(
  'overflow-hidden transition-[width] duration-200 ease-linear',
  {
    variants: { open: { true: '', false: 'w-0 min-w-0' } },
  },
)

// Desktop: an in-panel column that the header trigger shows/hides.
// Mobile: the shadcn Sidebar's built-in Sheet.
export function AdminSidebar({ courseName }: { courseName: string }) {
  const { isMobile, open } = useSidebar()

  if (isMobile) {
    return (
      <Sidebar>
        <SidebarBody courseName={courseName} />
      </Sidebar>
    )
  }
  // Stay mounted when closed and collapse the width, so the header trigger
  // animates the panel instead of snapping it between one and two columns.
  // `inert` takes the hidden links out of the tab order.
  return (
    <Sidebar
      collapsible="none"
      aria-label="Project settings"
      inert={!open}
      className={desktopSidebarVariants({ open })}
    >
      {/* Fixed width so content clips instead of reflowing while collapsing. */}
      <div className="flex h-full min-h-0 w-(--sidebar-width) shrink-0 flex-col">
        <SidebarBody courseName={courseName} />
      </div>
    </Sidebar>
  )
}
