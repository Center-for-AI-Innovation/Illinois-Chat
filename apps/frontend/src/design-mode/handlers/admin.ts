import { http, HttpResponse } from 'msw'
import type { PlatformSettingsResponse } from '~/hooks/queries/useFetchPlatformSettings'
import { DEFAULT_NAVBAR_BRANDING_SETTINGS } from '~/utils/platformSettings.schema'

const settings: PlatformSettingsResponse = {
  settings: {
    announcementBanner: {
      enabled: false,
      message: 'Illinois Chat will be down for maintenance Saturday 2-4 AM.',
      linkText: 'Learn more',
      linkUrl: 'https://illinois.edu',
    },
    maintenance: {
      enabled: false,
      titleText: 'We will be right back',
      bodyText: 'Illinois Chat is undergoing scheduled maintenance.',
    },
    navbarBranding: DEFAULT_NAVBAR_BRANDING_SETTINGS,
  },
  version: 'design-mode-1',
  bannerState: 'configured',
  updatedAt: '2026-11-30T15:00:00Z',
  updatedBy: 'admin@illinois.edu',
}

export const adminHandlers = [
  http.get('*/api/admin/settings', () => HttpResponse.json(settings)),
  http.put('*/api/admin/settings', () => HttpResponse.json(settings)),
  http.get('*/api/admin/superAdmins', () =>
    HttpResponse.json({
      envAdmins: ['admin@illinois.edu'],
      grantedAdmins: ['ops@illinois.edu'],
    }),
  ),
  http.all('*/api/admin/superAdmins', () =>
    HttpResponse.json({ success: true }),
  ),
  http.get('*/api/admin/frozenProjects', () =>
    HttpResponse.json({
      projects: [
        {
          course_name: 'Old-Course-2023',
          course_owner: 'former.ta@illinois.edu',
          is_private: true,
        },
      ],
    }),
  ),
  http.all('*/api/admin/frozenProjects', () =>
    HttpResponse.json({ success: true }),
  ),
  http.get('*/api/UIUC-api/projectConnections/list', () =>
    HttpResponse.json({ connections: [] }),
  ),
]
