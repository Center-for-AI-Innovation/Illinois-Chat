#!/usr/bin/env bash
# Runs on every start because --import-realm skips a realm that already exists.
set -euo pipefail

kcadm=/opt/keycloak/bin/kcadm.sh
realm="${NEXT_PUBLIC_KEYCLOAK_REALM:-illinois_chat_realm}"
client_id="${KEYCLOAK_ADMIN_CLIENT_ID:-illinois_chat_admin}"
secret="${KEYCLOAK_ADMIN_CLIENT_SECRET:-}"

if [ -z "$secret" ]; then
	echo "[WARNING] KEYCLOAK_ADMIN_CLIENT_SECRET is not set, so the ${client_id} client was not set up. Member and maintainer names will show as emails only."
	exit 0
fi

"$kcadm" config credentials \
	--server http://keycloak:8080 \
	--realm master \
	--user "${KEYCLOAK_ADMIN_USERNAME:-admin}" \
	--password "${KEYCLOAK_ADMIN_PASSWORD}" >/dev/null

settings=(
	-s enabled=true
	-s protocol=openid-connect
	-s publicClient=false
	-s "secret=${secret}"
	-s serviceAccountsEnabled=true
	-s standardFlowEnabled=false
	-s implicitFlowEnabled=false
	-s directAccessGrantsEnabled=false
)

client_uuid="$("$kcadm" get clients -r "$realm" -q "clientId=${client_id}" --fields id --format csv --noquotes | tail -n 1 | tr -d '\r')"
if [ -z "$client_uuid" ]; then
	client_uuid="$("$kcadm" create clients -r "$realm" -s "clientId=${client_id}" "${settings[@]}" -i | tr -d '\r')"
else
	"$kcadm" update "clients/${client_uuid}" -r "$realm" "${settings[@]}"
fi

sa_uuid="$("$kcadm" get "clients/${client_uuid}/service-account-user" -r "$realm" --fields id --format csv --noquotes | tr -d '\r')"
"$kcadm" add-roles -r "$realm" --uid "$sa_uuid" --cclientid realm-management --rolename view-users

echo "[INFO] Keycloak client ${client_id} is ready, with realm-management view-users."
