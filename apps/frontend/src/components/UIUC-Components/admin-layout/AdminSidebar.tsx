import { type MouseEvent, useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/router'
import { useQuery } from '@tanstack/react-query'
import { cva } from 'class-variance-authority'
import {
  ChevronRight,
  MessageSquareReply,
  Monitor,
  Moon,
  Sun,
  Undo2,
} from 'lucide-react'

import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from '@/components/shadcn/ui/avatar'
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
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/shadcn/ui/tooltip'
import {
  ToggleGroup,
  ToggleGroupItem,
} from '@/components/shadcn/ui/toggle-group'
import { cn } from '@/components/shadcn/lib/utils'
import { useTheme } from '~/contexts/ThemeContext'
import { fetchPresignedUrl } from '~/utils/apiUtils'
import { DEFAULT_NAVBAR_LOGO_SRC } from '~/utils/platformSettings.schema'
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
  collapsed,
  onScrollStart,
}: {
  page: AdminPage
  courseName: string
  activePath: string
  hash: string
  collapsed: boolean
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

  const sections = page.sections ?? []
  const sectionsVisible = sections.length > 0 && sectionsOpen && !collapsed

  // The tooltip only shows in the rail (SidebarMenuButton disables it elsewhere).
  const pageLink = (
    <SidebarMenuButton
      tooltip={page.title}
      // A visible list highlights the section instead of the page.
      isActive={isCurrent && !sectionsVisible}
      className={PAGE_ITEM_CLASS}
      onClick={onClick}
      render={
        <Link href={href} aria-current={isCurrent ? 'page' : undefined} />
      }
    >
      <Icon aria-hidden="true" />
      <span>{page.title}</span>
    </SidebarMenuButton>
  )

  if (!sections.length) return <SidebarMenuItem>{pageLink}</SidebarMenuItem>

  // On the page itself, highlight the section in the hash (first by default).
  const activeSection = isCurrent ? hash || sections[0]?.id : undefined

  return (
    <Collapsible
      open={sectionsOpen}
      onOpenChange={setSectionsOpen}
      render={<SidebarMenuItem />}
    >
      {/* The Collapsible stays in the rail so the link keeps keyboard focus. */}
      {pageLink}
      {!collapsed && (
        <>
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
              {sections.map((section) => (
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
        </>
      )}
    </Collapsible>
  )
}

// Not ThemeToggle: the footer needs a labelled three-way radiogroup.
const THEME_OPTIONS = [
  { value: 'light', label: 'Light', icon: Sun },
  { value: 'dark', label: 'Dark', icon: Moon },
  { value: 'system', label: 'Default', icon: Monitor },
] as const

/** The rail has room for one icon: the current theme, cycling on each click. */
function ThemeCycleButton() {
  const { theme, setTheme } = useTheme()
  const index = Math.max(
    THEME_OPTIONS.findIndex((option) => option.value === theme),
    0,
  )
  const current = THEME_OPTIONS[index]!
  const next = THEME_OPTIONS[(index + 1) % THEME_OPTIONS.length]!
  const label = `Theme: ${current.label}. Switch to ${next.label}`

  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <SidebarMenuButton
          tooltip={label}
          aria-label={label}
          onClick={() => setTheme(next.value)}
        >
          <current.icon aria-hidden="true" />
        </SidebarMenuButton>
      </SidebarMenuItem>
    </SidebarMenu>
  )
}

function ThemeToggleGroup() {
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

function ThemeSwitcher({ collapsed }: { collapsed: boolean }) {
  const ref = useRef<HTMLDivElement>(null)
  const hasFocus = useRef(false)

  // The two controls are different elements, so hand focus over on a toggle.
  useEffect(() => {
    if (!hasFocus.current) return
    const control =
      ref.current?.querySelector<HTMLElement>('[aria-pressed="true"]') ??
      ref.current?.querySelector('button')
    control?.focus()
  }, [collapsed])

  return (
    <div
      ref={ref}
      onFocus={() => (hasFocus.current = true)}
      onBlur={() => (hasFocus.current = false)}
    >
      {collapsed ? <ThemeCycleButton /> : <ThemeToggleGroup />}
    </div>
  )
}

interface AdminSidebarProps {
  courseName: string
  /** Storage key of the project's uploaded logo; empty when it has none. */
  logoKey?: string
}

function ProjectLogo({
  courseName,
  logoKey,
}: {
  courseName: string
  logoKey: string
}) {
  const { data: logoUrl } = useQuery({
    queryKey: ['bannerUrl', courseName, logoKey],
    queryFn: async () => {
      const url = await fetchPresignedUrl(logoKey, courseName)
      if (!url) throw new Error('Failed to fetch logo URL')
      return url
    },
    staleTime: 5 * 60 * 1000,
  })

  return (
    <Avatar shape="square" className="bg-transparent">
      <AvatarImage src={logoUrl} alt="" className="object-contain" />
      <AvatarFallback delay={1000} className="bg-(--illinois-blue) p-1">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={DEFAULT_NAVBAR_LOGO_SRC}
          alt=""
          className="size-full object-contain"
        />
      </AvatarFallback>
    </Avatar>
  )
}

function SidebarBody({ courseName, logoKey }: AdminSidebarProps) {
  const router = useRouter()
  const [hash, setHash] = useLocationHash()
  const { open, isMobile } = useSidebar()
  // The icon rail is desktop-only. The mobile Sheet shares this body, and
  // `open` there still carries the desktop state, so it must not apply.
  const collapsed = !open && !isMobile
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
      {/* Rail spacing follows the Figma rail: 12 px top / 8 px sides, 32 px
          column centred in 48 px, 8 px between logo, Go to Chat, divider and
          the list, 4 px between list items. */}
      <SidebarHeader className={cn(collapsed && 'px-2 pt-3 pb-0')}>
        <div className={cn('flex items-center gap-2', !collapsed && 'p-2')}>
          {logoKey ? (
            <ProjectLogo
              key={logoKey}
              courseName={courseName}
              logoKey={logoKey}
            />
          ) : (
            <Avatar shape="square" className="bg-(--illinois-blue) p-1">
              <AvatarImage src={DEFAULT_NAVBAR_LOGO_SRC} alt="" />
            </Avatar>
          )}
          {!collapsed && (
            <span className="text-sidebar-foreground truncate text-sm leading-none font-semibold">
              {courseName}
            </span>
          )}
        </div>
      </SidebarHeader>
      <div className={cn('px-2', collapsed && 'pt-2')}>
        {/* One link for both states, so a toggle keeps its keyboard focus. */}
        <Tooltip disabled={!collapsed}>
          <TooltipTrigger
            render={
              <Link
                href={`/${courseName}/chat`}
                aria-label="Go to Chat"
                className={
                  collapsed
                    ? buttonVariants({ variant: 'ghost', size: 'icon-sm' })
                    : cn(
                        buttonVariants({ variant: 'outline', size: 'lg' }),
                        'w-full',
                      )
                }
              />
            }
          >
            {collapsed ? (
              <MessageSquareReply aria-hidden="true" />
            ) : (
              <>
                <Undo2 aria-hidden="true" />
                Go to Chat
              </>
            )}
          </TooltipTrigger>
          <TooltipContent side="right">Go to Chat</TooltipContent>
        </Tooltip>
        {collapsed && (
          <div
            role="separator"
            className="bg-sidebar-border mx-auto mt-2 h-px w-8"
          />
        )}
      </div>
      <SidebarContent className="group-data-[collapsible=icon]:overflow-y-auto">
        <SidebarGroup className={cn(collapsed && 'px-2 pt-2 pb-0')}>
          <SidebarMenu className={cn(collapsed && 'gap-1')}>
            <PageItem
              page={ADMIN_HOME_PAGE}
              courseName={courseName}
              activePath={activePath}
              hash={hash}
              collapsed={collapsed}
              onScrollStart={holdTracking}
            />
          </SidebarMenu>
          <SidebarGroupLabel className="text-sidebar-foreground pt-0 group-data-[collapsible=icon]:pointer-events-none">
            Project Settings
          </SidebarGroupLabel>
          <SidebarMenu className={cn(collapsed && 'mt-1 gap-1')}>
            {ADMIN_SETTINGS_PAGES.map((page) => (
              <PageItem
                key={page.path}
                page={page}
                courseName={courseName}
                activePath={activePath}
                hash={hash}
                collapsed={collapsed}
                onScrollStart={holdTracking}
              />
            ))}
          </SidebarMenu>
        </SidebarGroup>
      </SidebarContent>
      <SidebarFooter
        className={cn(
          'border-sidebar-border border-t',
          collapsed && 'border-t-0 px-2 pt-2 pb-3',
        )}
      >
        <ThemeSwitcher collapsed={collapsed} />
      </SidebarFooter>
    </>
  )
}

const desktopSidebarVariants = cva(
  'overflow-hidden transition-[width] duration-200 ease-linear',
  {
    variants: { open: { true: '', false: 'w-(--sidebar-width-icon)' } },
  },
)

// Desktop: an in-panel column that the header trigger expands/collapses to a
// 48 px icon rail.
// Mobile: the shadcn Sidebar's built-in Sheet.
export function AdminSidebar({ courseName, logoKey }: AdminSidebarProps) {
  const { isMobile, open } = useSidebar()

  if (isMobile) {
    return (
      <Sidebar>
        <SidebarBody courseName={courseName} logoKey={logoKey} />
      </Sidebar>
    )
  }
  // Collapsing narrows the width, so the header trigger animates the panel
  // between the full sidebar and the rail. `collapsible="none"` keeps the
  // sidebar in the panel's flow; `group` + `data-collapsible="icon"` switch on
  // the primitives' rail styles (icon-only buttons, hidden sub-menus).
  return (
    <Sidebar
      collapsible="none"
      aria-label="Project settings"
      data-collapsible={open ? '' : 'icon'}
      className={cn('group', desktopSidebarVariants({ open }))}
    >
      {/* Fixed width so content clips instead of reflowing while collapsing. */}
      <div
        className={cn(
          'flex h-full min-h-0 shrink-0 flex-col',
          open ? 'w-(--sidebar-width)' : 'w-(--sidebar-width-icon)',
        )}
      >
        <SidebarBody courseName={courseName} logoKey={logoKey} />
      </div>
    </Sidebar>
  )
}
