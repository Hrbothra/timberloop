# Production runbook

## Supported topology

The production Compose deployment runs one non-root Node API behind the unprivileged Nginx frontend and one private PostgreSQL 16 container. Only the frontend publishes a host port. The API uses PostgreSQL and applies pending versioned migrations during startup. Rate limits are process-local, so do not scale the backend above one instance until a shared limiter store is deployed.

## Configure and start

1. Provision a supported Docker host and persistent storage for the `postgres_data` volume.
2. Create an ignored root `.env` file with `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB`, `APP_BASE_URL`, `FF_SMTP_HOST`, `FF_SMTP_PORT`, `FF_SMTP_USER`, `FF_SMTP_PASS`, `FF_MAIL_FROM`, and `FF_CORS`. Use deployment secrets for database and SMTP credentials; `APP_BASE_URL` must be HTTPS. Sessions use random server-generated tokens stored as hashes, not JWTs.
3. Configure DNS and TLS at the ingress in front of the Nginx service. The ingress must overwrite forwarding headers; Nginx is the one trusted proxy hop for the API.
4. Configure the SMTP sender domain with SPF, DKIM, and DMARC. Verify account verification and password recovery messages in a staging environment first.
5. Build and start from the repository root:

   ```sh
   docker compose --env-file .env -f 12-DEVOPS/Docker/docker-compose.prod.yml config --quiet
   docker compose --env-file .env -f 12-DEVOPS/Docker/docker-compose.prod.yml up --build -d
   ```

6. Confirm both services are healthy and check `GET /api/health` through the frontend. The endpoint returns HTTP 503 when the database is unavailable.

## Backup

Create encrypted, access-controlled backups on a schedule appropriate to the launch recovery point objective. This command writes a PostgreSQL custom-format dump to the operator's current directory:

```sh
docker compose --env-file .env -f 12-DEVOPS/Docker/docker-compose.prod.yml exec -T postgres \
  sh -lc 'pg_dump -Fc -U "$POSTGRES_USER" "$POSTGRES_DB"' > timberloop-$(date -u +%Y%m%dT%H%M%SZ).dump
```

Store the dump outside the application host and verify its size and checksum. Do not treat a live Docker volume copy as a consistent database backup.

## Restore verification

Restore a recent dump into a separate, isolated PostgreSQL instance with an empty database or volume. Run `pg_restore --clean --if-exists` only against that isolated restore target, then start the API against it and verify login, account data, focus history, goals, and health. Record restore duration and the dump timestamp. Do not point a restore command at the live database as a routine test.

## Operations

- Monitor frontend/backend health, PostgreSQL storage, container restarts, SMTP delivery failures, and backup freshness.
- Keep the backend at one replica while limits are in memory. Add shared rate-limit storage before scaling.
- Use `docker compose ... logs --since=15m backend frontend postgres` for incident triage; request logs do not include query strings or auth tokens.
- Rotate SMTP and database credentials through the deployment secret store. Restart services after rotation and verify health and test-account email delivery.
- The webcam response is a mock, optional AI requests may send conversation text to an external provider, and no account deletion or retention workflow is implemented yet. Communicate these limitations before public launch.
