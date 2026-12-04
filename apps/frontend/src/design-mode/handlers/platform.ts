import { http, HttpResponse } from 'msw'
import { NAVBAR_BRANDING, SITE_STATUS } from '../fixtures/platform'
import { getActivePersona } from '../personas'

export const platformHandlers = [
  http.get('*/api/UIUC-api/siteStatus', () => HttpResponse.json(SITE_STATUS)),
  http.get('*/api/UIUC-api/navbarBranding', () =>
    HttpResponse.json({ branding: NAVBAR_BRANDING }),
  ),
  http.get('*/api/UIUC-api/getMaintenanceModeDetails', () =>
    HttpResponse.json({ isMaintenanceMode: false }),
  ),
  http.get('*/api/admin/me', () => {
    const persona = getActivePersona()
    if (!persona.email)
      return HttpResponse.json({ error: 'Unauthorized' }, { status: 401 })
    return HttpResponse.json({
      email: persona.email,
      isSuperAdmin: persona.isSuperAdmin,
    })
  }),
]
