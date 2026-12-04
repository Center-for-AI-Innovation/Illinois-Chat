import type { SiteStatus } from '~/hooks/queries/useFetchSiteStatus'
import type { NavbarBranding } from '~/utils/platformSettings.schema'

/** Set `announcementBanner` to a banner object to preview the site-wide bar. */
export const SITE_STATUS: SiteStatus = {
  announcementBanner: null,
  isMaintenanceMode: false,
}

export const NAVBAR_BRANDING: NavbarBranding = {
  primaryWord: 'Illinois',
  secondaryWord: 'Chat',
  logoUrl: null,
}
