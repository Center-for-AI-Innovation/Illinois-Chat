# Super admins

A super admin is a platform operator. Chatbot admins manage the chatbots they belong to; a super admin can reach every chatbot and runs the platform-wide console at `/admin`.

## What a super admin can do

- **See every chatbot.** The project list, chatbot search and the home page chatbot sections return every chatbot that is not frozen, not only the ones the account owns or administers.
- **Open and edit any chatbot.** A chatbot's admin pages and the project APIs treat a super admin as a chatbot admin, without the account being listed on the chatbot.
- **Use the `/admin` console**, linked from the navbar for super admins only:
    - **Platform**: the announcement banner, maintenance mode and navbar branding.
    - **Connections**: create, edit and delete [external connections](external-connections.md).
    - **Frozen projects**: list frozen chatbots and recover (unfreeze) one.
    - **Users**: grant and revoke super-admin access (see below).

Frozen chatbots stay hidden and blocked for super admins too. The Frozen projects tab is the only way to bring one back.

## How super admins are configured

The effective list is the union of two sources:

1. **The environment allowlist**: `SUPER_ADMIN_EMAILS` and `NEXT_PUBLIC_SUPER_ADMIN_EMAILS`, comma-separated and case-insensitive. This is the recovery floor: these entries cannot be removed from `/admin`, so a Redis outage or a wiped key never locks everyone out. Set at least one address.
2. **Grants from `/admin` → Users**, stored in the `platform:super_admins` Redis set. They take effect and are revoked immediately, with no redeploy. The console refuses to remove the last granted admin when the environment allowlist is empty.

The two environment variables do different jobs, so set both to the same value:

| Variable | Read | Used for |
| --- | --- | --- |
| `SUPER_ADMIN_EMAILS` | at runtime, server only | API authorization and the `/admin` access check |
| `NEXT_PUBLIC_SUPER_ADMIN_EMAILS` | inlined by `next build` | hiding super admins from chatbot member lists in the browser |

Whether the browser shows super-admin controls (the `/admin` link, settings on any chatbot) is decided by the server, through `/api/admin/me`, so it covers Redis grants too.

### Where to set them

| Deployment | `SUPER_ADMIN_EMAILS` | `NEXT_PUBLIC_SUPER_ADMIN_EMAILS` |
| --- | --- | --- |
| Local dev (`start-dev.sh`, `npm run local`) | `apps/frontend/.env` | `apps/frontend/.env`; restart the dev server after changing it |
| Docker Compose (full stack) | root `.env`; Compose passes it to the frontend container | not passed as a build arg, so it is set only if an `apps/frontend/.env` existed when the image was built ([What the images contain](configuration.md#what-the-images-contain)) |
| GitHub image workflows (ECS) | the frontend task definition's environment | repository variable `vars.NEXT_PUBLIC_SUPER_ADMIN_EMAILS`; changing it needs a frontend rebuild ([Cloud deployment](cloud-deployment.md)) |

## Super admins and chatbot admins

Chatbot admins are the `course_admins` list stored on each chatbot. Super admins are no longer added to that list: their access is checked live from the sources above, which is what makes revoking a grant take effect at once. Older chatbots may still list super-admin addresses in `course_admins`; those are being cleaned up in [#468](https://github.com/Center-for-AI-Innovation/Illinois-Chat/issues/468). `DEFAULT_COURSE_ADMINS` is deprecated and ignored.

## Troubleshooting

- **`403` "This action requires super-admin privileges"** from `/api/admin/*` or the external-connections CLI: the signed-in email is not in `SUPER_ADMIN_EMAILS` (check the frontend container's environment, not only `.env`) or in the Redis grants. Emails are matched case-insensitively against the token's `email` claim.
- **No `/admin` link or settings controls**: the server does not consider the account a super admin, so check the same two sources. The `NEXT_PUBLIC_` build arg does not affect these controls.
- **Super admins show up in a chatbot's member list**: `NEXT_PUBLIC_SUPER_ADMIN_EMAILS` was empty at build time. Set it and rebuild the frontend image.
- **The Users tab warns that granted admins could not be read**: Redis is unreachable. Environment admins still work; grants come back when Redis does.
