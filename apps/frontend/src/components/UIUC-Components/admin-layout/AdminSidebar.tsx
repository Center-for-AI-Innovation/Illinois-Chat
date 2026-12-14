import { type MouseEvent, useEffect, useState } from 'react'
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
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from '@/components/shadcn/ui/dropdown-menu'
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
import { ADMIN_HOME_PAGE, ADMIN_SETTINGS_PAGES } from './admin-pages'
import { type AdminPage } from './admin-pages.types'
import { readLocationHash, scrollContentToTop } from './adminScroll'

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

  return hash
}

// Leave cmd/ctrl/shift/middle clicks to the browser (open in new tab, etc.).
const isPlainClick = (e: MouseEvent) =>
  e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey

function PageItem({
  page,
  courseName,
  activePath,
  hash,
  collapsed,
}: {
  page: AdminPage
  courseName: string
  activePath: string
  hash: string
  collapsed: boolean
}) {
  const router = useRouter()
  const [menuOpen, setMenuOpen] = useState(false)
  const { isMobile, setOpenMobile } = useSidebar()
  const href = `/${courseName}/${page.path}`
  const isCurrent = activePath === page.path
  const Icon = page.icon

  // Section links are plain Links: the router updates the URL hash (history
  // and asPath stay correct) and scrolls to the heading, smoothly via the
  // content panel's scroll-smooth. Only the page item on the current page is
  // handled here: back to the top, and the hash cleared through the router.
  const onClick = (e: MouseEvent) => {
    if (isMobile) setOpenMobile(false)
    if (!isCurrent || !isPlainClick(e)) return
    e.preventDefault()
    scrollContentToTop()
    void router.replace(href, undefined, { shallow: true, scroll: false })
  }

  if (!page.sections?.length) {
    return (
      <SidebarMenuItem>
        <SidebarMenuButton
          tooltip={page.title}
          isActive={isCurrent}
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

  // In the rail there is no room for the section list: a click opens a
  // flyout with the sections instead of navigating. Hover only shows the
  // page-name tooltip, which is hidden while the flyout is open.
  if (collapsed) {
    return (
      <SidebarMenuItem>
        <DropdownMenu open={menuOpen} onOpenChange={setMenuOpen}>
          <SidebarMenuButton
            tooltip={{ children: page.title, hidden: menuOpen }}
            isActive={isCurrent}
            aria-current={isCurrent ? 'page' : undefined}
            render={<DropdownMenuTrigger />}
          >
            <Icon aria-hidden="true" />
            <span>{page.title}</span>
          </SidebarMenuButton>
          <DropdownMenuContent side="right" align="start">
            <DropdownMenuGroup>
              <DropdownMenuLabel>{page.title}</DropdownMenuLabel>
              {page.sections.map((section) => (
                <DropdownMenuItem
                  key={section.id}
                  render={<Link href={`${href}#${section.id}`} />}
                >
                  {section.title}
                </DropdownMenuItem>
              ))}
            </DropdownMenuGroup>
          </DropdownMenuContent>
        </DropdownMenu>
      </SidebarMenuItem>
    )
  }

  // On the page itself, highlight the section in the hash (first by default).
  const activeSection = isCurrent ? hash || page.sections[0]?.id : undefined

  return (
    <Collapsible defaultOpen={isCurrent} render={<SidebarMenuItem />}>
      <SidebarMenuButton
        isActive={isCurrent}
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
            className="top-2 data-panel-open:[&>svg]:rotate-90"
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
                isActive={activeSection === section.id}
                onClick={() => isMobile && setOpenMobile(false)}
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

const THEME_OPTIONS = [
  { value: 'light', label: 'Light', icon: Sun },
  { value: 'dark', label: 'Dark', icon: Moon },
  { value: 'system', label: 'Default', icon: Monitor },
] as const

function ThemeSwitcher({ collapsed }: { collapsed: boolean }) {
  const { theme, setTheme } = useTheme()

  if (collapsed) {
    // The rail has room for one icon: show the current theme, and cycle to
    // the next one on each click.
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

  return (
    <ToggleGroup
      value={[theme]}
      onValueChange={(value) => {
        const next = THEME_OPTIONS.find((option) => option.value === value[0])
        if (next) setTheme(next.value)
      }}
      aria-label="Theme"
      spacing={1}
      className="bg-muted w-full rounded-lg p-1"
    >
      {THEME_OPTIONS.map(({ value, label, icon: Icon }) => (
        <ToggleGroupItem
          key={value}
          value={value}
          className="text-foreground data-pressed:bg-background flex-1 gap-1.5 data-pressed:shadow-sm [&_svg]:size-4"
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
  const hash = useLocationHash()
  const { open, isMobile } = useSidebar()
  // The icon rail is desktop-only. The mobile Sheet shares this body, and
  // `open` there still carries the desktop state, so it must not apply.
  const collapsed = !open && !isMobile
  // "/[course_name]/ai-models" -> "ai-models"
  const activePath = router.pathname.split('/').pop() ?? ''

  return (
    <>
      <SidebarHeader>
        <div className="flex items-center gap-2 p-2">
          <Avatar shape="square" className="bg-(--illinois-blue) p-1">
            <AvatarImage src="/media/logo_illinois.png" alt="" />
          </Avatar>
          {!collapsed && (
            <span className="text-sidebar-foreground truncate text-sm leading-none font-semibold">
              {courseName}
            </span>
          )}
        </div>
      </SidebarHeader>
      <div className="px-2">
        {collapsed ? (
          <>
            <Tooltip>
              <TooltipTrigger
                render={
                  <Link
                    href={`/${courseName}/chat`}
                    aria-label="Go to Chat"
                    className={buttonVariants({
                      variant: 'ghost',
                      size: 'icon-sm',
                    })}
                  />
                }
              >
                <Undo2 aria-hidden="true" />
              </TooltipTrigger>
              <TooltipContent side="right">Go to Chat</TooltipContent>
            </Tooltip>
            <div
              role="separator"
              className="bg-sidebar-border mx-auto mt-2 h-px w-8"
            />
          </>
        ) : (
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
        )}
      </div>
      <SidebarContent>
        <SidebarGroup>
          <SidebarMenu>
            <PageItem
              page={ADMIN_HOME_PAGE}
              courseName={courseName}
              activePath={activePath}
              hash={hash}
              collapsed={collapsed}
            />
          </SidebarMenu>
          <SidebarGroupLabel className="group-data-[collapsible=icon]:pointer-events-none">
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
                collapsed={collapsed}
              />
            ))}
          </SidebarMenu>
        </SidebarGroup>
      </SidebarContent>
      <SidebarFooter className="border-sidebar-border border-t">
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
export function AdminSidebar({ courseName }: { courseName: string }) {
  const { isMobile, open } = useSidebar()

  if (isMobile) {
    return (
      <Sidebar>
        <SidebarBody courseName={courseName} />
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
      <SidebarBody courseName={courseName} />
    </Sidebar>
  )
}
